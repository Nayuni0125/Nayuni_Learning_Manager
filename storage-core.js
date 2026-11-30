'use strict';
const fs = require('fs');
const zlib = require('zlib');

const IMAGE_STORE_MARKER = '__nayuniImageDedupV1';
const IMAGE_REF_MARKER = '__nayuniImageRef';
function collectImages(value, counts) {
  if (Array.isArray(value)) { for (const x of value) collectImages(x, counts); return; }
  if (!value || typeof value !== 'object') return;
  for (const [key, x] of Object.entries(value)) {
    if (key === 'image' && typeof x === 'string' && x.startsWith('data:image')) counts.set(x, (counts.get(x)||0)+1);
    else if (key === 'images' && Array.isArray(x)) for (const y of x) if (typeof y === 'string' && y.startsWith('data:image')) counts.set(y, (counts.get(y)||0)+1);
    collectImages(x, counts);
  }
}
function hasReservedMarker(value) {
  if (Array.isArray(value)) return value.some(hasReservedMarker);
  if (!value || typeof value !== 'object') return false;
  if (Object.prototype.hasOwnProperty.call(value, IMAGE_STORE_MARKER) || Object.prototype.hasOwnProperty.call(value, IMAGE_REF_MARKER)) return true;
  return Object.values(value).some(hasReservedMarker);
}
function compactImages(parsed) {
  // Avoid interpreting or overwriting user data that already uses our reserved marker keys.
  if (hasReservedMarker(parsed)) return JSON.stringify(parsed);
  const counts = new Map(); collectImages(parsed, counts);
  const repeated = [...counts.entries()].filter(([,n])=>n>1);
  if (!repeated.length) return JSON.stringify(parsed);
  const imageTable = Object.create(null), ids = new Map();
  repeated.forEach(([image],i)=>{const id=`i${i+1}`;imageTable[id]=image;ids.set(image,id);});
  function transform(v) {
    if (Array.isArray(v)) return v.map(transform);
    if (!v || typeof v !== 'object') return v;
    const out={};
    for (const [key,x] of Object.entries(v)) {
      if (key==='image' && typeof x==='string' && ids.has(x)) out[key]={[IMAGE_REF_MARKER]:ids.get(x)};
      else if (key==='images' && Array.isArray(x)) out[key]=x.map(y=>typeof y==='string'&&ids.has(y)?{[IMAGE_REF_MARKER]:ids.get(y)}:transform(y));
      else out[key]=transform(x);
    }
    return out;
  }
  const compact=transform(parsed); compact[IMAGE_STORE_MARKER]=imageTable;
  return JSON.stringify(compact);
}
function expandImages(parsed) {
  const table=parsed && parsed[IMAGE_STORE_MARKER];
  if (!table || typeof table!=='object') return parsed;
  function transform(v) {
    if (Array.isArray(v)) return v.map(transform);
    if (!v || typeof v!=='object') return v;
    if (Object.keys(v).length===1 && typeof v[IMAGE_REF_MARKER]==='string') {
      const imageId=v[IMAGE_REF_MARKER];
      if (!Object.prototype.hasOwnProperty.call(table, imageId)) throw new Error(`이미지 참조가 손상되었습니다: ${imageId}`);
      return table[imageId];
    }
    const out={}; for(const [k,x] of Object.entries(v)) if(k!==IMAGE_STORE_MARKER) out[k]=transform(x); return out;
  }
  return transform(parsed);
}
function validateStore(value) {
  const parsed = typeof value === 'string' ? JSON.parse(value) : value;
  if (!parsed || !Array.isArray(parsed.students) || !Array.isArray(parsed.books) ||
      !Array.isArray(parsed.wrongs) || !Array.isArray(parsed.problems)) {
    throw new Error('저장 데이터의 필수 항목이 없습니다.');
  }
  return parsed;
}
function readStore(compressedFile, legacyFile) {
  const previousFile = `${compressedFile}.previous`;
  if (fs.existsSync(compressedFile)) {
    try {
      const value = zlib.gunzipSync(fs.readFileSync(compressedFile)).toString('utf8');
      const parsed=validateStore(value);
      return JSON.stringify(expandImages(parsed));
    } catch (compressedError) {
      // .previous is normally newer than the untouched legacy JSON; prefer it
      // to avoid silently recovering stale original data after a later save.
      if (fs.existsSync(previousFile)) {
        const previous = zlib.gunzipSync(fs.readFileSync(previousFile)).toString('utf8');
        const parsed=validateStore(previous);
        return JSON.stringify(expandImages(parsed));
      }
      if (fs.existsSync(legacyFile)) {
        const legacy = fs.readFileSync(legacyFile, 'utf8');
        validateStore(legacy);
        return legacy;
      }
      throw new Error('압축 저장 파일을 읽을 수 없고 기존 JSON 복구본도 없습니다. 파일을 덮어쓰지 마세요. ' + compressedError.message);
    }
  }
  if (fs.existsSync(legacyFile)) {
    const legacy = fs.readFileSync(legacyFile, 'utf8');
    validateStore(legacy);
    return legacy;
  }
  if (fs.existsSync(previousFile)) {
    const previous = zlib.gunzipSync(fs.readFileSync(previousFile)).toString('utf8');
    const parsed=validateStore(previous);
    return JSON.stringify(expandImages(parsed));
  }
  return null;
}
function writeCompressedStore(compressedFile, value) {
  const tempFile = `${compressedFile}.tmp`;
  try {
    const parsed=validateStore(value);
    const compactValue=compactImages(parsed);
    // The incoming payload was schema-validated above. gzipSync creates the stream
    // and checksum in one pass; decompressing the full payload again here would
    // allocate another very large buffer (especially costly for image-heavy DBs).
    fs.writeFileSync(tempFile, zlib.gzipSync(Buffer.from(compactValue, 'utf8'), { level: 6 }));
    // Windows may refuse to rename over an existing target. Preserve a known-good
    // compressed store as .previous; never replace a valid .previous with a corrupt
    // active file. Keep damaged active bytes separately for diagnostics.
    const previousFile = `${compressedFile}.previous`;
    let movedPrevious = false;
    if (fs.existsSync(compressedFile)) {
      let activeIsValid = false;
      try {
        const activeText = zlib.gunzipSync(fs.readFileSync(compressedFile)).toString('utf8');
        validateStore(activeText);
        activeIsValid = true;
      } catch (_) {}
      if (activeIsValid) {
        const oldPrevious = `${previousFile}.older`;
        try { fs.rmSync(oldPrevious, { force: true }); } catch {}
        if (fs.existsSync(previousFile)) {
          try { fs.renameSync(previousFile, oldPrevious); } catch (_) { /* preserve current .previous */ }
        }
        fs.renameSync(compressedFile, previousFile);
        movedPrevious = true;
      } else {
        const damagedFile = `${compressedFile}.corrupt-${Date.now()}`;
        fs.renameSync(compressedFile, damagedFile);
      }
    }
    try {
      fs.renameSync(tempFile, compressedFile);
    } catch (replaceError) {
      if (movedPrevious && !fs.existsSync(compressedFile)) {
        try { fs.renameSync(previousFile, compressedFile); } catch (rollbackError) {
          throw new Error(`${replaceError.message}; 이전 파일 복구도 실패했습니다: ${rollbackError.message}`);
        }
      }
      throw replaceError;
    }
    return { ok: true };
  } catch (error) {
    try { fs.rmSync(tempFile, { force: true }); } catch {}
    return { ok: false, error: error.message };
  }
}

function createValidatedSnapshot(snapshotFile, compressedFile, legacyFile) {
  // Prefer the active compressed store only if it validates; otherwise use the legacy file.
  let sourceBytes = null;
  if (fs.existsSync(compressedFile)) {
    try {
      const bytes = fs.readFileSync(compressedFile);
      validateStore(zlib.gunzipSync(bytes).toString('utf8'));
      sourceBytes = bytes;
    } catch (_) { /* try untouched legacy copy */ }
  }
  // Prefer .previous over legacy: legacy may be a stale pre-compression copy.
  if (sourceBytes === null && fs.existsSync(`${compressedFile}.previous`)) {
    const previous = fs.readFileSync(`${compressedFile}.previous`);
    validateStore(zlib.gunzipSync(previous).toString('utf8'));
    sourceBytes = previous;
  }
  if (sourceBytes === null && fs.existsSync(legacyFile)) {
    const legacy = fs.readFileSync(legacyFile, 'utf8');
    validateStore(legacy);
    sourceBytes = zlib.gzipSync(Buffer.from(legacy, 'utf8'), { level: 6 });
  }
  if (sourceBytes === null) return false;
  const temp = `${snapshotFile}.tmp`;
  try {
    // sourceBytes was already validated at selection time. Copying it byte-for-byte
    // avoids a second full decompression/allocation for large snapshots.
    fs.writeFileSync(temp, sourceBytes);
    fs.renameSync(temp, snapshotFile);
    return true;
  } catch (error) {
    try { fs.rmSync(temp, { force: true }); } catch (_) {}
    throw error;
  }
}
module.exports = { validateStore, compactImages, expandImages, readStore, writeCompressedStore, createValidatedSnapshot };
