/* v1.14.8: 학습지 종류 버튼은 유지하고 내부 제작 화면만 전환 */
(function(){
  const host=document.getElementById('wrongNotebookBuilder');
  const wrongContent=document.getElementById('wrongModeContent');
  const assessmentContent=document.getElementById('assessmentBuilder');
  const wrongBtn=document.getElementById('sheetWrongMode');
  const assessmentBtn=document.getElementById('sheetAssessmentMode');
  if(!host||!wrongContent||!assessmentContent||!wrongBtn||!assessmentBtn)return;
  let currentMode='wrong';
  function setMode(mode){
    currentMode=mode==='assessment'?'assessment':'wrong';
    const isWrong=currentMode==='wrong';
    // Only switch the inner content. The global tab() function alone controls
    // whether this parent panel is visible, so it cannot leak onto the Home screen.
    wrongContent.style.display=isWrong?'':'none';
    assessmentContent.style.display=isWrong?'none':'';
    wrongBtn.classList.toggle('active',isWrong);
    assessmentBtn.classList.toggle('active',!isWrong);
    wrongBtn.classList.toggle('primary',isWrong);
    assessmentBtn.classList.toggle('primary',!isWrong);
    wrongBtn.setAttribute('aria-selected',String(isWrong));
    assessmentBtn.setAttribute('aria-selected',String(!isWrong));
    if(isWrong){
      if(typeof window.renderWrongNotebookBuilder==='function')window.renderWrongNotebookBuilder();
    }else{
      if(typeof window.renderAssessmentBuilder==='function')window.renderAssessmentBuilder();
    }
  }
  wrongBtn.addEventListener('click',()=>setMode('wrong'));
  assessmentBtn.addEventListener('click',()=>setMode('assessment'));
  const originalTab=window.tab;
  if(typeof originalTab==='function'){
    window.tab=function(name){
      if(name==='assessmentBuilder'){
        originalTab('wrongNotebookBuilder');
        setMode('assessment');
        return;
      }
      originalTab(name);
      if(name==='wrongNotebookBuilder')setMode(currentMode);
    };
  }
  document.querySelectorAll('button[data-tab="assessmentBuilder"]').forEach(el=>el.remove());
  setMode('wrong');
})();