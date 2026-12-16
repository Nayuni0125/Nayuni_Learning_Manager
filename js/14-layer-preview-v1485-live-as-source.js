
(function(){
  const legacyOpen=window.openBuilderPreview;
  if(typeof legacyOpen!=='function') return;
  window.openBuilderPreview=function(title,subtitle,logo,info,questions,mode,answerMode=false){
    if(mode!=='assessment' || answerMode){ return legacyOpen(title,subtitle,logo,info,questions,mode,answerMode); }
    const root=document.getElementById('printRoot');
    const live=document.querySelector('#abLivePreview .builder-live-preview-content');
    const pages=live?Array.from(live.querySelectorAll('.assessment-live-page-v72')):[];
    if(!root || !pages.length){ return legacyOpen(title,subtitle,logo,info,questions,mode,answerMode); }
    root.classList.remove('printing','previewing','planner-printing');
    root.innerHTML='<div class="builder-preview-actions no-print"><span class="hint">실시간 미리보기와 동일한 페이지 · 배치 확인</span><button class="btn" id="builderToggleAnswer">정답지 보기</button><button class="btn primary" id="builderPrintNow">PDF로 저장 / 인쇄</button><button class="btn" id="builderPreviewClose">닫기</button></div>'+pages.map(p=>p.cloneNode(true).outerHTML).join('');
    root.classList.add('builder-previewing');
    const scale=Math.min(1,Math.max(.35,(window.innerWidth-50)/(192*96/25.4)));
    root.querySelectorAll('.assessment-live-page-v72').forEach(el=>el.style.zoom=String(scale));
    const toggle=root.querySelector('#builderToggleAnswer'),print=root.querySelector('#builderPrintNow'),close=root.querySelector('#builderPreviewClose');
    toggle.onclick=()=>legacyOpen(title,subtitle,logo,info,questions,mode,true);
    print.onclick=()=>{root.querySelectorAll('.assessment-live-page-v72').forEach(el=>el.style.zoom='1');window.print();};
    close.onclick=()=>{root.classList.remove('builder-previewing','previewing','printing','planner-printing');root.innerHTML='';};
  };
})();