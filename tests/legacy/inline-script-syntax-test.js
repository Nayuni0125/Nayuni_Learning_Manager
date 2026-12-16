'use strict';
const fs=require('fs');
const html=require('../helpers/read-index').readIndex();
const scripts=[...html.matchAll(/<script\b[^>]*>([\s\S]*?)<\/script>/gi)];
const failures=[];let checked=0;
scripts.forEach((match,index)=>{
  const source=match[1].trim();if(!source)return;
  checked++;
  try{new Function(source);}catch(error){
    const id=(match[0].match(/<script[^>]*id="([^"]+)/)||[])[1]||`script-${index+1}`;
    failures.push(`${id}: ${error.message}`);
  }
});
if(failures.length)throw new Error(`Inline script syntax errors (${failures.length}/${checked}):\n${failures.join('\n')}`);
console.log(`Inline script syntax test passed: ${checked} non-empty script blocks parsed.`);