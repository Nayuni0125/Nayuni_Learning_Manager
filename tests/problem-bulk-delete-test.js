'use strict';
// 등록 문제 관리 '선택 삭제' 기능의 구조 점검 (동작은 실제 앱으로 별도 검증함)
const assert = require('assert');
const { readIndex } = require('./helpers/read-index');
const html = readIndex();
assert.ok(/id="pmDeleteSelected"/.test(html), '선택 삭제 버튼이 없음');
const code = require('fs').readFileSync(require('path').join(__dirname, '..', 'js', '06-app-problem-management.js'), 'utf8');
// 화면에 보이는 체크 항목만 삭제 대상으로 삼아야 함 (필터로 숨겨진 선택 항목 보호)
assert.ok(/function pmVisibleSelectedIds\(\)/.test(code));
assert.ok(/pmVisibleSelectedIds\(\)/.test(code.slice(code.indexOf("$pm('pmDeleteSelected')?.addEventListener"))));
// 확인창 + 연결 기록 보존(스냅샷) + 저장 실패 시 되돌리기
const handler = code.slice(code.indexOf("$pm('pmDeleteSelected')?.addEventListener"));
assert.ok(/confirm\(message\)/.test(handler));
assert.ok(/pmSyncLinkedSnapshots\(p\)/.test(handler));
assert.ok(/if\(!save\(\)\)\{db\.problems=JSON\.parse\(old\)/.test(handler));
console.log('Problem bulk delete test passed.');