(function(){
  function fitAssessmentMini(){
    const host=document.querySelector('#abLivePreview .builder-live-preview-content');
    const sheet=host?.querySelector('.assessment-mini-sheet');if(!host||!sheet)return;
    const pageWidth=192*96/25.4;
    sheet.style.zoom=String(Math.min(1,Math.max(.35,(host.clientWidth-24)/pageWidth)));
  }
  function bind(){
    const host=document.querySelector('#abLivePreview .builder-live-preview-content');if(!host)return;
    if(!host.__assessmentMiniObserver){
      const mo=new MutationObserver(()=>requestAnimationFrame(fitAssessmentMini));mo.observe(host,{childList:true,subtree:true});host.__assessmentMiniObserver=mo;
      if(window.ResizeObserver){const ro=new ResizeObserver(()=>fitAssessmentMini());ro.observe(host);host.__assessmentMiniResizeObserver=ro;}
    }
    fitAssessmentMini();
  }
  if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',bind,{once:true});else bind();
})();