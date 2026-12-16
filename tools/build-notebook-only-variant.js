'use strict';
const fs = require('fs');
const path = require('path');
const root = path.join(__dirname, '..');
function read(rel) { return fs.readFileSync(path.join(root, rel), 'utf8'); }
function write(rel, content) { fs.writeFileSync(path.join(root, rel), content, 'utf8'); }
function replaceOnce(content, before, after, label) {
  if (!content.includes(before)) throw new Error('패치 기준을 찾지 못했습니다: ' + label);
  return content.replace(before, after);
}
let html = read('index.html');
html = replaceOnce(html, '<title>나유니랑 학습관리</title>',
  '<title>나유니랑 학습관리 - 오답노트형 비교버전</title>', '문서 제목');
html = replaceOnce(html,
  '<header><h1>나유니랑 학습관리</h1><p>학생별 오답과 일일 공부 플래너를 함께 관리하는 학습 도구 · 미리보기 v1.17.3 ·',
  '<header><h1>나유니랑 학습관리 (오답노트형)</h1><p>평가지 제작·직접 출제 제외 비교 버전 · 1.17.7 ·', '상단 버전 표기');
html = replaceOnce(html, '<button data-tab="wrongNotebookBuilder">학습지 만들기</button>',
  '<button data-tab="wrongNotebookBuilder">오답노트 만들기</button>', '상단 메뉴');
html = replaceOnce(html, '<button data-tab="assessment">평가지 채점·결과</button>',
  '<button data-tab="assessment">평가 기록</button>', '평가 기록 메뉴');
html = replaceOnce(html, '<button data-tab="assessment">평가 기록</button>',
  '<button data-tab="assessment" hidden="" aria-hidden="true" inert="" style="display:none!important">평가 기록</button>',
  '평가 기록 메뉴 숨김');
html = replaceOnce(html, '여기에 등록한 로고와 이름이 오답노트와 평가지 상단에 표시됩니다.',
  '여기에 등록한 로고와 이름이 오답노트 상단에 표시됩니다.', '로고 안내');
html = replaceOnce(html,
  '<p class="hint">① 학생 등록 → ② 공통 문제은행에 문제 등록 → ③ 학생별 오답노트에 배정하거나 ④ 문제은행 문항으로 평가지 구성 → ⑤ 채점 및 학습 플래너 기록</p>',
  '<p class="hint">① 학생 등록 → ② 공통 문제은행에 문제 등록 → ③ 학생별 오답노트에 배정 → ④ 오답노트 출력 및 학습 플래너 기록</p>', '빠른 시작 안내');
html = replaceOnce(html,
  '<section class="panel" id="wrongNotebookBuilder">\n<h2>학습지 만들기</h2>\n<p class="hint">오답노트와 평가지 제작을 한 화면에서 관리합니다. 제작 목적을 선택해 문항을 구성하세요.</p>',
  '<section class="panel" id="wrongNotebookBuilder">\n<h2>오답노트 만들기</h2>\n<p class="hint">학생별 오답을 모아 필요한 문항을 선택하고 오답노트를 구성·출력합니다.</p>', '오답노트 패널 제목');
const modeTabs = /<div aria-label="학습지 종류" class="learning-sheet-mode-tabs" id="learningSheetModeTabs" role="tablist">\s*<button[^>]*id="sheetWrongMode"[^>]*>오답노트 만들기<\/button>\s*<button[^>]*id="sheetAssessmentMode"[^>]*>평가지 만들기<\/button>\s*<\/div>/;
if (!modeTabs.test(html)) throw new Error('평가지 제작 모드 선택 탭을 찾지 못했습니다.');
html = html.replace(modeTabs, '');
html = replaceOnce(html,
  '<div class="sheet-mode-content" id="assessmentBuilder" style="display:none">',
  '<div class="sheet-mode-content" id="assessmentBuilder" hidden="" aria-hidden="true" inert="" style="display:none!important">',
  '숨김 호환용 제작 화면');
html = replaceOnce(html,
  '<h2>단원평가·성적관리</h2>\n<p class="hint">평가지 만들기에서 공통 문제은행의 문항을 골라 시험지를 구성합니다. 여기서는 학생별로 실제 채점 날짜와 정답 여부를 기록하고 결과를 확인합니다.</p>',
  '<h2>평가 기록·채점</h2>\n<p class="hint">이 비교 버전에는 새 평가지 제작 기능이 없습니다. 기존 버전에서 저장한 평가 기록을 백업으로 가져오면 여기에서 학생별 채점과 결과를 확인할 수 있습니다.</p>',
  '평가 기록 안내');
html = replaceOnce(html,
  '아직 등록된 평가가 없습니다. ‘문제 등록’에서 단원평가 문항을 등록해 주세요.',
  '아직 저장된 평가 기록이 없습니다. 기존 버전의 백업을 불러오면 평가 기록을 확인할 수 있습니다.',
  '평가 목록 빈 상태 안내');
html = replaceOnce(html,
  '<section class="panel active" id="home">\n<h2>학습관리 현황</h2>',
  '<section class="panel active" id="home">\n<h2>학습관리 현황</h2>\n<div class="register-card" style="margin:0 0 14px;border-left:4px solid #8b9bb2"><strong>오답노트형 비교 버전</strong><p class="hint" style="margin:6px 0 0">이 프로그램은 표준 1.17.4와 자료 저장 공간이 분리되어 있습니다. 같은 학생·교재·기록으로 비교하려면 표준 버전에서 ‘백업 저장’을 한 뒤 이 버전에서 ‘백업 불러오기’를 사용하세요.</p></div>',
  '홈 화면 데이터 분리 안내');

html = replaceOnce(html,
  '<p class="hint">문제집에서 추출하거나 직접 출제한 문제를 문제은행에 등록합니다.</p>',
  '<p class="hint">문제집 PDF에서 필요한 문제 영역을 선택해 문제은행에 등록합니다.</p>',
  '문제 등록 안내');
const bankModeTabs = /<div class="bank-mode-tabs" id="bankModeTabs">\s*<button[^>]*data-bank-mode="workbook"[^>]*>문제집에서 추출<\/button>\s*<button[^>]*data-bank-mode="custom"[^>]*>직접 출제<\/button>\s*<\/div>/;
if (!bankModeTabs.test(html)) throw new Error('직접 출제 방식 선택 탭을 찾지 못했습니다.');
html = html.replace(bankModeTabs,
  '<div class="bank-mode-tabs" id="bankModeTabs" hidden="" aria-hidden="true" inert="" style="display:none!important"></div>');
html = replaceOnce(html,
  '<select aria-label="문제 등록 방식" id="bankSourceType" style="display:none"><option value="workbook">문제집에서 추출</option><option value="custom">직접 출제</option></select>',
  '<select aria-label="문제 등록 방식" id="bankSourceType" style="display:none"><option value="workbook">문제집에서 추출</option></select>',
  '문제 등록 방식 선택을 문제집 추출로 고정');
html = replaceOnce(html,
  '<div class="register-card" id="customRegistrationFields" style="display:none">',
  '<div class="register-card" id="customRegistrationFields" hidden="" aria-hidden="true" inert="" style="display:none!important">',
  '직접 출제 입력 폼 숨김');
html = replaceOnce(html,
  '<div class="register-card" id="customQuestionPreviewCard" style="display:none;background:#f8fafc">',
  '<div class="register-card" id="customQuestionPreviewCard" hidden="" aria-hidden="true" inert="" style="display:none!important">',
  '직접 출제 미리보기 숨김');
html = replaceOnce(html,
  '<select id="wnSourceType"><option value="all">전체</option><option value="workbook">문제집에서 추출</option><option value="assessment">평가지에서 추출</option><option value="custom">직접 만든 문제</option></select>',
  '<select id="wnSourceType"><option value="all">전체</option><option value="workbook">문제집에서 추출</option></select>',
  '오답노트 출처 필터 간소화');
html = replaceOnce(html,
  '<select id="pmSource"><option value="all">전체 출처</option><option value="workbook">문제집에서 추출</option><option value="custom">직접 만든 문제</option><option value="assessment">평가지에서 추출</option></select>',
  '<select id="pmSource"><option value="all">전체 출처</option><option value="workbook">문제집에서 추출</option></select>',
  '등록 문제 출처 필터 간소화');

const literalNewlineMarker = String.fromCharCode(92) + 'n';
const rawNewlineMarkers = html.split(literalNewlineMarker).length - 1;
html = html.split(literalNewlineMarker).join(String.fromCharCode(10));
if (rawNewlineMarkers > 0) console.log('Removed literal newline markers from index.html:', rawNewlineMarkers);
html = replaceOnce(html,
  '<section class="panel" id="assessment">',
  '<section class="panel" id="assessment" hidden="" aria-hidden="true" inert="" style="display:none!important">',
  '평가 기록·채점 화면 전체 숨김');

write('index.html', html);

let core = read('js/03-app-core.js');
core = replaceOnce(core,
  "'<p class=\"hint\">아직 등록된 평가가 없습니다. ‘문제 등록’에서 단원평가 문항을 등록해 주세요.</p>'",
  "'<p class=\"hint\">아직 저장된 평가 기록이 없습니다. 기존 버전의 백업을 불러오면 평가 기록을 확인할 수 있습니다.</p>'",
  '평가 목록 렌더링 빈 상태 안내');
write('js/03-app-core.js', core);

write('js/08-ui-wrongnotebook-kind-switch.js',
  "/* 1.17.7 비교 버전: 평가지 제작 모드 전환 UI를 제거했습니다.\n" +
  "   기존 평가 기록/채점 기능은 js/03-app-core.js에서 그대로 유지합니다.\n" +
  "   숨겨진 구형 builder DOM은 후방 호환을 위해 유지하되 화면에는 표시하지 않습니다. */\n" +
  "(function(){\n" +
  "  const builder=document.getElementById('assessmentBuilder');\n" +
  "  if(builder){builder.hidden=true;builder.setAttribute('aria-hidden','true');builder.setAttribute('inert','');builder.style.setProperty('display','none','important');}\n" +
  "})();\n");

const pkg = JSON.parse(read('package.json'));
pkg.version = '1.17.7';
pkg.description = 'Nayuni Learning Manager - wrong-note focused comparison edition';
pkg.build.appId = 'kr.nayun.learningmanager.notebookonly';
pkg.build.productName = '나유니랑 학습관리 (오답노트형)';
pkg.build.artifactName = '나유니랑_학습관리_오답노트형_비교버전_\${version}.\${ext}';
pkg.build.executableName = 'Nayuni_Learning_Manager_NotebookOnly';
write('package.json', JSON.stringify(pkg, null, 2) + '\n');

let main = read('main.js');
main = replaceOnce(main,
  "// Keep the v1.10.4 user-data folder unchanged even though the visible app name is Korean.\n// This prevents an update from appearing to lose the user's existing students, scores, and PDFs.\napp.setPath('userData', path.join(app.getPath('appData'), 'Nayuni Learning Manager'));",
  "// This comparison edition uses its own data directory so it can be installed alongside the standard edition.\n// Its records and PDFs are isolated; import a backup to compare with the same data.\napp.setPath('userData', path.join(app.getPath('appData'), 'Nayuni Learning Manager - Notebook Only'));",
  '독립 데이터 폴더');
write('main.js', main);

let readme = read('README_KR.md');
const notice = "## 1.17.7 비교 버전 안내\n" +
  "- 표준 1.17.4 버전은 수정하지 않고 별도 프로그램으로 설치할 수 있는 비교 버전입니다.\n" +
  "- 평가지 만들기 화면과 진입 메뉴를 제외했습니다. 학습지 메뉴는 오답노트 만들기로 표시됩니다.\n" +
  "- 평가 기록·채점은 유지했습니다. 기존 버전에서 저장한 평가 자료를 백업으로 가져오면 학생별 채점과 결과 확인을 계속할 수 있습니다.\n" +
  "- 설치 프로그램 이름, 앱 ID, 실행 파일명, 사용자 데이터 폴더를 표준 버전과 분리했습니다. 두 프로그램을 나란히 설치해도 기존 1.17.4 데이터가 덮어써지지 않습니다.\n" +
  "- 비교 버전은 별도 데이터 폴더에서 처음 시작합니다. 같은 학생·교재·기록으로 비교하려면 표준 1.17.4에서 백업 저장을 한 뒤 비교 버전에서 백업 불러오기를 실행하세요.\n\n";
if (!readme.includes('## 1.17.7 비교 버전 안내')) readme = notice + readme;
write('README_KR.md', readme);
console.log('1.17.7 notebook-only comparison patch applied.');
