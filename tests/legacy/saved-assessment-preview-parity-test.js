'use strict';
const fs=require('fs');
const html=require('../helpers/read-index').readIndex();
function assert(ok,msg){if(!ok)throw new Error(msg);}
const rendererStart=html.indexOf('function renderAssessmentLivePreview(snapshotOptions={})');
const savedStart=html.indexOf('window.openSavedAssessmentPreview=id=>{',rendererStart);
const savedEnd=html.indexOf('\n  window.renderSavedAssessments=function()',savedStart);
assert(rendererStart>=0,'Snapshot-capable assessment renderer is missing');
assert(savedStart>rendererStart&&savedEnd>savedStart,'Saved assessment preview handler is missing');
const renderer=html.slice(rendererStart,savedStart);
const saved=html.slice(savedStart,savedEnd);
assert(renderer.includes('Array.isArray(snapshotOptions.questions)?snapshotOptions.questions:assessmentQuestionSnapshots()'), 'Renderer must accept the saved question snapshot');
assert(renderer.includes('window.NayuniPaginationCore?.paginateQuestions(qs,estimate,cap)'), 'Live and saved previews must share the same pagination core');
assert(saved.includes('const previousHtml=host.innerHTML;'), 'Saved preview must preserve the editor preview');
assert(saved.includes('renderAssessmentLivePreview({questions:qs'), 'Saved preview must render its own saved question snapshot');
assert(saved.includes('window.openBuilderPreview('), 'Saved preview must pass through the common print-preview wrapper');
assert(saved.includes('finally{\n      host.innerHTML=previousHtml;'), 'Editor preview must be restored even if opening the saved preview fails');
assert(saved.includes('orgName:a.orgName')&&saved.includes('logo:a.logo'), 'Saved preview must use saved branding snapshot');
console.log('Saved-assessment/live-preview parity regression checks passed (static source checks; GUI verification still required).');