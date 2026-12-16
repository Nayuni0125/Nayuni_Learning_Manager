const fs=require('fs');
const s=fs.readFileSync(require('path').join(__dirname,'..','..','js','pagination-reflow.js'),'utf8');
if(s.includes('some(i=>!i.complete||!i.naturalWidth)')) throw new Error('Reflow still rejects failed images after settlement');
if(s.includes('filter(img=>!img.complete||!img.naturalWidth)')) throw new Error('settlement callback still treats failed images as pending');
if(s.includes('if(!img.complete||!img.naturalWidth)pendingImages++')) throw new Error('diagnostic still reports settled errors as pending');
if(!s.includes('assessment-image-loaded-reflow-v1531')) throw new Error('image reflow integration missing');
console.log('pagination image error integration test passed');