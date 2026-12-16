'use strict';
const fs = require('fs');
const path = require('path');
const html = fs.readFileSync(path.join(__dirname, '..', 'index.html'), 'utf8');
const marker = '<script src="js/25-saved-record-management.js"';
const start = html.lastIndexOf(marker);
if (start < 0) throw new Error('저장 기록 관리 스크립트를 찾지 못했습니다.');
const tail = html.slice(start);
if (tail.includes('\\n')) {
  throw new Error('화면 하단 HTML에 문자 그대로의 \\\\n 텍스트가 남아 있습니다.');
}
console.log('Bottom UI escape-text regression test passed.');
