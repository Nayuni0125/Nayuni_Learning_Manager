'use strict';
const fs=require('fs');
const s=require('../helpers/read-index').readIndex();
const block=s.match(/<script id="answer-measured-reflow-v1531">([\s\S]*?)<\/script>/);
if(!block)throw new Error('answer reflow script missing');
const code=block[1];
for(const token of ['scrollHeight>col.clientHeight+2','nayuniOverflow','nayuniAnswerOverflowDetails','[Nayuni answer reflow overflow audit]'])
 if(!code.includes(token))throw new Error('missing overflow diagnostic token: '+token);
console.log('answer reflow overflow diagnostic structure: PASS');