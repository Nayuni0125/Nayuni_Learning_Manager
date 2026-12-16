
/* v1.14.47: 같은 A4 축척 적용. 기존 버튼/저장/출력 핸들러는 변경하지 않음. */
(function(){
  function fitWrongNotebookPreview(){
    const host=document.querySelector('#wrongNotebookBuilder #wnLivePreview .builder-live-preview-content');
    if(!host)return;
    const sheet=host.querySelector('.notebook-print-sheet');
    if(!sheet)return;
    const pageWidth=192*96/25.4;
    sheet.style.zoom=String(Math.min(1,Math.max(.35,(host.clientWidth-24)/pageWidth)));
  }
  function bind(){
    const host=document.querySelector('#wrongNotebookBuilder #wnLivePreview .builder-live-preview-content');
    if(!host)return;
    if(!host.__wnPreviewSizeObserver){
      const mo=new MutationObserver(()=>requestAnimationFrame(fitWrongNotebookPreview));
      mo.observe(host,{childList:true,subtree:true}); host.__wnPreviewSizeObserver=mo;
      if(window.ResizeObserver){const ro=new ResizeObserver(()=>fitWrongNotebookPreview());ro.observe(host);host.__wnPreviewResizeObserver=ro;}
    }
    fitWrongNotebookPreview();
  }
  if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',bind,{once:true});else bind();
  document.addEventListener('click',e=>{if(e.target.closest('#wrongNotebookBuilder'))requestAnimationFrame(fitWrongNotebookPreview);});
})();