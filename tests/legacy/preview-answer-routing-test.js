const fs=require('fs');
const s=require('../helpers/read-index').readIndex();
const marker='assessment-single-source-final-v1488';
const i=s.indexOf(marker);
if(i<0) throw new Error('v1488 wrapper not found');
const block=s.slice(i,i+5000);
if(!block.includes('toggle.onclick=()=>window.openBuilderPreview(title,subtitle,logo,info,questions,mode,true)')) throw new Error('Answer toggle does not route through the current preview wrapper');
console.log('Preview answer routing test passed');