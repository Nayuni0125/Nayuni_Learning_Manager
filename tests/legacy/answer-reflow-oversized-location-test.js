'use strict';
const fs=require('fs');
const s=require('../helpers/read-index').readIndex();
const block=s.match(/<script id="answer-measured-reflow-v1531">([\s\S]*?)<\/script>/);
if(!block)throw new Error('answer reflow script missing');
const b=block[1];
for(const token of ['page:packed+1','column','isolated:!!entry&&entry.oversized===true','root.dataset.nayuniAnswerOversizedDetails=JSON.stringify(oversizedDetails)'])
 if(!b.includes(token))throw new Error('missing oversized-card location token: '+token);
const core=require('../../js/pagination-core');
const cards=[{id:'small',h:30},{id:'large',h:125},{id:'next',h:20}];
const packs=core.paginateQuestions(cards,x=>x.h,100);
const largePack=packs.find(pack=>pack.left.some(e=>e.item.id==='large')||pack.right.some(e=>e.item.id==='large'));
if(!largePack)throw new Error('oversized item not packed');
const entry=[...largePack.left,...largePack.right].find(e=>e.item.id==='large');
if(!entry.oversized)throw new Error('oversized item not flagged');
if([...largePack.left,...largePack.right].length!==1)throw new Error('oversized item not isolated');
if(!core.validatePages(packs,100).valid)throw new Error('isolated oversized pagination failed validation');
console.log('oversized card location/solo-page regression test passed (static integration + pure core test)');