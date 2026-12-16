'use strict';
// 1.16.0 부터 index.html 안의 스크립트는 js/ 폴더의 파일로 분리되어 있습니다.
// 예전(1.15.x)의 "소스 글자 검사" 테스트들이 그대로 동작하도록, 분리된 스크립트를
// 원래 위치에 다시 끼워 넣은 "예전 모양의 index.html 텍스트"를 만들어 줍니다.
// (실제 앱이 사용하는 파일은 바꾸지 않습니다.)
const fs = require('fs');
const path = require('path');
const root = path.join(__dirname, '..', '..');

function readIndex() {
  const html = fs.readFileSync(path.join(root, 'index.html'), 'utf8');
  return html.replace(/<script\b([^>]*)>\s*<\/script>/g, (whole, attrs) => {
    const src = (attrs.match(/\ssrc="([^"]+)"/) || [])[1];
    if (!src) return whole;
    if (!/\sdata-extracted\b/.test(attrs)) {
      // 원래부터 외부 파일이던 모듈(pagination-*.js): 예전 표기로 되돌림
      return whole.replace('src="js/', 'src="');
    }
    const rest = attrs
      .replace(/\ssrc="[^"]+"/, '')
      .replace(/\sdata-extracted\b/, '')
      .replace(/\scharset="[^"]*"/, '');
    const code = fs.readFileSync(path.join(root, src), 'utf8');
    return `<script${rest}>${code}</script>`;
  });
}

module.exports = { readIndex, root };