'use strict';
const fs=require('fs');
const html=require('../helpers/read-index').readIndex();
const reflow=fs.readFileSync(require('path').join(__dirname,'..','..','js','pagination-reflow.js'),'utf8');
function assert(ok,msg){if(!ok)throw new Error(msg);}
// Both the live assessment preview and print preview must use the same emitted page/column/question classes.
assert(html.includes("assessment-live-page-v72") && html.includes("assessment-live-col-v72"), 'live preview page/column classes missing');
assert(html.includes("renderAssessmentLivePreview") || html.includes("renderAssessmentBuilder=function"), 'assessment live preview render hook missing');
assert(html.includes("assessment-preview-cloned-content") && html.includes("liveHost.querySelectorAll('.assessment-live-page-v72')"), 'print preview clone path does not reference live pages');
assert(html.includes("window.print()"), 'print action missing');
assert(reflow.includes("#abLivePreview .builder-live-preview-content") && reflow.includes("assessment-live-page-v72"), 'reflow module targets different live preview structure');
assert(reflow.includes("host.replaceChildren(...fresh)"), 'reflow replacement step missing');
console.log('Preview/print parity structure tests passed (static structure only; no GUI or print validation).');