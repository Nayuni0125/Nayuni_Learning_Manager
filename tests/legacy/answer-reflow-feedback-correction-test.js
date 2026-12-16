'use strict';
const fs=require('fs');const s=require('../helpers/read-index').readIndex();
const block=s.match(/<script id="answer-measured-reflow-v1531">([\s\S]*?)<\/script>/);
if(!block)throw new Error('answer measured reflow script not found');
const b=block[1];
for(const token of ['feedbackCapacity=null','feedbackCapacity===null?rawCapacity-6','cardCount:col.querySelectorAll(\':scope > .builder-preview-question\').length','const actionableOverflow=overflow.filter(x=>x.cardCount>1)','correctionPass<MAX_CORRECTION_PASSES','if(nextCapacity<capacity)','root.dataset.nayuniAnswerOversizedCards','root.dataset.nayuniAnswerOversizedDetails=JSON.stringify(oversizedDetails)','const oversizedDetails=oversizedCards.map(x=>{','root.dataset.nayuniAnswerActionableOverflow=String(actionableOverflow.length)','root.dataset.nayuniAnswerCorrectionPasses=String(correctionPass)'])
 if(!b.includes(token))throw new Error('missing actionable overflow correction token: '+token);
if(b.includes('oversizedCards.length===0'))throw new Error('global oversized-card gate remains and could suppress correction for other overflowing columns');
if(b.includes('signature!==lastLayoutSignature')||b.includes('lastLayoutSignature'))throw new Error('obsolete layout-signature gate remains');
console.log('Answer reflow actionable overflow correction audit passed (static; no GUI proof).');