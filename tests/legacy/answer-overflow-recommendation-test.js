const fs=require('fs');const s=require('../helpers/read-index').readIndex();
if(!s.includes('이미지 크기 또는 여백을 줄여 공간 확보'))throw new Error('image recommendation missing');
if(!s.includes('표의 폭·행 높이 또는 셀 여백 조정'))throw new Error('table recommendation missing');
if(!s.includes('글자 크기 또는 줄 간격 조정'))throw new Error('font recommendation missing');
if(!s.includes('문항 내부 여백·줄바꿈·텍스트 길이 확인'))throw new Error('general recommendation missing');
if(!s.includes('nayuniAnswerOverflowRecommendations'))throw new Error('recommendation data attribute missing');
if(!s.includes('x.recommendation} · ${x.page}페이지'))throw new Error('recommendation not displayed in locate action');
console.log('answer overflow recommendation test passed (static)');