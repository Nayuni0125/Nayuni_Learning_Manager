const fs=require('fs');const s=require('../helpers/read-index').readIndex();
if(!s.includes('nayuniAnswerOverflowCauseHints'))throw new Error('cause hints data attribute missing');
if(!s.includes('이미지 ${imgs.length}개·${Math.ceil(imageHeight)}px'))throw new Error('image cause hint missing');
if(!s.includes('표 ${tables.length}개'))throw new Error('table cause hint missing');
if(!s.includes('큰 글자 ${Math.ceil(maxFont)}px'))throw new Error('font-size cause hint missing');
if(!s.includes('x.hint} · ${x.recommendation} · ${x.page}페이지'))throw new Error('cause hint not shown in locate button');
console.log('answer overflow cause hints test passed (static)');