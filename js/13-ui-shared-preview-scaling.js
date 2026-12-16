
/* v1.14.52: shared preview scaling for both builders */
(function(){
  function fit(){
    const pairs=[
      ['#wrongNotebookBuilder #wnLivePreview .builder-live-preview-content','#wrongNotebookBuilder #wnLivePreview .notebook-print-sheet'],
      ['#abLivePreview .builder-live-preview-content','#abLivePreview .assessment-mini-sheet']
    ];
    pairs.forEach(([hostSel,sheetSel])=>{
      const host=document.querySelector(hostSel), sheet=document.querySelector(sheetSel);
      if(!host||!sheet)return;
      const pageWidth=192*96/25.4;
      sheet.style.zoom=String(Math.min(1,Math.max(.35,(host.clientWidth-24)/pageWidth)));
    });
  }
  function bind(){
    const hosts=['#wrongNotebookBuilder #wnLivePreview .builder-live-preview-content','#abLivePreview .builder-live-preview-content'];
    hosts.forEach(sel=>{
      const host=document.querySelector(sel);if(!host||host.__sharedPreviewFit)return;
      const mo=new MutationObserver(()=>requestAnimationFrame(fit));
      mo.observe(host,{childList:true,subtree:true});host.__sharedPreviewFit=mo;
      if(window.ResizeObserver){const ro=new ResizeObserver(()=>requestAnimationFrame(fit));ro.observe(host);host.__sharedPreviewFitResize=ro;}
    });
    fit();
  }
  if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',bind,{once:true});else bind();
  window.addEventListener('resize',()=>requestAnimationFrame(fit));
  document.addEventListener('input',e=>{if(e.target.closest('#wrongNotebookBuilder,#assessmentBuilder'))requestAnimationFrame(fit);});
})();