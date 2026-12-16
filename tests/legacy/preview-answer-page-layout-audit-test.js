const fs=require('fs');
const html=require('../helpers/read-index').readIndex();
const block=html.match(/<script[^>]*>\s*\(\(\)=>\{const prior=window\.openBuilderPreview[\s\S]*?assessment-explicit-cols-v81[\s\S]*?<\/script>/);
if(!block) throw new Error('Answer-mode final layout wrapper not found');
const s=block[0];
for(const [name,needle] of [
 ['assessment-mode path','mode!==\'assessment\''],
 ['question array validation','Array.isArray(questions)'],
 ['answer-mode-aware HTML rendering','buildQuestionHtml(q,questions.indexOf(q)+1,answerMode)'],
 ['explicit two-column answer layout','assessment-explicit-cols-v81'],
 ['estimated pagination','const estimate=q=>'],
 ['recursive mode toggle','!answerMode'],
 ['answer print label','정답지 인쇄'],
 ['page numbering','pi+1']
]) if(!s.includes(needle)) throw new Error('Missing answer-layout guard: '+name);
console.log('Answer page-layout audit passed (static: answer-mode fallback layout, pagination, toggle and printing hooks).');