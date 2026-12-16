'use strict';
const fs=require('fs');
const s=require('../helpers/read-index').readIndex();
if(!s.includes('페이지 넘침 해결되지 않음 — ${detail}'))throw new Error('unresolved overflow detail display missing');
if(!s.includes('큰 단일 문항 넘침 감지 — ${detail}'))throw new Error('oversized card detail display missing');
if(!s.includes('약 ${Math.ceil(x.excess)}px 초과'))throw new Error('excess measurement display missing');
if(!s.includes('${x.index}번 문항 (${x.page}페이지 ${x.column}열'))throw new Error('oversized card location display missing');
console.log('answer overflow status detail panel test passed (static)');