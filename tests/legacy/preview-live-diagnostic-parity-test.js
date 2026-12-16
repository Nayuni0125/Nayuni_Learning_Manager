'use strict';
const fs=require('fs');
const html=require('../helpers/read-index').readIndex();
function assert(ok,msg){if(!ok)throw new Error(msg);}
const live=html.slice(html.indexOf("host.innerHTML=pages.map((p,i)=>`<div class=\"paper-mini notebook-print-sheet assessment-mini-sheet assessment-live-page-v72\""),html.indexOf('</script>',html.indexOf("host.innerHTML=pages.map((p,i)=>`<div class=\"paper-mini notebook-print-sheet assessment-mini-sheet assessment-live-page-v72\"")));
assert(live.includes('assessment-live-page-v72'),'Live preview page markup not located');
assert(live.includes('assessment-live-col-v72'),'Live preview columns missing');
const final=html.slice(html.indexOf('<script id="assessment-single-source-final-v1488"'),html.indexOf('</script>',html.indexOf('<script id="assessment-single-source-final-v1488"')));
assert(final.includes("querySelectorAll('.assessment-live-page-v72')"),'Print-preview cloning must select live preview pages');
assert(final.includes('cloneNode(true)'),'Print-preview should clone live preview DOM');
const diagnostic=html.slice(html.indexOf('<script id="assessment-pagination-dom-overflow-diagnostic-v1530"'),html.indexOf('</script>',html.indexOf('<script id="assessment-pagination-dom-overflow-diagnostic-v1530"')));
assert(diagnostic.includes("querySelectorAll('.assessment-live-page-v72')"),'Overflow diagnostic selector must match live and cloned page class');
assert(diagnostic.includes("querySelectorAll('.assessment-live-col-v72')"),'Overflow diagnostic column selector must match live page column class');
assert(html.includes('assessment-live-explicit-cols-v72'),'Live preview explicit column wrapper missing');
console.log('Live/clone/diagnostic class parity checks passed (static only).');