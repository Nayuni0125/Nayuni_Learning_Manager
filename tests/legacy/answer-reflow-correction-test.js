'use strict';
const fs=require('fs');const s=require('../helpers/read-index').readIndex();
const block=s.match(/<script id="answer-measured-reflow-v1531">([\s\S]*?)<\/script>/);
if(!block)throw new Error('answer measured reflow script not found');
const b=block[1];
for(const token of ['MAX_CORRECTION_PASSES','correctionPass<MAX_CORRECTION_PASSES','requestAnimationFrame(()=>requestAnimationFrame(reflow))'])if(!b.includes(token))throw new Error('missing bounded correction token: '+token);
console.log('Answer reflow bounded correction audit passed (static code check; no GUI proof).');