// assessment-image-loaded-reflow-v1531 - extracted and stabilized in v1.15.36
(()=>{
 const render=window.renderAssessmentBuilder;
 if(typeof render!=='function'||window.__nayuniReflowInstalled)return;
 window.__nayuniReflowInstalled=true;
 let scheduled=false, waiting=false, rerun=false;
 function reflow(){
  const host=document.querySelector('#abLivePreview .builder-live-preview-content');if(!host)return;
  const pages=[...host.querySelectorAll('.assessment-live-page-v72')];if(!pages.length)return;
  const template=pages[0], colsSelector='.assessment-live-col-v72';
  const cards=pages.flatMap(p=>[...p.querySelectorAll(colsSelector)].flatMap(c=>[...c.querySelectorAll(':scope > .builder-preview-question')]));
  if(!cards.length)return;
  const capacity=230*96/25.4;
  const heights=cards.map(card=>{const r=card.getBoundingClientRect(),cs=getComputedStyle(card);return r.height+(parseFloat(cs.marginTop)||0)+(parseFloat(cs.marginBottom)||0);});
  const core=window.NayuniPaginationCore;if(!core||typeof core.paginateQuestions!=='function')return;
  const packs=core.paginateQuestions(cards,(_card,index)=>heights[index],capacity);
  const packedCards=packs.flatMap(pack=>[...pack.left,...pack.right].map(entry=>entry.item));
  if(packedCards.length!==cards.length||packedCards.some((card,index)=>card!==cards[index]))return;
  const fresh=packs.map((pack,pi)=>{const pageEl=template.cloneNode(true),columns=pageEl.querySelectorAll(colsSelector);if(columns.length<2)return null;columns.forEach(c=>c.innerHTML='');pack.left.forEach(entry=>columns[0].appendChild(entry.item));pack.right.forEach(entry=>columns[1].appendChild(entry.item));const num=pageEl.querySelector('.assessment-live-page-number-v72');if(num)num.textContent=`${pi+1} / ${packs.length}`;return pageEl;}).filter(Boolean);
  if(fresh.length!==packs.length)return;
  host.replaceChildren(...fresh);
 }
 function schedule(){if(scheduled)return;scheduled=true;requestAnimationFrame(()=>{scheduled=false;const host=document.querySelector('#abLivePreview .builder-live-preview-content');if(!host)return;const pending=[...host.querySelectorAll('img')].filter(i=>!i.complete);if(!pending.length){reflow();return;}if(waiting){rerun=true;return;}waiting=true;rerun=false;let settled=0,done=false;const finish=()=>{if(done)return;done=true;waiting=false;reflow();if(rerun)schedule();};const settle=()=>{if(++settled>=pending.length)finish();};pending.forEach(img=>{img.addEventListener('load',settle,{once:true});img.addEventListener('error',settle,{once:true});});setTimeout(finish,2500);});}
 window.renderAssessmentBuilder=function(){render.apply(this,arguments);schedule();};
})();