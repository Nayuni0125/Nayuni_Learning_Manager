
(()=>{
 const prior=window.openBuilderPreview;if(typeof prior!=='function')return;
 window.openBuilderPreview=function(title,subtitle,logo,info,questions,mode,answerMode=false){
  prior(title,subtitle,logo,info,questions,mode,answerMode);
  if(mode!=='assessment'||answerMode)return;
  const root=document.getElementById('printRoot');if(!root)return;
  const runCheck=()=>{
   const pages=[...root.querySelectorAll('.assessment-live-page-v72')];if(!pages.length)return;
   const findings=[];let pendingImages=0;
   pages.forEach((page,pi)=>{
    const cols=[...page.querySelectorAll('.assessment-live-col-v72')];
    cols.forEach((col,ci)=>{
     const colRect=col.getBoundingClientRect();let total=0;
     [...col.querySelectorAll('.builder-preview-question')].forEach(q=>{
      const r=q.getBoundingClientRect(),cs=getComputedStyle(q);total+=r.height+(parseFloat(cs.marginBottom)||0);
      q.querySelectorAll('img').forEach(img=>{if(!img.complete)pendingImages++;});
     });
     const available=colRect.height;
     if(available>0&&total>available+2)findings.push({page:pi+1,column:ci+1,total,available,overflow:total-available});
    });
   });
   let note=root.querySelector('.pagination-overflow-diagnostic-v1530');
   if(!note){note=document.createElement('div');note.className='pagination-overflow-diagnostic-v1530 no-print';note.style.cssText='padding:8px 12px;margin:8px 0;border-radius:6px;font-size:13px;';const actions=root.querySelector('.builder-preview-actions');if(actions)actions.insertAdjacentElement('afterend',note);else root.prepend(note);}
   if(findings.length){note.style.background='#fff1f0';note.style.color='#9b1c1c';note.textContent='페이지 공간 검사: '+findings.length+'개 열에서 공간 초과. '+findings.map(x=>x.page+'페이지 '+(x.column===1?'왼쪽':'오른쪽')+'(약 '+Math.ceil(x.overflow)+'px 초과)').join(' · ')+(pendingImages?' · 이미지 '+pendingImages+'개 로딩 대기':'');}
   else{note.style.background='#eef8ee';note.style.color='#246b36';note.textContent='페이지 공간 검사: 측정된 문항 높이가 열의 공간 안에 들어갑니다.'+(pendingImages?' · 이미지 '+pendingImages+'개 로딩 대기':' · 이미지 로딩 상태 확인 완료')+' (실제 인쇄 결과 보증은 아님)';}
  };
  runCheck();
  const imgs=[...root.querySelectorAll('.assessment-live-page-v72 img')].filter(img=>!img.complete);
  if(imgs.length){let remaining=imgs.length;const rerun=()=>{if(--remaining<=0)runCheck();};imgs.forEach(img=>{img.addEventListener('load',rerun,{once:true});img.addEventListener('error',rerun,{once:true});});setTimeout(()=>runCheck(),2500);}
 };
})();