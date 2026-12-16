
(()=>{
 const prior=window.openBuilderPreview;if(typeof prior!=='function'||window.__answerMeasuredReflow1531)return;window.__answerMeasuredReflow1531=true;
 window.openBuilderPreview=function(title,subtitle,logo,info,questions,mode,answerMode=false){
  prior.apply(this,arguments);if(mode!=='assessment'||!answerMode)return;
  const root=document.getElementById('printRoot');if(!root)return;
  let cancelled=false, correctionPass=0, feedbackCapacity=null;
  const MAX_CORRECTION_PASSES=3;
  let statusPanel=null;
  const ensureStatusPanel=()=>{if(statusPanel&&statusPanel.isConnected)return statusPanel;statusPanel=document.createElement('div');statusPanel.className='nayuni-answer-overflow-status-panel-v1533';statusPanel.dataset.status='checking';statusPanel.textContent='정답지 페이지 배치 검사 중…';root.prepend(statusPanel);return statusPanel;};
  const showStatus=(status,message,details=[])=>{const panel=ensureStatusPanel();panel.dataset.status=status;panel.replaceChildren();const heading=document.createElement('div');heading.textContent=message;panel.appendChild(heading);details.forEach(detail=>{const btn=document.createElement('button');btn.type='button';btn.textContent=detail.label;btn.style.cssText='display:block;margin-top:5px;width:100%;text-align:left;cursor:pointer;border:1px solid #cbd5e1;border-radius:6px;padding:5px 7px;background:#fff;color:#1f2937;font:inherit';btn.addEventListener('click',()=>{const target=detail.cardIndex!=null?cards[detail.cardIndex-1]:null;if(target){target.scrollIntoView({behavior:'smooth',block:'center'});target.style.outline='3px solid #f59e0b';target.style.outlineOffset='3px';setTimeout(()=>{target.style.outline='';target.style.outlineOffset='';},2200);}else{const pg=root.querySelectorAll('.builder-preview-page.assessment-paper-layout')[detail.page-1];const col=pg?.querySelectorAll(colsSel)[detail.column-1];if(col){pg.scrollIntoView({behavior:'smooth',block:'center'});col.scrollIntoView({behavior:'smooth',block:'center'});const priorColOutline=col.style.outline,priorColOffset=col.style.outlineOffset;col.style.outline='3px solid #f59e0b';col.style.outlineOffset='3px';const marked=[...col.querySelectorAll(':scope > .builder-preview-question')];const prior=marked.map(card=>({card,outline:card.style.outline,offset:card.style.outlineOffset,background:card.style.backgroundColor}));marked.forEach(card=>{card.style.outline='2px solid #fbbf24';card.style.outlineOffset='1px';});setTimeout(()=>{col.style.outline=priorColOutline;col.style.outlineOffset=priorColOffset;prior.forEach(x=>{x.card.style.outline=x.outline;x.card.style.outlineOffset=x.offset;x.card.style.backgroundColor=x.background;});},2400);}}});panel.appendChild(btn);});};
  showStatus('correction-pending','정답지 페이지 배치 검사 중…');
  const reflow=()=>{if(cancelled||!root.classList.contains('builder-previewing'))return;
   const pages=[...root.querySelectorAll('.builder-preview-page.assessment-paper-layout')];if(!pages.length)return;
   const colsSel='.assessment-explicit-column-v81';const firstCols=pages[0].querySelectorAll(colsSel);if(firstCols.length<2)return;
   // Measure the usable content height, not the outer border-box height.
   // Padding and borders consume space that question cards cannot safely occupy.
   const firstCol=firstCols[0],colRect=firstCol.getBoundingClientRect(),colStyle=getComputedStyle(firstCol);
   const verticalInsets=['paddingTop','paddingBottom','borderTopWidth','borderBottomWidth'].reduce((sum,key)=>sum+(parseFloat(colStyle[key])||0),0);
   const rawCapacity=colRect.height-verticalInsets;if(!(rawCapacity>0))return;
   // Reserve a small safety buffer for fractional-pixel rounding and post-clone layout shifts.
   const capacity=Math.max(1,feedbackCapacity===null?rawCapacity-6:Math.min(rawCapacity-6,feedbackCapacity));
   const cards=pages.flatMap(pg=>[...pg.querySelectorAll(colsSel)].flatMap(col=>[...col.querySelectorAll(':scope > .builder-preview-question')]));if(!cards.length)return;
   const heights=cards.map(card=>{const r=card.getBoundingClientRect(),cs=getComputedStyle(card);return r.height+(parseFloat(cs.marginTop)||0)+(parseFloat(cs.marginBottom)||0);});
   const core=window.NayuniPaginationCore;if(!core||typeof core.paginateQuestions!=='function')return;
   const packs=core.paginateQuestions(cards,(card,i)=>heights[i],capacity);
   const ordered=packs.flatMap(pack=>[...pack.left,...pack.right].map(e=>e.item));if(ordered.length!==cards.length||ordered.some((c,i)=>c!==cards[i]))return;
   const template=pages[0];const rebuilt=packs.map((pack,pi)=>{const pg=template.cloneNode(true),cols=pg.querySelectorAll(colsSel);if(cols.length<2)return null;cols.forEach(c=>c.replaceChildren());pack.left.forEach(e=>cols[0].appendChild(e.item));pack.right.forEach(e=>cols[1].appendChild(e.item));const nums=[...pg.querySelectorAll('div')].filter(el=>el.children.length===0&&/^\d+ \/ \d+$/.test(el.textContent.trim()));if(nums.length)nums[nums.length-1].textContent=`${pi+1} / ${packs.length}`;return pg;}).filter(Boolean);
   if(rebuilt.length===packs.length){
    const parent=pages[0].parentNode,anchor=pages[0];rebuilt.forEach(pg=>parent.insertBefore(pg,anchor));pages.forEach(pg=>pg.remove());
    // Re-measure the rebuilt layout. Stop once the packing is stable or the bounded correction budget is exhausted.
    requestAnimationFrame(()=>requestAnimationFrame(()=>{
      const finalPages=[...root.querySelectorAll('.builder-preview-page.assessment-paper-layout')];
      const overflow=[];
      finalPages.forEach((pg,pageIndex)=>pg.querySelectorAll(colsSel).forEach((col,columnIndex)=>{
        const over=col.scrollHeight>col.clientHeight+2;
        const excess=over?col.scrollHeight-col.clientHeight-2:0;
        col.dataset.nayuniOverflow=over?'true':'false';
        if(excess>0)overflow.push({page:pageIndex+1,column:columnIndex+1,excess,scrollHeight:col.scrollHeight,clientHeight:col.clientHeight,cardCount:col.querySelectorAll(':scope > .builder-preview-question').length});
      }));
      root.dataset.nayuniAnswerOverflow=overflow.length?'detected':'none';
      root.dataset.nayuniAnswerOverflowDetails=overflow.map(x=>`${x.page}:${x.column}:${x.scrollHeight}/${x.clientHeight}`).join('|');
      root.dataset.nayuniAnswerReflowCapacityGuard='6px';
      root.dataset.nayuniAnswerCorrectionPasses=String(correctionPass);
      console.info('[Nayuni answer reflow overflow audit]',overflow.length?overflow:'none');
      // Oversized individual cards are reported but cannot be corrected by reducing
      // the packing capacity. Still correct overflowing columns that contain 2+ cards.
      const oversizedCards=cards.map((card,i)=>{
        const packed=packs.findIndex(pack=>pack.left.some(e=>e.item===card)||pack.right.some(e=>e.item===card));
        const pack=packed>=0?packs[packed]:null;
        const column=pack&&pack.left.some(e=>e.item===card)?1:2;
        const entry=pack?(column===1?pack.left:pack.right).find(e=>e.item===card):null;
        return {card,index:i+1,height:heights[i],page:packed+1,column,isolated:!!entry&&entry.oversized===true};
      }).filter(x=>x.height>capacity);
      root.dataset.nayuniAnswerOversizedCards=String(oversizedCards.length);
      // Keep actionable diagnostics for individually oversized questions, including their
      // actual packed page/column and whether the core isolated them into a solo column.
      const oversizedDetails=oversizedCards.map(x=>{
        const imgs=[...x.card.querySelectorAll('img')],tables=[...x.card.querySelectorAll('table')],textNodes=[...x.card.querySelectorAll('*')].filter(el=>el.children.length===0&&el.textContent.trim());
        const fontSizes=textNodes.map(el=>parseFloat(getComputedStyle(el).fontSize)||0).filter(v=>v>0);
        const maxFont=fontSizes.length?Math.max(...fontSizes):0;
        const imageHeight=imgs.reduce((sum,img)=>sum+(img.getBoundingClientRect().height||0),0);
        const hint=[];if(imgs.length)hint.push(`이미지 ${imgs.length}개·${Math.ceil(imageHeight)}px`);if(tables.length)hint.push(`표 ${tables.length}개`);if(maxFont>=16)hint.push(`큰 글자 ${Math.ceil(maxFont)}px`);if(!hint.length)hint.push('텍스트·문항 내부 구성 확인 필요');
        const recommendation=imgs.length?'이미지 크기 또는 여백을 줄여 공간 확보':tables.length?'표의 폭·행 높이 또는 셀 여백 조정':maxFont>=16?'글자 크기 또는 줄 간격 조정':'문항 내부 여백·줄바꿈·텍스트 길이 확인';return {index:x.index,page:x.page,column:x.column,height:Math.ceil(x.height),isolated:x.isolated,text:(x.card.textContent||'').replace(/\s+/g,' ').trim().slice(0,90),hint:hint.join(' / '),recommendation};
      });
      root.dataset.nayuniAnswerOverflowCauseHints=JSON.stringify(oversizedDetails.map(x=>({index:x.index,hint:x.hint,recommendation:x.recommendation})));
      root.dataset.nayuniAnswerOverflowRecommendations=JSON.stringify(oversizedDetails.map(x=>({index:x.index,recommendation:x.recommendation}))); 
      root.dataset.nayuniAnswerOversizedDetails=JSON.stringify(oversizedDetails);
      const actionableOverflow=overflow.filter(x=>x.cardCount>1);
      root.dataset.nayuniAnswerActionableOverflow=String(actionableOverflow.length);
      let correctionScheduled=false;
      if(actionableOverflow.length&&correctionPass<MAX_CORRECTION_PASSES){
        const largest=Math.max(...actionableOverflow.map(x=>x.excess));
        const nextCapacity=Math.max(1,capacity-largest-2);
        if(nextCapacity<capacity){
          feedbackCapacity=nextCapacity;
          correctionPass++;
          correctionScheduled=true;
          root.dataset.nayuniAnswerOverflowStatus='correction-pending';
          showStatus('correction-pending','정답지 페이지 넘침 보정 중');
          requestAnimationFrame(()=>requestAnimationFrame(reflow));
        }
      }
      if(!correctionScheduled){
        root.dataset.nayuniAnswerOverflowStatus=actionableOverflow.length?'unresolved':(overflow.length?'single-card-overflow':'none');
        root.dataset.nayuniAnswerOverflowCorrectionExhausted=String(actionableOverflow.length>0&&correctionPass>=MAX_CORRECTION_PASSES);
        if(actionableOverflow.length){
          const detail=actionableOverflow.map(x=>`${x.page}페이지 ${x.column}열 (약 ${Math.ceil(x.excess)}px 초과)`).join(' · ');
          showStatus('unresolved',`페이지 넘침 해결되지 않음 — ${detail}`,actionableOverflow.map(x=>({label:`${x.page}페이지 ${x.column}열 · 약 ${Math.ceil(x.excess)}px 초과 위치 찾기`,page:x.page,column:x.column})));
        }
        else if(overflow.length){
          const detail=oversizedDetails.map(x=>`${x.index}번 문항 (${x.page}페이지 ${x.column}열, ${x.height}px${x.isolated?' · 단독 배치':''})`).join(' · ');
          showStatus('single-card-overflow',detail?`큰 단일 문항 넘침 감지 — ${detail}`:'큰 단일 문항 넘침 감지',oversizedDetails.map(x=>({label:`${x.index}번 문항 · ${x.hint} · ${x.recommendation} · ${x.page}페이지 ${x.column}열 · 위치 찾기`,cardIndex:x.index,page:x.page,column:x.column})));
        }
        else showStatus('none','페이지 배치 정상');
      }
    }));
   }
  };
  const schedule=()=>{const imgs=[...root.querySelectorAll('.builder-preview-page img')];const pending=imgs.filter(img=>!img.complete);if(!pending.length){requestAnimationFrame(()=>requestAnimationFrame(reflow));return;}let remaining=pending.length;const done=()=>{if(--remaining<=0)requestAnimationFrame(()=>requestAnimationFrame(reflow));};pending.forEach(img=>{img.addEventListener('load',done,{once:true});img.addEventListener('error',done,{once:true});});setTimeout(()=>requestAnimationFrame(reflow),2500);};
  schedule();
 };
})();