'use strict';
const fs=require('fs');
const html=require('../helpers/read-index').readIndex();
function assert(ok,msg){if(!ok)throw new Error(msg);}
const start=html.indexOf('<script id="assessment-single-source-final-v1488">');
const end=html.indexOf('</script>',start);
assert(start>=0&&end>start,'single-source wrapper block not found');
const block=html.slice(start,end);
assert(block.includes("if(mode!=='assessment'||answerMode)return previous"),'Wrapper fallback path for answer mode should be recorded');
assert(block.includes('toggle.onclick=()=>window.openBuilderPreview(title,subtitle,logo,info,questions,mode,true)'), 'Answer toggle should route through current preview wrapper');
assert(html.includes('assessment-explicit-cols-v72'),'live explicit layout present');
assert(html.includes('assessment-explicit-cols-v81'),'legacy explicit layout present');
console.log('Answer-toggle routing regression check passed.');