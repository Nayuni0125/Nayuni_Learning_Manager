'use strict';
// Read-only benchmark for a user-selected wrongNoteData.json. Never writes or replaces input.
const fs = require('fs');
const zlib = require('zlib');
const path = require('path');
const storage = require('./storage-core');
const input = process.argv[2];
if (!input) {
  console.error('Usage: node real-data-benchmark.js <wrongNoteData.json>');
  process.exit(2);
}
const file = path.resolve(input);
const start = Date.now();
const raw = fs.readFileSync(file, 'utf8');
const parsed = storage.validateStore(raw);
const compact = storage.compactImages(parsed);
const gzip = zlib.gzipSync(Buffer.from(compact, 'utf8'), { level: 6 });
const expanded = JSON.stringify(storage.expandImages(JSON.parse(compact)));
const exact = expanded === raw;
const report = {
  input: file,
  original_bytes: Buffer.byteLength(raw),
  compact_json_bytes: Buffer.byteLength(compact),
  gzip_bytes: gzip.length,
  compact_json_reduction_percent: +(100 * (1 - Buffer.byteLength(compact) / Buffer.byteLength(raw))).toFixed(2),
  gzip_reduction_percent: +(100 * (1 - gzip.length / Buffer.byteLength(raw))).toFixed(2),
  exact_round_trip: exact,
  elapsed_seconds: +((Date.now() - start) / 1000).toFixed(2),
  note: 'Read-only benchmark; no input or output file written.'
};
console.log(JSON.stringify(report, null, 2));
if (!exact) process.exit(1);
