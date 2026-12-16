const fs=require('fs');
const html=require('../helpers/read-index').readIndex();
const report=JSON.parse(fs.readFileSync(require('path').join(__dirname,'preview-wrapper-layer-audit.json'),'utf8'));
const expected=7;
const actual=[...html.matchAll(/window\.openBuilderPreview\s*=\s*function\s*\(/g)].length;
if(actual!==expected||report.assignmentCount!==expected)throw new Error(`Expected ${expected} layers; source/report=${actual}/${report.assignmentCount}`);
const anchors=['builder-live-preview-content','assessment-live-page-v72','estimate=q=>','assessment-pagination-dom-overflow-diagnostic-v1530','answer-measured-reflow-v1531'];
for(const a of anchors)if(!html.includes(a))throw new Error(`Expected structural anchor missing: ${a}`);
console.log('Preview wrapper layer classification test passed (static anchors; not runtime proof).');