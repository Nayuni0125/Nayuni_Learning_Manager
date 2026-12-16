'use strict';
const fs=require('fs');
const s=require('../helpers/read-index').readIndex();
if(!s.includes('answer-overflow-status-panel-v1533'))throw new Error('status panel CSS missing');
const block=s.match(/<script id="answer-measured-reflow-v1531">([\s\S]*?)<\/script>/);
if(!block)throw new Error('answer measured reflow script missing');
const code=block[1];
for(const token of ['showStatus(\'correction-pending\',\'정답지 페이지 배치 검사 중…\')','정답지 페이지 넘침 보정 중','페이지 배치 정상','큰 단일 문항 넘침 감지','페이지 넘침 해결되지 않음']) if(!code.includes(token))throw new Error('status panel behavior missing: '+token);
console.log('answer overflow status panel structure: PASS (static check)');