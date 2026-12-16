
(function(){
 const original=window.openBuilderPreview;
 window.openBuilderPreview=function(title,subtitle,logo,info,questions,mode,answerMode=false){
   if(mode!=='assessment') return original(title,subtitle,logo,info,questions,mode,answerMode);
   const root=document.getElementById('printRoot');
   if(!root) throw new Error('출력 미리보기 영역(printRoot)을 찾을 수 없습니다.');
   if(!Array.isArray(questions)||!questions.length) throw new Error('미리 볼 문항이 없습니다.');
   const estimate=q=>{const probe=document.createElement('div');probe.className='builder-preview-page assessment-paper-layout';probe.style.cssText='position:absolute!important;left:-100000px!important;top:0!important;width:192mm!important;height:auto!important;min-height:0!important;max-height:none!important;padding:7mm 8mm!important;visibility:hidden!important;overflow:visible!important;';const col=document.createElement('div');col.style.cssText='display:flex!important;flex-direction:column!important;width:84mm!important;min-width:84mm!important;';col.innerHTML=buildQuestionHtml(q,1,answerMode);probe.appendChild(col);root.appendChild(probe);const item=col.firstElementChild;let px=item?item.getBoundingClientRect().height:0;const imgs=Array.from(col.querySelectorAll('img'));imgs.forEach(img=>{if(!img.complete||!img.naturalWidth)px+=18*96/25.4;});probe.remove();return Math.max(8,px*25.4/96+3);};
   // Pack questions in reading order: exhaust the usable vertical space in
   // the left column, then the right; start another page only when both are full.
   const columnCapacity=232;
   const pages=[];let cols=[[],[]],used=[0,0],col=0;
   questions.forEach((q,i)=>{const h=estimate(q);if(used[col]+h>columnCapacity&&col===0)col=1;if(used[col]+h>columnCapacity&&col===1){pages.push(cols);cols=[[],[]];used=[0,0];col=0;}cols[col].push({q,i});used[col]+=h;});
   if(cols[0].length||cols[1].length)pages.push(cols);
   root.classList.remove('printing','previewing','planner-printing');
   root.innerHTML=`<div class="builder-preview-actions no-print"><span class="hint">A4 미리보기 · 출력 전 문항 순서와 배치를 확인하세요.</span><button class="btn" id="builderToggleAnswer">${answerMode?'문제지 보기':'정답지 보기'}</button><button class="btn primary" id="builderPrintNow">${answerMode?'정답지 인쇄':'문제지 인쇄'}</button><button class="btn" id="builderPreviewClose">닫기</button></div>${pages.map((cols,pi)=>{const render=items=>items.map(({q})=>buildQuestionHtml(q,questions.indexOf(q)+1,answerMode)).join('');return `<div class="builder-preview-page assessment-paper-layout"><div class="assessment-paper-head"><div class="assessment-paper-brand">${logo?`<img class="builder-preview-logo" src="${logo}" alt="로고">`:''}<span>${esc(subtitle||'')}</span></div><div class="assessment-paper-title">${esc(title)}</div></div><div class="assessment-paper-info">${info||''}</div><div class="nayu-two-column-grid"><div class="nayu-question-column">${render(cols[0])}</div><div class="nayu-question-column">${render(cols[1])}</div></div><div style="text-align:right;font-size:8pt">${pi+1} / ${pages.length}</div></div>`;}).join('')}`;
   root.classList.add('builder-previewing');
   const px=192*96/25.4;root.querySelectorAll('.builder-preview-page').forEach(el=>el.style.zoom=String(Math.min(1,Math.max(.35,(window.innerWidth-50)/px))));
   document.getElementById('builderToggleAnswer').onclick=()=>window.openBuilderPreview(title,subtitle,logo,info,questions,mode,!answerMode);
   document.getElementById('builderPrintNow').onclick=()=>{root.querySelectorAll('.builder-preview-page').forEach(el=>el.style.zoom='1');window.print();};
   document.getElementById('builderPreviewClose').onclick=()=>{root.classList.remove('builder-previewing','previewing','printing','planner-printing');root.innerHTML='';};
 };
})();