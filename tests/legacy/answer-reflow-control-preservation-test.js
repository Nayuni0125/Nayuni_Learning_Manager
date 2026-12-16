const fs=require('fs');
const html=require('../helpers/read-index').readIndex();
const block=html.match(/<script id="answer-measured-reflow-v1531">[\s\S]*?<\/script>/)?.[0];
if(!block)throw new Error('answer measured reflow block missing');
if(block.includes('pages[0].parentNode.replaceChildren(...rebuilt)'))throw new Error('reflow must not replace the entire root and erase controls');
if(!block.includes('parent.insertBefore(pg,anchor)')||!block.includes('pages.forEach(pg=>pg.remove())'))throw new Error('answer reflow must replace only the pages and preserve root controls');
console.log('Answer reflow control-preservation check passed (static).');