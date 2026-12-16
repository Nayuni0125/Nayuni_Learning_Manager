// v1.17.3: 저장된 오답노트·평가지의 수정/삭제 동작이 앱에 포함됐는지 확인합니다.
'use strict';
const assert = require('assert');
const fs = require('fs');
const path = require('path');
const root = path.join(__dirname, '..');
const html = fs.readFileSync(path.join(root, 'index.html'), 'utf8');
const scriptPath = path.join(root, 'js', '25-saved-record-management.js');
const script = fs.readFileSync(scriptPath, 'utf8');
assert.match(html, /25-saved-record-management\.js/, '새 관리 스크립트가 index.html에 연결되어야 합니다.');
for (const token of [
  'data-edit-note', 'data-delete-note', 'data-edit-assessment', 'data-delete-assessment',
  'function editWrongNote', 'function editAssessment', 'function saveWrongNoteEdit',
  'function saveAssessmentEdit', 'function removeRecord', 'data-qmove', 'data-qremove'
]) assert.ok(script.includes(token), `필수 관리 기능 누락: ${token}`);
assert.match(script, /sourceIndices\.map\(oldIndex=>!!array\(result\.marks\)\[oldIndex\]\)/,
  '평가지 문항 순서 변경 후 채점 결과를 기존 문항과 연결해야 합니다.');
console.log('saved-record-management-test: PASS');