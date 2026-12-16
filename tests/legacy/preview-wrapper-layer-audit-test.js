const fs=require('fs');
const html=require('../helpers/read-index').readIndex();
const report=JSON.parse(fs.readFileSync(require('path').join(__dirname,'preview-wrapper-layer-audit.json'),'utf8'));
const actual=[...html.matchAll(/window\.openBuilderPreview\s*=\s*function\s*\(/g)].length;
if(actual!==report.assignmentCount) throw new Error(`Wrapper count changed (${actual}) but audit report was not refreshed (${report.assignmentCount})`);
if(actual<2) throw new Error('Expected layered preview wrappers; audit should be refreshed after any consolidation');
if(!report.notes.some(x=>x.includes('static source audit'))) throw new Error('Audit caveat missing');
console.log('Preview wrapper layer audit test passed (static layer count and caveats).');