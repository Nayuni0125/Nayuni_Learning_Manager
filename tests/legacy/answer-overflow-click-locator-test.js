const fs=require('fs');const s=require('../helpers/read-index').readIndex();
if(!s.includes('detail.label')||!s.includes('target.scrollIntoView')||!s.includes('actionableOverflow.map(x=>({label:'))throw new Error('overflow detail click locator missing');
if(!s.includes('oversizedDetails.map(x=>({label:'))throw new Error('oversized question click locator missing');
if(!s.includes('marked.forEach(card=>{card.style.outline=\'2px solid #fbbf24\''))throw new Error('column locator does not highlight all question cards');
if(!s.includes('pg.scrollIntoView({behavior:\'smooth\',block:\'center\'})'))throw new Error('column locator does not scroll containing page into view');
console.log('answer overflow click locator test passed (static)');