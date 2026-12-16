'use strict';
const fs=require('fs');
const html=require('../helpers/read-index').readIndex();
const block=html.match(/<script id="answer-measured-reflow-v1531">([\s\S]*?)<\/script>/)?.[1];
if(!block) throw new Error('answer reflow block missing');
if(!block.includes("const colsSel='.assessment-explicit-column-v81'")) throw new Error('answer reflow must target actual renderer columns v81');
if(block.includes("const colsSel='.assessment-explicit-col-v72'")) throw new Error('stale v72 selector remains');
if(!html.includes('answer-measured-column-capacity-v1532')) throw new Error('column capacity CSS missing');
console.log('Answer reflow selector integration check passed (static selector and capacity CSS).');