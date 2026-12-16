
(function(){
  const tabs=document.getElementById('studentManagementModeTabs');
  if(!tabs)return;
  const plannerButton=document.getElementById('plannerModeButton');
  const evaluationButton=document.getElementById('evaluationModeButton');
  const plannerPanel=document.getElementById('plannerModePanel');
  const evaluationPanel=document.getElementById('evaluationModePanel');
  function activate(mode){
    const isPlanner=mode==='planner';
    plannerButton.classList.toggle('active',isPlanner);
    evaluationButton.classList.toggle('active',!isPlanner);
    plannerButton.setAttribute('aria-selected',String(isPlanner));
    evaluationButton.setAttribute('aria-selected',String(!isPlanner));
    plannerPanel.hidden=!isPlanner;
    evaluationPanel.hidden=isPlanner;
    if(!isPlanner&&typeof window.renderStudentOverview==='function'){
      const student=document.getElementById('plannerStudent');
      window.renderStudentOverview(student?.value||'');
    }
  }
  plannerButton.addEventListener('click',()=>activate('planner'));
  evaluationButton.addEventListener('click',()=>activate('evaluation'));
})();