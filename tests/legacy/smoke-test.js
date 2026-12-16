'use strict';
const fs=require('fs');const path=require('path');const zlib=require('zlib');
const root=path.join(__dirname,'..','..');
for(const f of ['index.html','main.js','preload.js','package.json','initial-data.json','storage-core.js'])if(!fs.existsSync(path.join(root,f)))throw new Error('Missing required file: '+f);
const seed=JSON.parse(fs.readFileSync(path.join(root,'initial-data.json'),'utf8'));
for(const k of ['students','books','wrongs','problems'])if(!Array.isArray(seed[k]))throw new Error('Invalid initial data: '+k);
const sample=JSON.stringify({students:[],books:[],wrongs:[],problems:[],assessments:[]});
const packed=zlib.gzipSync(Buffer.from(sample),{level:9});const restored=zlib.gunzipSync(packed).toString();
if(restored!==sample)throw new Error('gzip round-trip failed');
const main=fs.readFileSync(path.join(root,'main.js'),'utf8');
const core=fs.readFileSync(path.join(root,'storage-core.js'),'utf8');
if(!main.includes('./storage-core')||!core.includes('gunzipSync')||!core.includes('gzipSync'))throw new Error('Compressed store implementation missing');
if(!main.includes('storageReadBlocked')||!main.includes('자동 저장을 차단'))throw new Error('Read-error write protection missing');
console.log('Smoke test passed: required files, seed schema, gzip round-trip, compressed store hooks, and read-error write protection.');

const mainSource = require('fs').readFileSync(require('path').join(__dirname, '..', '..', 'main.js'), 'utf8');
if (!mainSource.includes('--max-old-space-size=4096')) throw new Error('Large-data heap setting missing');
console.log('large-data heap configuration verified');