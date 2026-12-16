'use strict';
const fs=require('fs'),path=require('path'),os=require('os');
const {readStore,writeCompressedStore,validateStore,createValidatedSnapshot}=require('../../storage-core');
const tmp=fs.mkdtempSync(path.join(os.tmpdir(),'nayuni-core-test-'));
try {
 const legacy=path.join(tmp,'legacy.json'), gz=path.join(tmp,'store.json.gz');
 const original=JSON.stringify({students:[{id:1}],books:[{id:2}],wrongs:[{image:'data:image/png;base64,abc'}],problems:[],assessments:[{id:3}]});
 fs.writeFileSync(legacy,original);
 if(readStore(gz,legacy)!==original)throw Error('legacy read failed');
 const next=JSON.stringify({students:[{id:1},{id:4}],books:[{id:2}],wrongs:[{image:'x'}],problems:[],assessments:[]});
 const seedWrite=writeCompressedStore(gz,original);if(!seedWrite.ok)throw Error(seedWrite.error);
 const result=writeCompressedStore(gz,next);if(!result.ok)throw Error(result.error);
 if(readStore(gz,legacy)!==next)throw Error('gzip read mismatch');
 if(!fs.existsSync(gz+'.previous'))throw Error('previous compressed store was not retained');
 if(require('zlib').gunzipSync(fs.readFileSync(gz+'.previous')).toString('utf8')!==original)throw Error('previous compressed store content mismatch');
 if(fs.readFileSync(legacy,'utf8')!==original)throw Error('legacy was altered');
 let invalid=writeCompressedStore(gz,'{bad json');if(invalid.ok)throw Error('invalid JSON accepted');
 if(readStore(gz,legacy)!==next)throw Error('failed write corrupted existing compressed store');
 // Recovery test: damaged active gzip should prefer the newer .previous over stale legacy.
 fs.writeFileSync(gz,Buffer.from('damaged gzip'));
 if(readStore(gz,legacy)!==original)throw Error('corrupt gzip fallback failed');
 const snap=path.join(tmp,'snapshot.gz');
 if(!createValidatedSnapshot(snap,gz,legacy))throw Error('snapshot creation returned false');
 if(require('zlib').gunzipSync(fs.readFileSync(snap)).toString('utf8')!==original)throw Error('snapshot did not use valid recovery data');
 // If both the active gzip and legacy JSON are unavailable, recover from .previous.
 fs.writeFileSync(gz,Buffer.from('damaged active'));
 fs.rmSync(legacy,{force:true});
 if(readStore(gz,legacy)!==original)throw Error('previous compressed recovery failed');
 const snapPrev=path.join(tmp,'snapshot-previous.gz');
 if(!createValidatedSnapshot(snapPrev,gz,legacy))throw Error('previous-file snapshot creation failed');
 if(require('zlib').gunzipSync(fs.readFileSync(snapPrev)).toString('utf8')!==original)throw Error('snapshot failed to use .previous recovery');
 // Recovery write must not overwrite a known-good .previous with corrupt active bytes.
 const recoveryWrite=writeCompressedStore(gz,next);if(!recoveryWrite.ok)throw Error(recoveryWrite.error);
 if(require('zlib').gunzipSync(fs.readFileSync(gz+'.previous')).toString('utf8')!==original)throw Error('recovery write replaced known-good previous with corrupt active bytes');
 if(readStore(gz,legacy)!==next)throw Error('recovery write did not install new active store');
 // A valid compressed store should be snapshotted directly.
 writeCompressedStore(gz,next);
 const snap2=path.join(tmp,'snapshot2.gz');
 if(!createValidatedSnapshot(snap2,gz,legacy))throw Error('compressed snapshot creation failed');
 if(require('zlib').gunzipSync(fs.readFileSync(snap2)).toString('utf8')!==next)throw Error('snapshot failed to capture active compressed store');
 let schema=false;try{validateStore({students:[],books:[],wrongs:[]});}catch{schema=true;}if(!schema)throw Error('invalid schema accepted');
 // Repeated data:image values are compacted on disk and transparently expanded for the UI.
 const repeatImage='data:image/png;base64,REPEATED_IMAGE_FIXTURE';
 const repeatedPayload=JSON.stringify({students:[],books:[],wrongs:[{image:repeatImage,images:[repeatImage,repeatImage]}],problems:[{images:[repeatImage]}],assessments:[]});
 const dedupWrite=writeCompressedStore(gz,repeatedPayload);if(!dedupWrite.ok)throw Error(dedupWrite.error);
 const compactDisk=require('zlib').gunzipSync(fs.readFileSync(gz)).toString('utf8');
 if(!compactDisk.includes('__nayuniImageDedupV1')||compactDisk.split(repeatImage).length-1!==1)throw Error('repeated image was not deduplicated on disk');
 if(readStore(gz,legacy)!==repeatedPayload)throw Error('deduplicated storage did not transparently expand to UI-compatible JSON');
 // Reserved-marker user data must not be silently compacted/rewritten.
 const markerPayload=JSON.stringify({students:[],books:[],wrongs:[{image:repeatImage,__nayuniImageRef:'user-value'}],problems:[],assessments:[]});
 const markerCompacted=require('../../storage-core').compactImages(JSON.parse(markerPayload));
 if(markerCompacted!==markerPayload)throw Error('reserved marker collision altered user data');
 // Broken references must fail loudly instead of silently replacing images with empty strings.
 let brokenRef=false;try{require('../../storage-core').expandImages({__nayuniImageDedupV1:{},wrongs:[{image:{__nayuniImageRef:'missing'}}]});}catch{brokenRef=true;}if(!brokenRef)throw Error('missing image reference was silently accepted');
 console.log('Storage-core tests passed: legacy read, gzip write/read, original preservation, invalid write rejection, existing-store integrity, damaged-gzip legacy recovery, snapshot recovery/validation, and repeated-image compact storage with transparent expansion.');
} finally {fs.rmSync(tmp,{recursive:true,force:true});}