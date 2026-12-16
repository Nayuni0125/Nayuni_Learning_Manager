'use strict';
/** Deterministic sequential two-column pagination helper. Pure; no DOM assumptions. */
function paginateQuestions(items, getHeight, capacity) {
  if (!Array.isArray(items)) throw new TypeError('items must be an array');
  if (typeof getHeight !== 'function') throw new TypeError('getHeight must be a function');
  if (!(Number.isFinite(capacity) && capacity > 0)) throw new RangeError('capacity must be positive');
  const pages=[]; let page={left:[],right:[]}, side=0, used=[0,0];
  const push=()=>{if(page.left.length||page.right.length)pages.push(page);page={left:[],right:[]};side=0;used=[0,0];};
  items.forEach((item,index)=>{
    const raw=getHeight(item,index), h=Number(raw);
    if(!(Number.isFinite(h)&&h>=0)) throw new RangeError(`invalid height at index ${index}`);
    // Oversized items occupy a column/page alone rather than corrupting the next item.
    if(h>capacity){ if(page.left.length||page.right.length)push(); page.left.push({item,index,height:h,oversized:true}); push(); return; }
    if(side===0 && page.left.length && used[0]+h>capacity) side=1;
    if(side===1 && page.right.length && used[1]+h>capacity){push();}
    const target=side===0?page.left:page.right; target.push({item,index,height:h}); used[side]+=h;
  });
  push();
  return pages;
}
/** Validate that the generated page/column data is internally consistent. */
function validatePages(pages, capacity) {
  if (!Array.isArray(pages)) throw new TypeError('pages must be an array');
  if (!(Number.isFinite(capacity) && capacity > 0)) throw new RangeError('capacity must be positive');
  const issues=[];
  pages.forEach((page,pageIndex)=>['left','right'].forEach(column=>{
    const items=page?.[column];
    if(!Array.isArray(items)){issues.push({pageIndex,column,type:'missing-column'});return;}
    const total=items.reduce((sum,entry)=>sum+(Number(entry?.height)||0),0);
    if(items.some(entry=>!Number.isFinite(entry?.height)||entry.height<0))
      issues.push({pageIndex,column,type:'invalid-height'});
    if(total>capacity && !(items.length===1 && items[0]?.oversized===true))
      issues.push({pageIndex,column,type:'column-overflow',total,capacity});
    if(items.length>1 && items.some(entry=>entry?.oversized===true))
      issues.push({pageIndex,column,type:'oversized-not-isolated'});
  }));
  return {valid:issues.length===0,issues};
}
if(typeof module!=='undefined'&&module.exports)module.exports={paginateQuestions,validatePages};
if(typeof window!=='undefined')window.NayuniPaginationCore={paginateQuestions,validatePages};