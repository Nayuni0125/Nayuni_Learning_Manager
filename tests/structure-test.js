'use strict';
// 1.16.0 구조 점검: 분리된 파일이 빠짐없이 연결되어 있고, index.html 이 다시 비대해지지 않았는지 확인합니다.
const fs = require('fs');
const path = require('path');
const root = path.join(__dirname, '..');
const html = fs.readFileSync(path.join(root, 'index.html'), 'utf8');
const problems = [];

// 1) 모든 <script src> 파일이 실제로 존재
const srcs = [...html.matchAll(/<script\b[^>]*\ssrc="([^"]+)"/g)].map(m => m[1]);
if (srcs.length < 20) problems.push(`script 태그가 너무 적음: ${srcs.length}`);
for (const s of srcs) if (!fs.existsSync(path.join(root, s))) problems.push('없는 스크립트 파일: ' + s);

// 2) index.html 안에 큰 인라인 스크립트가 다시 생기지 않았는지 (새 코드는 js/ 에 파일로 추가)
for (const m of html.matchAll(/<script\b(?![^>]*\ssrc=)[^>]*>([\s\S]*?)<\/script>/g)) {
  if (m[1].trim().length > 2000) problems.push('index.html 안에 큰 인라인 스크립트가 있음 (js/ 로 옮기세요): ' + m[1].trim().slice(0, 60));
}

// 3) index.html 크기 상한 (예전에는 2.2MB 였음)
const kb = Buffer.byteLength(html) / 1024;
if (kb > 400) problems.push(`index.html 이 ${kb.toFixed(0)}KB 로 너무 큼 (pdf.js·이미지·데이터를 직접 넣지 마세요)`);

// 4) pdf.js 는 vendor/ 의 파일을 사용하고, 워커 경로가 지정되어 있어야 함
for (const f of ['vendor/pdf.min.js', 'vendor/pdf.worker.min.js']) {
  if (!fs.existsSync(path.join(root, f))) problems.push('없는 파일: ' + f);
}
const setup = fs.readFileSync(path.join(root, 'js', '02-pdf-worker-setup.js'), 'utf8');
if (!/workerSrc\s*=/.test(setup)) problems.push('pdf.js workerSrc 지정이 없음');
if (/atob\(/.test(html)) problems.push('index.html 에 atob(base64) 임베드가 남아 있음');

// 5) 설치 파일에 필요한 폴더가 package.json 의 build.files 에 포함되어 있는지
const pkg = JSON.parse(fs.readFileSync(path.join(root, 'package.json'), 'utf8'));
const files = pkg.build.files.join('\n');
for (const need of ['index.html', 'main.js', 'preload.js', 'storage-core.js', 'image-store.js', 'initial-data.json', 'js/', 'vendor/']) {
  if (!files.includes(need)) problems.push('package.json build.files 에 누락: ' + need);
}

if (problems.length) throw new Error('구조 점검 실패:\n- ' + problems.join('\n- '));
console.log(`Structure test passed: ${srcs.length} scripts linked, index.html ${kb.toFixed(0)}KB, pdf.js vendored.`);