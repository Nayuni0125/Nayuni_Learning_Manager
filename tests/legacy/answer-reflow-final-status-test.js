'use strict';
const fs=require('fs');
const s=require('../helpers/read-index').readIndex();
const block=s.match(/<script id="answer-measured-reflow-v1531">([\s\S]*?)<\/script>/);
if(!block)throw new Error('answer reflow script missing');
const code=block[1];
for(const token of [
  "root.dataset.nayuniAnswerOverflowStatus='correction-pending'",
  "actionableOverflow.length?'unresolved':(overflow.length?'single-card-overflow':'none')",
  'dataset.nayuniAnswerOverflowCorrectionExhausted=String(actionableOverflow.length>0&&correctionPass>=MAX_CORRECTION_PASSES)'
]) if(!code.includes(token)) throw new Error('missing overflow outcome status token: '+token);
console.log('answer reflow final overflow outcome status structure: PASS (static check)');