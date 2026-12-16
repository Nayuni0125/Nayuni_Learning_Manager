const fs=require('fs');
const html=require('../helpers/read-index').readIndex();
const assignmentCount=(html.match(/window\.openBuilderPreview\s*=\s*function/g)||[]).length;
const checks={
 wrapperAssignments:assignmentCount,
 finalLiveClone:html.includes('assessment-single-source-final-v1488')&&html.includes('assessment-live-page-v72'),
 diagnostic:html.includes('assessment-pagination-dom-overflow-diagnostic-v1530'),
 legacyV81Fallback:html.includes('assessment-explicit-cols-v81')&&html.includes('assessment-explicit-column-v81'),
 answerModeFallback:html.includes('if(mode!==\'assessment\'||answerMode)return previous'),
 printPopupPath:html.includes("const pop=window.open('','_blank')")
};
if(assignmentCount!==7)throw new Error(`Expected seven wrapper assignments, found ${assignmentCount}`);
for(const [k,v] of Object.entries(checks))if(k!=='wrapperAssignments'&&!v)throw new Error(`Call-chain audit failed: ${k}`);
console.log('Preview call-chain audit passed',checks);