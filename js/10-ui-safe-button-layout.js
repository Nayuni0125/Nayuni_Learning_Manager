(()=>{
  function placeButtons(){
    const preview=document.getElementById('abLivePreview');
    const content=preview?.querySelector('.builder-live-preview-content');
    const previewBtn=document.getElementById('abPreviewBtn');
    const saveBtn=document.getElementById('abSaveBtn');
    if(previewBtn){previewBtn.textContent='미리보기 출력';previewBtn.type='button';}
    if(content && previewBtn && saveBtn){
      let bar=document.getElementById('abPreviewActionBar');
      if(!bar){bar=document.createElement('div');bar.id='abPreviewActionBar';bar.className='row';bar.style.cssText='display:flex;flex-wrap:wrap;gap:8px;justify-content:flex-start;margin:12px 0;';content.insertAdjacentElement('afterend',bar);}
      bar.append(previewBtn,saveBtn);
    }
  }
  if(document.readyState==='loading') document.addEventListener('DOMContentLoaded',placeButtons,{once:true});
  else placeButtons();
})();