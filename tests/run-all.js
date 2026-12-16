'use strict';
// 모든 테스트를 차례로 실행합니다. (npm test)
// tests/*-test.js (새 구조 점검) 와 tests/legacy/*-test.js (1.15.x 까지 쌓인 소스 검사) 를 모두 돌립니다.
const fs = require('fs');
const path = require('path');
const { spawnSync } = require('child_process');
const root = path.join(__dirname, '..');
const dirs = [__dirname, path.join(__dirname, 'legacy')];
const files = [];
for (const dir of dirs) {
  for (const f of fs.readdirSync(dir).sort()) if (/-test\.js$/.test(f)) files.push(path.join(dir, f));
}
let failed = 0;
for (const file of files) {
  const rel = path.relative(root, file);
  const r = spawnSync(process.execPath, [file], { cwd: root, encoding: 'utf8' });
  if (r.status === 0) {
    console.log('PASS ' + rel);
  } else {
    failed++;
    console.log('FAIL ' + rel + '\n' + ((r.stderr || '') + (r.stdout || '')).split('\n').slice(0, 12).join('\n'));
  }
}
console.log(`\n${files.length - failed}/${files.length} 통과`);
process.exit(failed ? 1 : 0);