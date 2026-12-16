const fs=require('fs');
const vm=require('vm');
const source=require('../helpers/read-index').readIndex();
const match=source.match(/function paginateWrongNotebook\(qs\)\{[\s\S]*?\n  \}/);
if(!match)throw new Error('paginateWrongNotebook function not found');
const paginate=vm.runInNewContext(`${match[0]}; paginateWrongNotebook;`);
const questions=Array.from({length:16},(_,i)=>({
  id:i+1, questionText:`분수와 소수의 관계를 설명하고 알맞은 답을 고르세요. ${'문제 설명 '.repeat(5)}`,
  choices:['첫 번째 보기','두 번째 보기','세 번째 보기','네 번째 보기','다섯 번째 보기'],
  subject:'수학',bookName:'수학교재',unit:'1~5',page:24+i,sourceNumber:i+1,
  sourceType:'workbook'
}));
const pages=paginate(questions);
const flattened=pages.flatMap(p=>[...p.left,...p.right]);
if(pages.length<2)throw new Error(`Expected multiple pages for 16 realistic questions, got ${pages.length}`);
if(pages.slice(0,-1).some(p=>p.left.length===0||p.right.length===0))throw new Error('A non-final page advanced without using both columns.');
if(flattened.length!==questions.length)throw new Error(`Question count changed: ${flattened.length}/${questions.length}`);
if(flattened.some((q,i)=>q.id!==questions[i].id))throw new Error('Question order changed during pagination');
const dense=Array.from({length:10},(_,i)=>({
  id:i+1,questionText:'이미지와 긴 설명이 포함된 문제입니다. '.repeat(8),
  images:['data:image/png;base64,placeholder'],choices:['보기 하나','보기 둘','보기 셋'],
  sourceType:'custom',questionType:'essay'
}));
const densePages=paginate(dense);
if(densePages.length<2)throw new Error('Dense image/essay questions should be split across pages');
if(densePages.flatMap(p=>[...p.left,...p.right]).length!==dense.length)throw new Error('Dense question count changed');
console.log(`Wrong-notebook pagination tests passed: ${pages.length} pages for 16 questions; ${densePages.length} pages for 10 dense questions.`);

const htmlSource=require('../helpers/read-index').readIndex();
const a=htmlSource.indexOf('function paginateWrongNotebook');
const b=htmlSource.indexOf('function renderWrongLivePreview',a);
const paginationSource=htmlSource.slice(a,b);
if(/verticalGap\s*=\s*38/.test(paginationSource))throw new Error('legacy gap estimate must not be used');
if(!/cap=230\*pxPerMm/.test(paginationSource))throw new Error('Wrong-note column capacity must use 230mm');
if(!/margin-bottom:20mm!important/.test(htmlSource))throw new Error('20mm question gap rule missing');
console.log('Wrong-note measured layout and full-column-fill regression guard passed.');

const htmlSource20=require('../helpers/read-index').readIndex();
const a20=htmlSource20.indexOf('function paginateWrongNotebook');
const b20=htmlSource20.indexOf('function renderWrongLivePreview',a20);
const paginationSource20=htmlSource20.slice(a20,b20);
if(!/gapPx=20\*pxPerMm/.test(paginationSource20))throw new Error('20mm gap must be included once in pagination height');
if(!/cap=230\*pxPerMm/.test(paginationSource20))throw new Error('Wrong-note column capacity must use 230mm');
if(!/margin-bottom:20mm!important/.test(htmlSource20))throw new Error('20mm question spacing rule missing');
console.log('20mm wrong-note spacing regression guard passed.');

if(!/questionCard\(q,index\+1,true\)/.test(paginationSource20) || !/template\.firstElementChild/.test(paginationSource20)) {
  throw new Error('DOM measurement must measure the single rendered questionCard node, not a nested duplicate.');
}
console.log('Single-card DOM measurement regression guard passed.');