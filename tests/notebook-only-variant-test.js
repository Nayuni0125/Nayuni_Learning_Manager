'use strict';
// 1.17.7: verify assessment creation and direct authoring are absent while workbook extraction remains.
const fs = require('fs');
const path = require('path');
const root = path.join(__dirname, '..');
const html = fs.readFileSync(path.join(root, 'index.html'), 'utf8');
const pkg = JSON.parse(fs.readFileSync(path.join(root, 'package.json'), 'utf8'));
const main = fs.readFileSync(path.join(root, 'main.js'), 'utf8');
const switcher = fs.readFileSync(path.join(root, 'js', '08-ui-wrongnotebook-kind-switch.js'), 'utf8');
function assert(ok, message) { if (!ok) throw new Error(message); }
assert(!html.includes('id="sheetAssessmentMode"'), '평가지 제작 전환 버튼이 화면에 남아 있습니다.');
assert(!html.includes('id="learningSheetModeTabs"'), '학습지 종류 선택 탭이 화면에 남아 있습니다.');
assert(html.includes('data-tab="wrongNotebookBuilder">오답노트 만들기</button>'), '오답노트 메뉴가 표시되지 않습니다.');
assert(!html.includes('data-tab="wrongNotebookBuilder">학습지 만들기</button>'), '기존 학습지 메뉴명이 남아 있습니다.');
assert(html.includes('data-tab="assessment" hidden="" aria-hidden="true" inert="" style="display:none!important"'), '평가 기록 메뉴가 숨겨져 있지 않습니다.');
assert(html.includes('id="assessment" hidden="" aria-hidden="true" inert="" style="display:none!important"'), '평가 기록·채점 화면 전체가 숨겨져 있지 않습니다.');
assert(html.includes('id="assessmentList"') && html.includes('id="assessmentScoring"'), '기존 평가 자료 호환 영역이 유지되지 않습니다.');
assert(!html.includes(String.fromCharCode(92) + 'n'), 'HTML에 문자 그대로의 줄바꿈 표기가 남아 있습니다.');
assert(html.includes('id="assessmentBuilder" hidden="" aria-hidden="true" inert="" style="display:none!important"'), '구형 스크립트 호환용 제작 UI가 숨겨져 있지 않습니다.');
assert(html.includes('같은 학생·교재·기록으로 비교하려면 표준 버전에서'), '별도 데이터 폴더와 백업 안내가 없습니다.');
assert(pkg.version === '1.17.7', '비교 버전 번호가 올바르지 않습니다.');
assert(pkg.build.appId === 'kr.nayun.learningmanager.notebookonly', '표준 버전과 앱 ID가 분리되지 않았습니다.');
assert(pkg.build.productName.includes('오답노트형'), '비교 버전 제품명이 구분되지 않았습니다.');
assert(main.includes('Nayuni Learning Manager - Notebook Only'), '사용자 데이터 폴더가 표준 버전과 분리되지 않았습니다.');
assert(switcher.includes('builder.hidden=true'), '평가지 제작 화면을 숨기는 처리가 없습니다.');

assert(!html.includes('data-bank-mode="custom"'), '직접 출제 전환 버튼이 남아 있습니다.');
assert(!html.includes('>직접 출제</button>'), '직접 출제 버튼 문구가 남아 있습니다.');
assert(html.includes('id="bankModeTabs" hidden="" aria-hidden="true" inert="" style="display:none!important"'), '직접 출제 방식 탭 컨테이너가 숨겨져 있지 않습니다.');
assert(html.includes('id="customRegistrationFields" hidden="" aria-hidden="true" inert="" style="display:none!important"'), '직접 출제 입력 폼이 숨겨져 있지 않습니다.');
assert(html.includes('id="customQuestionPreviewCard" hidden="" aria-hidden="true" inert="" style="display:none!important"'), '직접 출제 미리보기 폼이 숨겨져 있지 않습니다.');
assert(!html.includes('<option value="custom">직접 출제</option>'), '문제 등록 방식에 직접 출제 옵션이 남아 있습니다.');
const wnStart = html.indexOf('<select id="wnSourceType">');
const wnEnd = html.indexOf('</select>', wnStart);
const pmStart = html.indexOf('<select id="pmSource">');
const pmEnd = html.indexOf('</select>', pmStart);
const wnSourceOptions = html.slice(wnStart, wnEnd);
const pmSourceOptions = html.slice(pmStart, pmEnd);
assert(!wnSourceOptions.includes('value="custom"'), '오답노트 출처 필터에 직접 만든 문제 옵션이 남아 있습니다.');
assert(!pmSourceOptions.includes('value="custom"'), '등록 문제 출처 필터에 직접 만든 문제 옵션이 남아 있습니다.');
assert(html.includes('id="workbookPdfWorkspace"'), '문제집 PDF 추출 기능은 유지되어야 합니다.');
assert(html.includes('id="workbookRegistrationFields"'), '문제집에서 추출 등록 기능은 유지되어야 합니다.');

console.log('Notebook-only comparison edition regression test passed.');
