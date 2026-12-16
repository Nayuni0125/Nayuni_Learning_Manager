'use strict';
// 이미지 저장소: 문제/오답/평가지 이미지를 JSON 밖의 파일로 분리해서 보관합니다.
//  - 이미지는 내용(sha256) 기준 파일 이름으로 한 번만 저장됩니다. (같은 이미지가 여러 기록에 쓰여도 파일은 1개)
//  - 데이터(JSON)에는 짧은 참조 'nayuni-img://img/<해시>.<확장자>' 만 남습니다.
//  - 백업 내보내기 때는 참조를 다시 data URL 로 풀어서, 예전과 같은 "혼자서 복원 가능한" 백업 파일을 만듭니다.
// 이 모듈은 Electron 없이 Node 만으로 동작합니다. (테스트 가능)
const fs = require('fs');
const path = require('path');
const zlib = require('zlib');
const crypto = require('crypto');

const SCHEME = 'nayuni-img';
const HOST = 'img';
const EXT_BY_MIME = { 'image/png': 'png', 'image/jpeg': 'jpg', 'image/jpg': 'jpg', 'image/webp': 'webp', 'image/gif': 'gif', 'image/svg+xml': 'svg' };
const MIME_BY_EXT = { png: 'image/png', jpg: 'image/jpeg', webp: 'image/webp', gif: 'image/gif', svg: 'image/svg+xml' };
const NAME_RE = /^[0-9a-f]{32}\.(png|jpg|webp|gif|svg)$/;
const DATA_URL_HEAD = /^data:(image\/[a-z0-9.+-]+)((?:;[a-z0-9=._-]+)*?)(;base64)?,/i;
// JSON 텍스트 안의 base64 이미지(마이그레이션용). base64 문자에는 따옴표·역슬래시가 없어 JSON 문자열 안에서 안전하게 찾을 수 있습니다.
const INLINE_BASE64_RE = /data:image\/(?:png|jpeg|jpg|webp|gif);base64,[A-Za-z0-9+/=]+/g;

function parseDataUrl(str) {
  if (typeof str !== 'string') return null;
  const m = DATA_URL_HEAD.exec(str);
  if (!m) return null;
  const mime = m[1].toLowerCase();
  const ext = EXT_BY_MIME[mime];
  if (!ext) return null;
  const body = str.slice(m[0].length);
  let buffer;
  try { buffer = m[3] ? Buffer.from(body, 'base64') : Buffer.from(decodeURIComponent(body), 'utf8'); } catch (_) { return null; }
  if (!buffer.length) return null;
  return { mime, ext, buffer };
}

function makeRef(name) { return `${SCHEME}://${HOST}/${name}`; }

// data URL 하나를 파일로 저장하고 참조 문자열을 돌려줍니다. 지원하지 않는 형식이면 null (원본 그대로 두기 위함)
function putDataUrl(imageDir, str) {
  const parsed = parseDataUrl(str);
  if (!parsed) return null;
  const name = crypto.createHash('sha256').update(parsed.buffer).digest('hex').slice(0, 32) + '.' + parsed.ext;
  const file = path.join(imageDir, name);
  let exists = false;
  try { exists = fs.statSync(file).size === parsed.buffer.length; } catch (_) {}
  if (!exists) {
    fs.mkdirSync(imageDir, { recursive: true });
    const tmp = `${file}.tmp-${process.pid}`;
    fs.writeFileSync(tmp, parsed.buffer);
    fs.renameSync(tmp, file);
  }
  return makeRef(name);
}

// 객체 안의 모든 data URL 이미지를 파일로 옮기고 그 자리에 참조를 넣습니다. (제자리 변경)
function externalizeDeep(root, imageDir) {
  const seen = new Set();
  const cache = new Map();
  const stats = { converted: 0, failed: 0 };
  (function walk(value) {
    if (!value || typeof value !== 'object' || seen.has(value)) return;
    seen.add(value);
    for (const key of Object.keys(value)) {
      const x = value[key];
      if (typeof x === 'string') {
        if (x.length > 64 && x.startsWith('data:image/')) {
          let ref = cache.get(x);
          if (ref === undefined) {
            try { ref = putDataUrl(imageDir, x); } catch (_) { ref = null; stats.failed++; }
            cache.set(x, ref);
          }
          if (ref) { value[key] = ref; stats.converted++; }
        }
      } else if (x && typeof x === 'object') {
        walk(x);
      }
    }
  })(root);
  return stats;
}

// 프로토콜 요청에서 온 파일 이름을 검사해 안전한 실제 경로로 바꿉니다. (경로 탈출 방지)
function resolveImageFile(imageDir, name) {
  if (typeof name !== 'string' || !NAME_RE.test(name)) return null;
  return path.join(imageDir, name);
}
function mimeFromName(name) { return MIME_BY_EXT[String(name).split('.').pop()] || 'application/octet-stream'; }

// JSON 텍스트 안의 참조를 data URL 로 되돌리면서 write(조각) 로 흘려보냅니다. (거대한 문자열을 한 번에 만들지 않음)
function streamInlinedJson(text, imageDir, write) {
  const re = new RegExp(`${SCHEME}://${HOST}/([0-9a-f]{32}\\.(?:png|jpg|webp|gif|svg))`, 'g');
  let last = 0, inlined = 0, missing = 0, m;
  while ((m = re.exec(text))) {
    write(text.slice(last, m.index));
    last = m.index + m[0].length;
    const name = m[1];
    try {
      const buf = fs.readFileSync(path.join(imageDir, name));
      write(`data:${MIME_BY_EXT[name.split('.').pop()]};base64,${buf.toString('base64')}`);
      inlined++;
    } catch (_) {
      write(m[0]);
      missing++;
    }
  }
  write(text.slice(last));
  return { inlined, missing };
}

// 자기완결형 백업 파일 쓰기 (임시 파일에 먼저 쓰고 교체 → 중간에 실패해도 기존 백업이 망가지지 않음)
function writeInlinedBackup(filePath, text, imageDir) {
  const tmp = `${filePath}.tmp`;
  const fd = fs.openSync(tmp, 'w');
  let result;
  try {
    result = streamInlinedJson(text, imageDir, chunk => { if (chunk) fs.writeSync(fd, chunk); });
  } catch (error) {
    fs.closeSync(fd);
    try { fs.rmSync(tmp, { force: true }); } catch (_) {}
    throw error;
  }
  fs.closeSync(fd);
  fs.renameSync(tmp, filePath);
  return result;
}

// 기존(1.16 이하) 저장 데이터 안의 base64 이미지를 파일로 옮기는 1회성 변환.
// - 변환 전, 원본 내용을 automatic-backups 에 별도 보관 (자동 삭제 대상 이름이 아님)
// - 변환 후 모든 참조 파일이 실제로 있는지, 새 저장 파일이 다시 읽히는지 확인
// - 어느 단계든 실패하면 예외를 던지고(호출한 쪽이 원본 데이터를 그대로 사용), 기존 저장 파일은 건드리지 않음
function migrateStoreImages(value, ctx) {
  const { compressedFile, legacyFile, backupDir, imageDir, storageCore } = ctx;
  if (typeof value !== 'string' || !value.includes('data:image/')) return { value, migrated: false };
  const safety = path.join(backupDir, 'wrongNoteData_pre-image-migration.json.gz');
  if (!fs.existsSync(safety)) {
    const tmp = `${safety}.tmp`;
    let copied = false;
    // 기존 압축 저장 파일(이미지 중복이 이미 제거된 작은 파일)을 그대로 복사하고, 복사본이 실제로 읽히는지 확인합니다.
    if (fs.existsSync(compressedFile)) {
      try {
        fs.copyFileSync(compressedFile, tmp);
        storageCore.validateStore(zlib.gunzipSync(fs.readFileSync(tmp)).toString('utf8'));
        copied = true;
      } catch (_) { copied = false; }
    }
    // 복사할 수 없거나(예: 예전 JSON 파일만 있는 경우) 검증에 실패하면 메모리에 읽어 둔 내용을 압축해서 보관합니다.
    if (!copied) fs.writeFileSync(tmp, zlib.gzipSync(Buffer.from(value, 'utf8'), { level: 6 }));
    fs.renameSync(tmp, safety);
  }
  const cache = new Map();
  let converted = 0;
  const migrated = value.replace(INLINE_BASE64_RE, (match) => {
    let ref = cache.get(match);
    if (ref === undefined) { ref = putDataUrl(imageDir, match); cache.set(match, ref); }
    if (!ref) return match;
    converted++;
    return ref;
  });
  if (!converted) return { value, migrated: false };
  const parsed = storageCore.validateStore(migrated);
  const refRe = new RegExp(`${SCHEME}://${HOST}/([0-9a-f]{32}\\.(?:png|jpg|webp|gif|svg))`, 'g');
  const names = new Set([...migrated.matchAll(refRe)].map(x => x[1]));
  for (const name of names) {
    const f = path.join(imageDir, name);
    if (!fs.existsSync(f) || fs.statSync(f).size === 0) throw new Error(`이미지 파일 확인 실패: ${name}`);
  }
  const written = storageCore.writeCompressedStore(compressedFile, migrated);
  if (!written.ok) throw new Error(written.error || '변환된 저장 파일을 쓰지 못했습니다.');
  const back = storageCore.readStore(compressedFile, legacyFile);
  if (typeof back !== 'string' || JSON.parse(back).problems.length !== parsed.problems.length) throw new Error('변환된 저장 파일 재확인 실패');
  return { value: migrated, migrated: true, converted, uniqueImages: names.size, safetyFile: safety };
}

module.exports = {
  SCHEME, HOST, NAME_RE,
  parseDataUrl, putDataUrl, externalizeDeep, resolveImageFile, mimeFromName,
  streamInlinedJson, writeInlinedBackup, migrateStoreImages, makeRef
};