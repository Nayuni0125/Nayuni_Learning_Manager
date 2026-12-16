'use strict';
const fs=require('fs');
const html=require('../helpers/read-index').readIndex();
function assert(ok,msg){if(!ok)throw new Error(msg);}
const ids=[...html.matchAll(/<script\s+id=\"([^\"]+)\"/g)].map(m=>m[1]);
const relevant=ids.filter(id=>/assessment.*(preview|print|rebuild|diagnostic)|assessment-single-source/i.test(id));
const layerIds=['assessment-live-as-source-v1485','assessment-dedicated-print-fix-v1-15-09','assessment-explicit-columns-js-v1-14-38','v1-14-81-assessment-actual-preview-rebuild','assessment-single-source-final-v1488','assessment-pagination-dom-overflow-diagnostic-v1530'];
layerIds.forEach(id=>assert(html.includes(id),'Required wrapper layer not found: '+id));
const finalWrapper=html.slice(html.indexOf('<script id=\"assessment-single-source-final-v1488\"'),html.indexOf('</script>',html.indexOf('<script id=\"assessment-single-source-final-v1488\"')));
assert(finalWrapper.includes('liveHost.querySelectorAll(\'.assessment-live-page-v72\')'),'Final wrapper must clone the live preview page DOM');
assert(finalWrapper.includes('cloneNode(true)'),'Final wrapper must clone pages rather than estimate a separate layout');
assert(finalWrapper.includes('window.print()'),'Final wrapper print action missing');
const diagnostic=html.slice(html.indexOf('<script id=\"assessment-pagination-dom-overflow-diagnostic-v1530\"'),html.indexOf('</script>',html.indexOf('<script id=\"assessment-pagination-dom-overflow-diagnostic-v1530\"')));
assert(diagnostic.includes('prior(title,subtitle,logo,info,questions,mode,answerMode)'),'Diagnostic wrapper must preserve prior wrapper call');
assert(diagnostic.includes('assessment-live-page-v72'),'Diagnostic must inspect cloned/live page class');
assert(diagnostic.includes('assessment-live-col-v72'),'Diagnostic must inspect explicit column geometry');
assert(diagnostic.includes('getBoundingClientRect'),'Diagnostic must measure rendered geometry');
assert(diagnostic.includes('pendingImages'),'Diagnostic must report image loading state');
console.log(`Preview wrapper audit passed: ${relevant.length} script layers; clone-based final path and overflow diagnostic verified.`);