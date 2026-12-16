
(function(){
 const previous=window.openBuilderPreview;
 if(typeof previous!=='function')return;
 window.openBuilderPreview=function(title,subtitle,logo,info,questions,mode,answerMode=false){
  if(mode!=='assessment'||answerMode)return previous(title,subtitle,logo,info,questions,mode,answerMode);
  const root=document.getElementById('printRoot');
  const liveHost=document.querySelector('#abLivePreview .builder-live-preview-content');
  const pages=liveHost?Array.from(liveHost.querySelectorAll('.assessment-live-page-v72')):[];
  if(!root||!pages.length)return previous(title,subtitle,logo,info,questions,mode,answerMode);
  root.classList.remove('printing','previewing','planner-printing');
  const cloned=pages.map(p=>{const c=p.cloneNode(true);c.style.zoom='1';c.style.transform='none';return c.outerHTML;}).join('');
  root.innerHTML='<div class="builder-preview-actions no-print"><span class="hint">실시간 미리보기 페이지 동일 구조</span><button class="btn" id="builderToggleAnswer">정답지 보기</button><button class="btn primary" id="builderPrintNow">문제지 인쇄</button><button class="btn" id="builderPreviewClose">닫기</button></div><div class="assessment-preview-style-context" id="abLivePreview"><div class="builder-live-preview-content assessment-preview-cloned-content">'+cloned+'</div></div>';
  root.classList.add('builder-previewing');
  const content=root.querySelector('.assessment-preview-cloned-content');
  const scale=Math.min(1,Math.max(.35,(root.clientWidth-30)/(192*96/25.4)));
  content.querySelectorAll('.assessment-live-page-v72').forEach(el=>el.style.zoom=String(scale));
  const toggle=root.querySelector('#builderToggleAnswer'),print=root.querySelector('#builderPrintNow'),close=root.querySelector('#builderPreviewClose');
  if(toggle)toggle.onclick=()=>window.openBuilderPreview(title,subtitle,logo,info,questions,mode,true);
  if(print)print.onclick=()=>{content.querySelectorAll('.assessment-live-page-v72').forEach(el=>el.style.zoom='1');window.print();};
  if(close)close.onclick=()=>{root.classList.remove('builder-previewing','previewing','printing','planner-printing');root.innerHTML='';};
 };
})();