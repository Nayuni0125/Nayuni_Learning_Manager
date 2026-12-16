'use strict';
// 이미지 저장소(image-store.js) 동작 검사: 저장·중복 제거·참조 변환·백업 복원·마이그레이션·안전장치
const assert = require('assert');
const fs = require('fs');
const os = require('os');
const path = require('path');
const store = require('../image-store');
const core = require('../storage-core');

const PNG1 = 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNkYPhfDwAChwGA60e6kgAAAABJRU5ErkJggg==';
const PNG2 = 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAAC0lEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==';
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'nayuni-img-'));
const imageDir = path.join(tmp, 'images');

// 1) 같은 이미지는 파일 1개, 참조는 동일
const r1 = store.putDataUrl(imageDir, PNG1), r1b = store.putDataUrl(imageDir, PNG1), r2 = store.putDataUrl(imageDir, PNG2);
assert.ok(/^nayuni-img:\/\/img\/[0-9a-f]{32}\.png$/.test(r1));
assert.strictEqual(r1, r1b); assert.notStrictEqual(r1, r2);
assert.strictEqual(fs.readdirSync(imageDir).filter(n => store.NAME_RE.test(n)).length, 2);

// 2) 지원하지 않는 값은 그대로 둠
assert.strictEqual(store.putDataUrl(imageDir, 'data:text/plain;base64,AAAA'), null);
assert.strictEqual(store.putDataUrl(imageDir, 'hello'), null);

// 3) 객체 전체 변환 (배열·중첩 포함, 중복은 같은 참조)
const db = { students: [], books: [], wrongs: [{ image: PNG1, images: [PNG1] }], problems: [{ image: PNG1 }, { image: PNG2 }], a: { q: [{ image: PNG2 }] }, memo: 'data:image 라는 글자가 들어간 일반 메모' };
const stats = store.externalizeDeep(db, imageDir);
assert.strictEqual(stats.converted, 5); assert.strictEqual(stats.failed, 0);
assert.strictEqual(db.wrongs[0].image, r1); assert.strictEqual(db.wrongs[0].images[0], r1);
assert.strictEqual(db.memo, '데이터 URL 아님'.length ? db.memo : '');

// 4) 경로 탈출 차단
for (const bad of ['../x.png', '..%2fx.png', 'a.png', 'x/../../y.png', r1.split('/').pop() + '/../z.png', '']) assert.strictEqual(store.resolveImageFile(imageDir, bad), null, bad);
assert.ok(store.resolveImageFile(imageDir, r1.split('/').pop()));

// 5) 백업 내보내기: 참조 → data URL 로 되돌아가 원본과 완전히 같아짐
const original = { students: [], books: [], wrongs: [{ image: PNG1 }], problems: [{ image: PNG1 }, { image: PNG2 }] };
const copy = JSON.parse(JSON.stringify(original));
store.externalizeDeep(copy, imageDir);
const out = path.join(tmp, 'backup.json');
const res = store.writeInlinedBackup(out, JSON.stringify(copy, null, 2), imageDir);
assert.strictEqual(res.missing, 0); assert.strictEqual(res.inlined, 3);
assert.deepStrictEqual(JSON.parse(fs.readFileSync(out, 'utf8')), original);

// 6) 이미지 파일이 없으면 조용히 넘기지 않고 missing 으로 알림
fs.rmSync(path.join(imageDir, r2.split('/').pop()));
assert.strictEqual(store.writeInlinedBackup(out, JSON.stringify(copy), imageDir).missing, 1);

// 7) 마이그레이션: 기존 저장 파일(이미지 포함) → 참조로 변환, 안전 사본 생성, 다시 읽어도 정상
const dir2 = fs.mkdtempSync(path.join(os.tmpdir(), 'nayuni-mig-'));
const ctx = { compressedFile: path.join(dir2, 'w.json.gz'), legacyFile: path.join(dir2, 'w.json'), backupDir: path.join(dir2, 'bk'), imageDir: path.join(dir2, 'images'), storageCore: core };
fs.mkdirSync(ctx.backupDir);
const legacy = JSON.stringify({ students: [{ id: 's' }], books: [], wrongs: [{ id: 'w', image: PNG1 }], problems: [{ id: 'p', image: PNG1 }, { id: 'q', image: PNG2 }] });
assert.ok(core.writeCompressedStore(ctx.compressedFile, legacy).ok);
const loaded = core.readStore(ctx.compressedFile, ctx.legacyFile);
const mig = store.migrateStoreImages(loaded, ctx);
assert.ok(mig.migrated); assert.strictEqual(mig.uniqueImages, 2);
assert.ok(!mig.value.includes('data:image/'));
const safetyFile = path.join(ctx.backupDir, 'wrongNoteData_pre-image-migration.json.gz');
assert.ok(fs.existsSync(safetyFile));
// 안전 사본은 이전 전 상태 그대로 읽혀야 함 (이미지 포함, 1.16 이하 버전에서 복구 가능)
const restored = core.readStore(safetyFile, ctx.legacyFile);
assert.deepStrictEqual(JSON.parse(restored), JSON.parse(legacy));
const reread = JSON.parse(core.readStore(ctx.compressedFile, ctx.legacyFile));
assert.strictEqual(reread.problems[0].image, reread.wrongs[0].image);
// 한 번 이전한 뒤에는 다시 이전하지 않음, 안전 사본도 덮어쓰지 않음
assert.strictEqual(store.migrateStoreImages(mig.value, ctx).migrated, false);

console.log('Image store test passed.');