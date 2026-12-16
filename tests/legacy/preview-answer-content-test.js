'use strict';
const fs=require('fs');
const html=require('../helpers/read-index').readIndex();
function assert(ok,msg){if(!ok)throw new Error(msg);}
// Characterize the original question-rendering helper: answer mode adds answer/explanation
// and suppresses student answer-writing spaces; student mode does the reverse.
const helper=html.match(/function builderAnswerSpace\([\s\S]*?function buildQuestionHtml\([\s\S]*?\}\}/);
assert(helper,'Question HTML helpers not found');
const source=helper[0];
assert(source.includes("if(answer?'':builderAnswerSpace")||source.includes("builderAnswerSpace(p.questionType,p.sourceType)"),'Student answer-space helper call missing');
assert(source.includes("${answer?`<p><b>정답:</b>")||source.includes('정답:'),'Answer text path missing');
assert(source.includes('p.explanation'),'Explanation path missing');
assert(source.includes('p.answer||\'미입력\''),'Missing-answer fallback not found');
assert(source.includes('answer?\'\':builderAnswerSpace')||source.includes('answer?')&&source.includes('builderAnswerSpace'),'Answer mode should suppress answer-writing spaces');
console.log('Answer content-mode characterization passed.');