'use strict';
// 중복(자동 복제본) 찾기 규칙 검사: 사용 중인 문제·정상 문제는 절대 삭제 후보가 되지 않아야 함
const assert = require('assert');
const D = require('../js/problem-duplicates');

const copy = (id, page, number, created, extra = {}) => ({ id, sourceType: 'workbook', subject: '수학', bookName: '교재A', page, number, sourceNumber: number, unit: '1', questionType: 'image', image: 'x', images: [], created, grade: '3학년', ...extra });
const real = (id, page, number, extra = {}) => ({ id, sourceType: 'workbook', subject: '수학', bookName: '교재A', page, number, sourceNumber: number, bookId: 'b1', answer: '10', questionText: '', choices: [], questionType: 'image', image: 'y', images: [], created: 1, ...extra });
const ids = r => r.groups.flatMap(g => g.remove.map(p => p.id)).sort();

// 1) 정상 문제가 있으면 사용하지 않는 복제본은 모두 후보, 정상 문제는 유지
let db = { problems: [real('R1', '5', '1'), copy('C1', '5', '1', 10), copy('C2', '5', '1', 11)], wrongs: [], assessments: [], wrongNotes: [] };
assert.deepStrictEqual(ids(D.findDuplicateGroups(db)), ['C1', 'C2']);

// 2) 오답·평가지·오답노트 어디서든 참조되면 보존
for (const where of ['wrongs', 'assessments', 'wrongNotes']) {
  const d2 = { problems: [real('R1', '5', '1'), copy('C1', '5', '1', 10), copy('C2', '5', '1', 11)], wrongs: [], assessments: [], wrongNotes: [] };
  d2[where] = where === 'wrongs' ? [{ problemId: 'C1' }] : [{ questions: [{ problemId: 'C1' }] }];
  assert.deepStrictEqual(ids(D.findDuplicateGroups(d2)), ['C2'], where);
}

// 3) 정상 문제가 없으면 가장 오래된 복제본 1개만 남김
db = { problems: [copy('C3', '7', '2', 30), copy('C1', '7', '2', 10), copy('C2', '7', '2', 20)], wrongs: [] };
const r3 = D.findDuplicateGroups(db);
assert.deepStrictEqual(ids(r3), ['C2', 'C3']); assert.strictEqual(r3.groups[0].keep[0].id, 'C1');

// 4) 복제본 모양이 아닌 문제(정답/교재ID/해설/텍스트/보기 있음)는 같은 번호가 여러 개여도 건드리지 않음
db = { problems: [real('R1', '5', '1'), real('R2', '5', '1', { answer: '' , bookId: 'b2' }), copy('C1', '5', '1', 10, { answer: '3' }), copy('C2', '5', '1', 11, { explanation: '해설' }), copy('C3', '5', '1', 12, { choices: ['a'] }), copy('C4', '5', '1', 13, { questionText: '글' }), copy('C5', '5', '1', 14, { bookId: 'b9' })], wrongs: [] };
assert.deepStrictEqual(ids(D.findDuplicateGroups(db)), []);

// 5) 직접 만든 문제·다른 교재·다른 쪽/번호는 무관
db = { problems: [copy('C1', '5', '1', 10, { sourceType: 'custom' }), copy('C2', '5', '1', 11, { sourceType: 'custom' }), copy('C3', '5', '2', 12), copy('C4', '6', '2', 13), copy('C5', '5', '1', 14, { bookName: '교재B' })], wrongs: [] };
assert.deepStrictEqual(ids(D.findDuplicateGroups(db)), []);

// 6) 문제 자신의 id 필드는 '참조'로 세지 않음 (그래서 미사용 복제본이 후보가 됨), 다른 필드의 같은 값은 참조로 셈
db = { problems: [real('R1', '5', '1'), copy('C1', '5', '1', 10)], wrongs: [] };
assert.strictEqual(D.referencedProblemIds(db).size, 0);
db.problems[1].sourceProblemId = 'R1';
assert.ok(D.referencedProblemIds(db).has('R1'));

console.log('Problem duplicates test passed.');