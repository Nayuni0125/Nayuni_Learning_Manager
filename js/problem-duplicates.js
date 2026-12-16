// 등록 문제 중복(자동 복제본) 찾기 — 화면과 분리된 순수 로직 (Node 테스트 가능)
//
// 배경: 예전 버전은 앱을 켤 때마다 학생 오답 기록에서 문제은행 문제를 새로 만들었고,
//       학년 비교가 맞지 않아 같은 문제가 계속 복제되었습니다. (v1.15.21 부터 자동 연결 중단)
// 삭제 후보 규칙 (보수적):
//  1) '복제본 모양' = 문제집 출처이면서 교재 ID·정답·해설·문제 텍스트·보기가 모두 없는 문제 (쪽/번호/이미지만 있음)
//  2) 오답·평가지·오답노트 등 DB 어디에서든 그 문제 ID 를 참조하면 무조건 보존
//  3) 같은 (과목·교재·쪽·번호) 에 정상 문제(또는 사용 중인 복제본)가 있으면 사용하지 않는 복제본을 모두 삭제 후보로,
//     없으면 가장 오래된 복제본 1개만 남기고 나머지를 삭제 후보로 둡니다.
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.NayuniDuplicates = factory();
})(typeof self !== 'undefined' ? self : this, function () {
  const text = v => String(v == null ? '' : v).trim();

  function isAutoCopyShape(p) {
    return !!p && p.sourceType === 'workbook' && !text(p.bookId) && !text(p.answer) && !text(p.explanation) &&
      !text(p.questionText) && !(Array.isArray(p.choices) && p.choices.length);
  }

  // DB 전체에서 (problems[].id 자기 자신은 제외하고) 문제 ID 와 같은 문자열이 쓰인 곳을 모두 찾음
  function referencedProblemIds(db) {
    const ids = new Set((db.problems || []).map(p => String(p.id)));
    const found = new Set();
    const seen = new Set();
    const walk = v => {
      if (!v || typeof v !== 'object' || seen.has(v)) return;
      seen.add(v);
      for (const k of Object.keys(v)) {
        const x = v[k];
        if (typeof x === 'string') { if (ids.has(x)) found.add(x); }
        else if (x && typeof x === 'object') walk(x);
      }
    };
    for (const key of Object.keys(db)) {
      if (key === 'problems') {
        for (const p of db.problems || []) {
          for (const k of Object.keys(p)) {
            if (k === 'id') continue;
            const x = p[k];
            if (typeof x === 'string') { if (ids.has(x)) found.add(x); }
            else if (x && typeof x === 'object') walk(x);
          }
        }
      } else {
        const x = db[key];
        if (typeof x === 'string') { if (ids.has(x)) found.add(x); }
        else walk(x);
      }
    }
    return found;
  }

  function problemKey(p) {
    return [p.subject, p.bookName, p.page, p.sourceNumber || p.number].map(v => text(v).toLowerCase()).join('||');
  }

  function findDuplicateGroups(db) {
    const problems = db.problems || [];
    const referenced = referencedProblemIds(db);
    const map = new Map();
    for (const p of problems) {
      const k = problemKey(p);
      if (!map.has(k)) map.set(k, []);
      map.get(k).push(p);
    }
    const groups = [];
    for (const [key, list] of map) {
      const copies = list.filter(isAutoCopyShape);
      if (!copies.length) continue;
      const real = list.filter(p => !isAutoCopyShape(p));
      const free = copies.filter(p => !referenced.has(String(p.id)));
      if (!free.length) continue;
      const usedCopies = copies.filter(p => referenced.has(String(p.id)));
      let keep, remove;
      if (real.length || usedCopies.length) {
        keep = [...real, ...usedCopies];
        remove = free;
      } else {
        const sorted = [...free].sort((a, b) => (Number(a.created) || 0) - (Number(b.created) || 0));
        keep = [sorted[0]];
        remove = sorted.slice(1);
      }
      if (!remove.length) continue;
      groups.push({ key, sample: list[0], keep, remove });
    }
    const usedAutoCopies = problems.filter(p => isAutoCopyShape(p) && referenced.has(String(p.id))).length;
    return { groups, totalRemovable: groups.reduce((n, g) => n + g.remove.length, 0), usedAutoCopies };
  }

  return { isAutoCopyShape, referencedProblemIds, problemKey, findDuplicateGroups };
});