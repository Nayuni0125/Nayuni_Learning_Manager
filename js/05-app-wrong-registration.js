
// v1.9.1 targeted workflow repair: registration order, student-specific wrong selection, home brand settings.
(function(){
  const $ = id => document.getElementById(id);
  const escHtml = value => String(value ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  db.settings = db.settings && typeof db.settings === 'object' ? db.settings : {};
  let academyLogo = db.settings.academyLogo || '';
  const academyNameInput = $('academyName');
  const logoPreview = $('academyLogoPreview');
  if (academyNameInput) academyNameInput.value = db.settings.academyName || '';
  function renderBrandPreview(){
    if(!logoPreview) return;
    logoPreview.innerHTML = `${academyLogo ? `<img src="${academyLogo}" alt="등록된 로고" style="max-width:180px;max-height:72px;object-fit:contain">` : '<span class="hint">등록된 로고가 없습니다.</span>'}`;
  }
  renderBrandPreview();
  $('academyLogoFile')?.addEventListener('change', async e=>{
    const file=e.target.files?.[0]; if(!file)return;
    const reader=new FileReader();
    reader.onload=()=>{academyLogo=String(reader.result||'');renderBrandPreview();};
    reader.readAsDataURL(file);
  });
  $('saveAcademyBrand')?.addEventListener('click',()=>{
    db.settings.academyName=academyNameInput?.value.trim()||'';
    db.settings.academyLogo=academyLogo;
    if(save()) {
      $('academyBrandMessage').textContent='저장했습니다. 오답노트와 평가지에 반영됩니다.';
      renderWrongLivePreview();
      renderAssessmentLivePreview();
    }
  });

  // Registration modes use one hidden source selector to retain compatibility with existing records.
  const sourceSelect=$('bankSourceType');
  const modeButtons=[...document.querySelectorAll('#bankModeTabs [data-bank-mode]')];
  function syncRegistrationMode(){
    const mode=sourceSelect?.value||'workbook';
    $('problemBank').querySelector('.register-layout')?.classList.toggle('is-custom',mode==='custom');
    modeButtons.forEach(b=>b.classList.toggle('active',b.dataset.bankMode===mode));
    $('workbookPdfWorkspace').style.display=mode==='workbook'?'block':'none';
    $('workbookRegistrationFields').style.display=mode==='workbook'?'block':'none';
    $('customRegistrationFields').style.display=mode==='custom'?'block':'none';
    $('customQuestionPreviewCard').style.display=mode==='custom'?'block':'none';
    $('bankSubjectCustom').innerHTML=$('bankSubject').innerHTML;
    if($('bankSubjectCustom').value==='') $('bankSubjectCustom').value=$('bankSubject').value;
  }
  modeButtons.forEach(b=>b.addEventListener('click',()=>{
    sourceSelect.value=b.dataset.bankMode;
    sourceSelect.dispatchEvent(new Event('change',{bubbles:true}));
    syncRegistrationMode();
  }));
  sourceSelect?.addEventListener('change',syncRegistrationMode);
  $('bankSubject')?.addEventListener('change',()=>{if($('bankSubjectCustom'))$('bankSubjectCustom').value=$('bankSubject').value;});
  $('bankSubjectCustom')?.addEventListener('change',()=>{if($('bankSubject'))$('bankSubject').value=$('bankSubjectCustom').value;});
  // Existing refresh() may repopulate the subject list; mirror it into the custom-mode selector.
  const oldRefresh=window.refresh;
  if(typeof oldRefresh==='function'){
    window.refresh=function(){oldRefresh();if($('bankSubjectCustom'))$('bankSubjectCustom').innerHTML=$('bankSubject').innerHTML;};
  }
  syncRegistrationMode();

  function selectedChoiceValues(){
    return [...($('bankChoicesFields')?.querySelectorAll('input[type="text"]')||[])].map(x=>x.value.trim());
  }
  function currentCustomImages(){
    const imgs=(typeof bankExtraImages!=='undefined'&&Array.isArray(bankExtraImages))?bankExtraImages:[];
    return [...(typeof uploadedImage!=='undefined'&&uploadedImage?[uploadedImage]:[]),...imgs];
  }
  function renderCustomQuestionPreview(){
    const host=$('customQuestionPreview'); if(!host)return;
    const text=$('bankQuestionText')?.value||'';
    const images=currentCustomImages();
    const type=$('bankQuestionType')?.value||'choice';
    const choices=selectedChoiceValues();
    const answer=type==='choice'?((()=>{const checked=$('bankChoicesFields')?.querySelector('.bank-correct-check:checked');return checked?.closest('.bank-choice-row')?.querySelector('input[type="text"]')?.value||''})()):($('bankAnswerCustom')?.value||'');
    host.innerHTML=`<div class="custom-preview-paper">
      <div class="custom-preview-question">${text?`<div class="qtext">${escHtml(text)}</div>`:'<span class="hint">문제 내용을 입력해 주세요.</span>'}</div>
      ${images.map(x=>`<img src="${x}" alt="문제 이미지 미리보기">`).join('')}
      ${type==='choice'?`<div class="qchoices ${choices.length===4?'qchoices-four':choices.length===5?'qchoices-five':`qchoices-${choices.length}`} ${choices.some(v=>(v||'').trim().length>(choices.length===5?8:12))?'qchoices-long':''}">${choices.map((v,i)=>`<div class="qchoice-item"><span class="qchoice-number">${["①","②","③","④","⑤"][i]||""}</span><span class="qchoice-text">${escHtml(v||'보기 내용')}</span></div>`).join('')}</div>`:type==='short'?`<div class="problem-answer-space"><div class="problem-answer-row"><span class="problem-answer-label">답 :</span><span class="problem-answer-blank"></span></div></div>`:`<div class="problem-answer-space problem-essay-space"><div class="problem-answer-row"><span class="problem-answer-label">풀이 :</span><span class="problem-answer-blank"></span></div><div class="problem-answer-blank problem-answer-full"></div><div class="problem-answer-blank problem-answer-full"></div><div class="problem-answer-blank problem-answer-full"></div><div class="problem-answer-row problem-final-answer"><span class="problem-answer-label">답 :</span><span class="problem-answer-blank"></span></div></div>`}
      ${$('bankExplanationCustom')?.value?`<div class="custom-preview-explanation"><b>풀이·해설</b><br>${escHtml($('bankExplanationCustom').value)}</div>`:''}
    </div>`;
  }
  ['bankQuestionText','bankQuestionType','bankChoiceCount','bankExplanationCustom','bankAnswerCustom'].forEach(id=>$(id)?.addEventListener('input',renderCustomQuestionPreview));
  $('bankChoicesFields')?.addEventListener('input',renderCustomQuestionPreview);
  $('problemFile')?.addEventListener('change',()=>setTimeout(renderCustomQuestionPreview,200));
  $('bankChoiceCount')?.addEventListener('change',()=>setTimeout(renderCustomQuestionPreview,0));
  $('bankQuestionType')?.addEventListener('change',()=>{
    const isChoice=$('bankQuestionType').value==='choice';
    $('bankChoiceCountWrap').style.display=isChoice?'block':'none';
    $('bankChoicesWrap').style.display=isChoice?'block':'none';
    $('bankAnswerTextWrap').style.display=isChoice?'none':'block';
    renderCustomQuestionPreview();
  });
  $('bankQuestionType')?.dispatchEvent(new Event('change'));
  /* Direct-authoring answer is intentionally independent from workbook-extraction answer. */

  // Workbook save: the visible order is subject > workbook > unit > page > problem no. > answer > explanation.
  // Custom save: subject > unit > prompt > image > type/options or written answer > explanation > preview > save.
  async function saveQuestionRecord(mode){
    const isCustom=mode==='custom';
    const subject=(isCustom?$('bankSubjectCustom').value:$('bankSubject').value).trim();
    const book=isCustom?null:(typeof selectedBankBook==='function'?selectedBankBook():null);
    const unit=(isCustom?$('bankUnitCustom').value:$('bankUnit').value).trim();
    const page=isCustom?'':$('bankPage').value.trim();
    const number=isCustom?'':$('bankNumber').value.trim();
    if(!subject)return alert('과목을 선택해 주세요.');
    if(!unit)return alert('단원을 입력해 주세요.');
    if(!isCustom&&!book)return alert('문제집을 선택해 주세요.');
    if(!isCustom&&(!page||!number))return alert('페이지와 문제 번호를 입력해 주세요.');
    const text=isCustom?$('bankQuestionText').value.trim():'';
    const choices=isCustom?selectedChoiceValues():[];
    const type=isCustom?$('bankQuestionType').value:'image';
    const imageList=currentCustomImages();
    if(isCustom&&!text&&!imageList.length)return alert('문제 내용이나 이미지를 하나 이상 등록해 주세요.');
    if(isCustom&&type==='choice'){
      const count=Number($('bankChoiceCount').value)||5;
      const checked=$('bankChoicesFields')?.querySelectorAll('.bank-correct-check:checked').length||0;
      if(choices.length!==count||choices.some(x=>!x))return alert('보기 개수만큼 모든 보기 내용을 입력해 주세요.');
      if(checked!==1)return alert('정답 보기를 하나 선택해 주세요.');
    }
    const answer=isCustom?(type==='choice'?((()=>{const checked=$('bankChoicesFields')?.querySelector('.bank-correct-check:checked');return checked?.closest('.bank-choice-row')?.querySelector('input[type="text"]')?.value?.trim()||''})()):$('bankAnswerCustom').value.trim()):$('bankAnswer').value.trim();
    const explanation=(isCustom?$('bankExplanationCustom').value:$('bankExplanation').value).trim();
    const record={
      id:uidSafe(),sourceType:isCustom?'custom':'workbook',sourceLabel:isCustom?'직접 제작':'문제집 추출',
      subject,bookId:book?.id||'',
      bookName:book?.name||'',grade:book?.grade||'',unit,page,number,sourceNumber:number,questionText:text,questionType:type,
      choiceCount:isCustom&&type==='choice'?choices.length:0,choices,answer,explanation,
      images:isCustom?imageList:((typeof uploadedImage!=='undefined'&&uploadedImage)?[uploadedImage]:[]),
      image:isCustom?(imageList[0]||''):((typeof uploadedImage!=='undefined'&&uploadedImage)?uploadedImage:''),created:Date.now()
    };
    if(!isCustom){
      const duplicate=db.problems.find(p=>p.sourceType==='workbook'&&p.subject===subject&&p.bookName===book.name&&String(p.grade||'')===String(book.grade||'')&&String(p.page)===String(page)&&String(p.sourceNumber||p.number)===String(number));
      if(duplicate&&!confirm('같은 문제집·페이지·문제 번호가 이미 등록되어 있습니다. 기존 문제를 업데이트할까요?'))return;
      if(duplicate)Object.assign(duplicate,record,{id:duplicate.id,created:duplicate.created||record.created});
      else db.problems.push(record);
    }else db.problems.push(record);
    if(book&&typeof addUnitToBook==='function')addUnitToBook(db.books.find(b=>b.id===book.id),unit);
    if(!save())return;
    $('saveMessage').textContent=isCustom?'':'문제를 등록했습니다.';
    $('customSaveMessage').textContent=isCustom?'문제를 문제은행에 등록했습니다.':'';
    $('bankPage').value='';$('bankNumber').value='';$('bankAnswer').value='';$('bankExplanation').value='';
    $('bankUnit').value='';$('bankUnitCustom').value='';$('bankQuestionText').value='';
    $('bankAnswerCustom').value='';$('bankExplanationCustom').value='';
    $('problemFile').value='';$('imageHolder').innerHTML='';
    if(typeof bankExtraImages!=='undefined')bankExtraImages=[];
    if(typeof uploadedImage!=='undefined')uploadedImage=null;
    $('customQuestionPreview').innerHTML='<p class="hint">문제 내용을 입력하면 실제 출제 형태가 여기에 표시됩니다.</p>';
    if(typeof clearCrop==='function')clearCrop();
    if(typeof refresh==='function')refresh();
    if(typeof renderUnifiedBank==='function')renderUnifiedBank();
  }
  if($('saveProblem'))$('saveProblem').onclick=e=>{e.preventDefault();saveQuestionRecord('workbook')};
  $('saveCustomProblem')?.addEventListener('click',e=>{e.preventDefault();saveQuestionRecord('custom')});

  // Student-specific wrong selection. Only records in db.wrongs for the chosen student are shown.
  let selectedWrongKeys=[];
  let selectedWrongRows=[];
  let visibleWrongRows=[];
  function sourceClass(w,p){
    if(w.assessmentId||w.origin==='assessment'||w.sourceType==='assessment'||String(w.sourceLabel||'').includes('평가지')||String(w.assessmentTitle||''))return 'assessment';
    return (p?.sourceType||w.sourceType||'workbook')==='custom'?'custom':'workbook';
  }
  function studentWrongRows(){
    const sid=$('wnStudent').value;
    if(!sid)return [];
    const rows=(db.wrongs||[]).map((w,i)=>{
      if(w.studentId!==sid)return null;
      const p=db.problems.find(x=>x.id===w.problemId)||db.problems.find(x=>
        x.subject===w.subject&&x.bookName===w.bookName&&String(x.page||'')===String(w.page||'')&&String(x.sourceNumber||x.number||'')===String(w.number||''));
      const q={...(p||{}),...w,problemId:w.problemId||p?.id||'',subject:w.subject||p?.subject||'',
        bookName:w.bookName||db.books.find(b=>b.id===w.bookId)?.name||p?.bookName||'',
        unit:w.unit||p?.unit||'',page:w.page||p?.page||'',sourceNumber:w.number||w.sourceNumber||p?.sourceNumber||p?.number||'',
        questionText:p?.questionText||w.questionText||'',choices:p?.choices||w.choices||[],
        images:p?.images?.length?p.images:(p?.image?[p.image]:(w.images?.length?w.images:(w.image?[w.image]:[]))),
        image:p?.image||w.image||'',answer:p?.answer||w.answer||'',explanation:p?.explanation||w.explanation||''};
      if(!q.problemId&&!q.questionText&&!q.image&&!q.images.length)return null;
      return {key:String(w.id||`${sid}_${w.problemId||q.problemId||i}_${i}`),wrong:w,problem:q,source:sourceClass(w,p)};
    }).filter(Boolean);
    // Include questions marked incorrect in saved assessments as a distinct "assessment" source.
    (db.assessments||[]).forEach(a=>{
      const result=(a.results||[]).find(r=>r.studentId===sid);
      if(!result)return;
      (a.questions||[]).forEach((aq,i)=>{
        if(result.marks?.[i])return;
        const p=db.problems.find(x=>x.id===aq.problemId)||{};
        const q={...p,...aq,problemId:aq.problemId||p.id||'',subject:aq.subject||p.subject||a.subject||'',
          bookName:aq.bookName||p.bookName||`평가지: ${a.title||''}`,unit:aq.unit||p.unit||a.unit||'',
          page:aq.page||p.page||'',sourceNumber:aq.sourceNumber||aq.number||p.sourceNumber||p.number||'',
          questionText:aq.questionText||p.questionText||'',choices:aq.choices||p.choices||[],
          images:aq.images?.length?aq.images:(aq.image?[aq.image]:(p.images?.length?p.images:(p.image?[p.image]:[]))),
          image:aq.image||p.image||'',answer:aq.answer||p.answer||'',explanation:aq.explanation||p.explanation||''};
        if(!q.questionText&&!q.image&&!q.images.length)return;
        rows.push({key:`assessment_${a.id}_${sid}_${i}`,wrong:{studentId:sid,assessmentId:a.id,assessmentTitle:a.title},problem:q,source:'assessment'});
      });
    });
    return rows;
  }
  function populateWrongFilters(){
    const rows=studentWrongRows();
    const oldSub=$('wnSubject').value, oldUnit=$('wnUnit').value;
    // Show subjects and units from the shared bank too, so a student with no prior wrongs can still receive their first assignment.
    const allProblems=[...(db.problems||[]),...rows.map(r=>r.problem)];
    const subjects=[...new Set(allProblems.map(p=>String(p.subject||'').trim()).filter(Boolean))].sort((a,b)=>a.localeCompare(b,'ko',{numeric:true}));
    $('wnSubject').innerHTML='<option value="">과목 선택</option>'+subjects.map(x=>`<option value="${escHtml(x)}">${escHtml(x)}</option>`).join('');
    if(subjects.includes(oldSub))$('wnSubject').value=oldSub;
    const units=[...new Set(allProblems.filter(p=>!$('wnSubject').value||p.subject===$('wnSubject').value).map(p=>String(p.unit||'').trim()).filter(Boolean))].sort((a,b)=>a.localeCompare(b,'ko',{numeric:true}));
    $('wnUnit').innerHTML='<option value="">단원 선택</option>'+units.map(x=>`<option value="${escHtml(x)}">${escHtml(x)}</option>`).join('');
    if(units.includes(oldUnit))$('wnUnit').value=oldUnit;
  }
  function qSourceLabel(r){
    return r.source==='assessment'?'평가지에서 추출':r.source==='custom'?'직접 만든 문제':'문제집에서 추출';
  }
  function questionCard(q,n,showSource){
    // 구버전 저장 데이터에는 images/choices가 배열이 아닌 문자열로 남아 있을 수 있어 출력 전에 정규화합니다.
    q=q&&typeof q==='object'?q:{};
    const rawImages=Array.isArray(q.images)?q.images:(typeof q.images==='string'&&q.images?[q.images]:[]);
    const images=rawImages.length?rawImages:(q.image?[q.image]:[]);
    const rawChoices=Array.isArray(q.choices)?q.choices:(typeof q.choices==='string'?q.choices.split(/\r?\n/).map(x=>x.trim()).filter(Boolean):[]);
    const sourceNumber=q.sourceNumber||q.number||'';
    const meta=[q.subject||'',q.bookName||'',q.unit||'',q.page!==undefined&&q.page!==null&&String(q.page).trim()?`${q.page}쪽`:'',sourceNumber?`${sourceNumber}번`:'' ].filter(Boolean).join(' · ');
    const imageHtml=images.filter(x=>typeof x==='string'&&x).map(x=>`<img src="${x}" alt="문제 이미지">`).join('');
    const choicesHtml=rawChoices.length?`<div class="qchoices">${rawChoices.map((v,i)=>`${i+1}. ${escHtml(v)}`).join('<br>')}</div>`:'';
    return `<div class="builder-preview-question">${showSource&&meta?`<div class="builder-preview-meta">${escHtml(meta)}</div>`:''}<div class="builder-question-row"><h3>${n}.</h3><div class="builder-question-content">${q.questionText?`<div class="qtext">${escHtml(q.questionText)}</div>`:''}${imageHtml}${choicesHtml}</div></div>${builderAnswerSpace(q.questionType,q.sourceType)}</div>`;
  }
  // 오답노트 실시간/저장본 출력이 동일한 페이지 배치 계산을 사용합니다.
  function paginateWrongNotebook(qs){
    if(typeof document==='undefined'){
      const estimate=q=>36+Math.ceil(String(q?.questionText||'').length/30)*22+
        (Array.isArray(q?.choices)?q.choices.length:0)*18+
        (Array.isArray(q?.images)?q.images.length:(q?.image?1:0))*150;
      const cap=230*96/25.4,gap=20*96/25.4,pages=[];
      let left=[],right=[],lh=0,rh=0;
      const push=()=>{if(left.length||right.length)pages.push({left,right});left=[];right=[];lh=0;rh=0;};
      (qs||[]).forEach(q=>{const h=estimate(q);if(!left.length||lh+h+(left.length?gap:0)<=cap){left.push(q);lh+=h+(left.length>1?gap:0);return;}if(!right.length||rh+h+(right.length?gap:0)<=cap){right.push(q);rh+=h+(right.length>1?gap:0);return;}push();left.push(q);lh=h;});
      push();return pages;
    }
    // Measure each question inside the same column structure used by the
    // visible preview. This makes scoped typography, image sizing and spacing
    // rules identical to the real two-column layout.
    const pxPerMm=96/25.4;
    const gapPx=20*pxPerMm;
    const cap=230*pxPerMm;
    const host=document.getElementById('wnLivePreview')||document.body;
    const liveColumn=host.querySelector('.wn-live-explicit-column-84');
    const measuredWidth=liveColumn?.getBoundingClientRect?.().width;
    const columnWidth=Number.isFinite(measuredWidth)&&measuredWidth>0?measuredWidth:86*pxPerMm;
    const probe=document.createElement('div');
    probe.className='wn-live-explicit-column-84';
    probe.setAttribute('aria-hidden','true');
    probe.style.cssText=`position:fixed!important;left:-30000px!important;top:0!important;width:${columnWidth}px!important;height:auto!important;max-height:none!important;min-height:0!important;display:flex!important;flex-direction:column!important;overflow:visible!important;visibility:hidden!important;pointer-events:none!important;contain:layout style!important;`;
    host.appendChild(probe);
    const measured=[];
    try{
      (qs||[]).forEach((q,index)=>{
        // questionCard() already returns the outer .builder-preview-question.
        // Use that exact node; wrapping it in another card would double its
        // padding, border and vertical dimensions, causing early column breaks.
        const template=document.createElement('div');
        template.innerHTML=questionCard(q,index+1,true);
        const card=template.firstElementChild;
        if(!card){measured.push({height:80*pxPerMm,gap:gapPx});return;}
        card.style.setProperty('display','block','important');
        card.style.setProperty('position','relative','important');
        card.style.setProperty('flex','0 0 auto','important');
        card.style.setProperty('width','100%','important');
        card.style.setProperty('max-width','100%','important');
        card.style.setProperty('box-sizing','border-box','important');
        probe.appendChild(card);
        const rect=card.getBoundingClientRect();
        const css=window.getComputedStyle(card);
        const marginBottom=parseFloat(css.marginBottom)||0;
        const imgs=Array.from(card.querySelectorAll('img'));
        const imagePending=imgs.some(img=>!img.complete||!img.naturalHeight);
        const text=String(q?.questionText||'').trim();
        const choices=Array.isArray(q?.choices)?q.choices:(typeof q?.choices==='string'?q.choices.split(/\\r?\\n/).filter(Boolean):[]);
        const imageCount=Array.isArray(q?.images)?q.images.length:(q?.image?1:0);
        const fallback=(44+Math.ceil(text.length/26)*24+choices.reduce((n,v)=>n+Math.max(1,Math.ceil(String(v).length/28))*20,0)+imageCount*175)*1.18;
        const height=imagePending||!Number.isFinite(rect.height)||rect.height<=0?fallback:rect.height;
        measured.push({height, gap:marginBottom>0?marginBottom:gapPx});
        probe.removeChild(card);
      });
    }finally{probe.remove();}
    const pages=[];let left=[],right=[],lh=0,rh=0;
    const push=()=>{if(left.length||right.length)pages.push({left,right});left=[];right=[];lh=0;rh=0;};
    (qs||[]).forEach((q,index)=>{
      const m=measured[index];
      const leftCost=lh+m.height+(left.length?m.gap:0);
      const rightCost=rh+m.height+(right.length?m.gap:0);
      if(!left.length||leftCost<=cap){left.push(q);lh=leftCost;return;}
      if(!right.length||rightCost<=cap){right.push(q);rh=rightCost;return;}
      push();left.push(q);lh=m.height;
    });
    push();return pages;
  }

  function renderWrongLivePreview(snapshotOptions={}){
    const host=$('wnLivePreview')?.querySelector('.builder-live-preview-content');
    if(!host)return;
    try{
      // One canonical renderer for live, actual-preview, and saved-note preview.
      const qs=Array.isArray(snapshotOptions.questions)
        ? snapshotOptions.questions
        : selectedWrongRows.map(r=>r.problem).filter(Boolean);
      const studentName=snapshotOptions.studentName??db.students.find(x=>String(x.id)===String($('wnStudent')?.value||''))?.name??'';
      const dateText=snapshotOptions.date??$('wnDate')?.value??todayISO();
      const logo=snapshotOptions.logo??academyLogo;
      const showSource=snapshotOptions.showSource!==false;
      const pages=paginateWrongNotebook(qs);
      const header=`<div class="paper-mini-head"><div class="paper-mini-brand">${logo?`<img src="${logo}" alt="로고">`:''}<span>${escHtml(db.settings?.academyName||'')}</span></div><div class="paper-mini-head-right"><span class="paper-mini-student">${escHtml(studentName)}</span><span class="paper-mini-title">오답노트</span></div></div><div class="paper-mini-meta"><span>날짜: ${escHtml(dateText)}</span><span>문항 수: ${qs.length}문항</span></div>`;
      host.innerHTML=pages.map((p,pi)=>`<div class="paper-mini notebook-print-sheet assessment-mini-sheet assessment-live-page-v72 wn-live-explicit-page-84">${header}<div class="assessment-live-explicit-cols-v72 wn-live-explicit-columns-84"><div class="assessment-live-col-v72 wn-live-explicit-column-84">${p.left.map(q=>questionCard(q,qs.indexOf(q)+1,showSource)).join('')}</div><div class="assessment-live-col-v72 wn-live-explicit-column-84">${p.right.map(q=>questionCard(q,qs.indexOf(q)+1,showSource)).join('')}</div></div><div class="wn-live-page-number-84">${pi+1} / ${pages.length}</div></div>`).join('')||'<p class="hint">학생의 오답을 선택해 주세요.</p>';
    }catch(err){console.error('[오답노트 미리보기 오류]',err);host.innerHTML=`<div style="padding:12px;border:1px solid #d88;border-radius:8px;background:#fff7f7;color:#8b2525"><b>오답노트 미리보기 오류</b><p style="margin:8px 0">오류 내용: ${escHtml(err?.message||String(err))}</p><small>선택된 문항: ${(snapshotOptions.questions||selectedWrongRows.map(r=>r.problem)).length}개 · 학생: ${escHtml(snapshotOptions.studentName||$('wnStudent')?.value||'미선택')}</small></div>`;}
  }
  function renderWrongOrder(){
    $('wnSelectedCount').textContent=`${selectedWrongRows.length}개 선택`;
    $('wnOrderList').innerHTML=selectedWrongRows.map((r,i)=>`<div class="builder-order-row"><b>${i+1}번</b><div class="grow"><b>${escHtml(r.problem.questionText||'이미지 문제')}</b><br><small>${escHtml([r.problem.subject,r.problem.unit,r.problem.bookName,r.problem.page?`${r.problem.page}쪽`:'',r.problem.sourceNumber].filter(Boolean).join(' · '))}</small></div><button type="button" class="smallbtn" data-up="${i}" ${i===0?'disabled':''}>↑</button><button type="button" class="smallbtn" data-down="${i}" ${i===selectedWrongRows.length-1?'disabled':''}>↓</button><button type="button" class="smallbtn danger" data-remove="${escHtml(r.key)}">제외</button></div>`).join('')||'<p class="hint">오답 문제를 선택해 주세요.</p>';
    $('wnOrderList').querySelectorAll('[data-up]').forEach(b=>b.onclick=()=>{const i=Number(b.dataset.up);if(i>0){[selectedWrongRows[i-1],selectedWrongRows[i]]=[selectedWrongRows[i],selectedWrongRows[i-1]];renderWrongOrder();renderWrongLivePreview();}});
    $('wnOrderList').querySelectorAll('[data-down]').forEach(b=>b.onclick=()=>{const i=Number(b.dataset.down);if(i<selectedWrongRows.length-1){[selectedWrongRows[i+1],selectedWrongRows[i]]=[selectedWrongRows[i],selectedWrongRows[i+1]];renderWrongOrder();renderWrongLivePreview();}});
    $('wnOrderList').querySelectorAll('[data-remove]').forEach(b=>b.onclick=()=>{
      const key=b.dataset.remove;
      selectedWrongRows=selectedWrongRows.filter(r=>r.key!==key);
      renderWrongList();
    });
    renderWrongLivePreview();
  }
  function renderWrongList(){
    populateWrongFilters();
    const sid=$('wnStudent').value;
    if(!sid){$('wnProblemList').innerHTML='<p class="hint">학생을 먼저 선택해 주세요.</p>';selectedWrongRows=[];renderWrongOrder();return;}
    const term=$('wnSearch').value.trim().toLowerCase();
    const subject=$('wnSubject').value,unit=$('wnUnit').value,source=$('wnSourceType').value;
    const rows=studentWrongRows().filter(r=>
      (!subject||r.problem.subject===subject)&&(!unit||r.problem.unit===unit)&&
      (source==='all'||r.source===source)&&
      (!term||[r.problem.questionText,r.problem.bookName,r.problem.unit,r.problem.page,r.problem.sourceNumber,r.problem.subject].join(' ').toLowerCase().includes(term))
    );
    visibleWrongRows=rows;
    const available=new Set(rows.map(r=>r.key));
    selectedWrongRows=selectedWrongRows.filter(r=>available.has(r.key));
    $('wnRegisteredCount').textContent=`${studentWrongRows().length}개 등록`;
    $('wnProblemList').innerHTML=rows.map((r,i)=>`<div class="item" style="display:flex;align-items:center;gap:9px"><input type="checkbox" data-wrong-index="${i}" aria-label="오답노트에 포함" ${selectedWrongRows.some(x=>x.key===r.key)?'checked':''}><span class="grow"><b>${escHtml(r.problem.questionText||'이미지 문제')}</b><br><small>${escHtml(qSourceLabel(r))} · ${escHtml([r.problem.subject,r.problem.unit,r.problem.bookName,r.problem.page?`${r.problem.page}쪽`:'',r.problem.sourceNumber].filter(Boolean).join(' · '))} · 누적 오답 ${Math.max(1,Number(r.wrong?.count)||1)}회</small></span>${r.wrong?.id?`<button type="button" class="smallbtn" data-wr-edit-id="${escHtml(r.wrong.id)}">수정</button><button type="button" class="smallbtn danger" data-wr-delete-id="${escHtml(r.wrong.id)}">삭제</button>`:''}</div>`).join('')||'<p class="hint">선택한 조건에 해당하는 오답이 없습니다.</p>';
    // 오답 수정·삭제와 노트 선택을 같은 목록에서 처리합니다.
    $('wnProblemList').onclick=e=>{
      const edit=e.target.closest('[data-wr-edit-id]');
      const del=e.target.closest('[data-wr-delete-id]');
      if(edit){
        if(typeof window.editWrongInfo==='function')window.editWrongInfo(edit.dataset.wrEditId);
        else alert('오답 수정 기능을 불러오지 못했습니다.');
        return;
      }
      if(del){
        const id=del.dataset.wrDeleteId;
        const target=(db.wrongs||[]).find(w=>String(w.id)===String(id));
        if(!target)return;
        const p=(db.problems||[]).find(x=>String(x.id)===String(target.problemId??''))||{};
        const label=target.questionText||p.questionText||'선택한 문제';
        if(!confirm(`이 학생의 오답 목록에서 다음 문제를 삭제할까요?\\n\\n${label}\\n\\n문제은행의 원본 문제는 삭제되지 않습니다.`))return;
        const backup=JSON.stringify(db.wrongs);
        db.wrongs=db.wrongs.filter(w=>String(w.id)!==String(id));
        if(!save()){db.wrongs=JSON.parse(backup);return;}
        selectedWrongRows=selectedWrongRows.filter(r=>String(r.wrong?.id)!==String(id));
        refresh();
        renderWrongList();
        return;
      }
    };
    // 문제 목록의 체크 변경은 부모 요소에서 위임 처리해, 목록을 다시 그려도 이벤트가 끊기지 않게 합니다.
    $('wnProblemList').onchange=e=>{
      const cb=e.target.closest('input[data-wrong-index]');
      if(!cb)return;
      const row=visibleWrongRows[Number(cb.dataset.wrongIndex)];
      if(!row)return;
      if(cb.checked){
        if(!selectedWrongRows.some(x=>x.key===row.key))selectedWrongRows.push(row);
      }else{
        selectedWrongRows=selectedWrongRows.filter(x=>x.key!==row.key);
      }
      renderWrongOrder();
    };
    renderWrongOrder();
  }
  let selectedBankWrongIds=new Set();
  function renderWrongBankCandidates(){
    const host=$('wnBankProblemList');if(!host)return;
    const studentId=$('wnStudent').value;
    const count=$('wnBankSelectedCount'),button=$('wnRegisterBankWrong');
    if(!studentId){host.innerHTML='<p class="hint">먼저 학생을 선택해 주세요.</p>';selectedBankWrongIds.clear();if(count)count.textContent='0개 선택';if(button)button.disabled=true;return;}
    const term=($('wnBankSearch').value||'').trim().toLowerCase();
    const subject=$('wnSubject').value,unit=$('wnUnit').value,source=$('wnSourceType').value;
    const existingRows=studentWrongRows();
    const alreadyAssigned=p=>existingRows.some(r=>r.problem.problemId===p.id||(
      !!(p.bookName&&(p.page||p.sourceNumber||p.number))&&String(r.problem.subject||'')===String(p.subject||'')&&String(r.problem.bookName||'')===String(p.bookName||'')&&
      String(r.problem.page||'')===String(p.page||'')&&String(r.problem.sourceNumber||r.problem.number||'')===String(p.sourceNumber||p.number||'')
    ));
    const sourceOf=p=>p.sourceType==='custom'?'custom':p.sourceType==='assessment'?'assessment':'workbook';
    const rows=(db.problems||[]).filter(p=>!alreadyAssigned(p)&&
      (!subject||p.subject===subject)&&(!unit||p.unit===unit)&&
      (source==='all'||sourceOf(p)===source)&&
      (!term||[p.subject,p.bookName,p.unit,p.page,p.number,p.sourceNumber,p.questionText,(p.choices||[]).join(' ')].join(' ').toLowerCase().includes(term))
    ).sort((a,b)=>(a.subject||'').localeCompare(b.subject||'','ko',{numeric:true})||
      (a.bookName||'').localeCompare(b.bookName||'','ko',{numeric:true})||
      Number(a.page||0)-Number(b.page||0)||String(a.sourceNumber||a.number||'').localeCompare(String(b.sourceNumber||b.number||''),'ko',{numeric:true}));
    selectedBankWrongIds=new Set([...selectedBankWrongIds].filter(id=>(db.problems||[]).some(p=>p.id===id&&!alreadyAssigned(p))));
    host.innerHTML=rows.map(p=>`<label class="item" style="cursor:pointer"><input type="checkbox" data-bank-wrong-id="${escHtml(p.id)}" ${selectedBankWrongIds.has(p.id)?'checked':''}><span class="grow"><b>${escHtml(p.questionText||p.unit||'이미지 문제')}</b><br><small>${escHtml(p.sourceType==='custom'?'직접 만든 문제':p.sourceType==='assessment'?'평가지에서 추출':'문제집에서 추출')} · ${escHtml([p.subject,p.unit,p.bookName,p.page?`${p.page}쪽`:'',p.sourceNumber||p.number?`${p.sourceNumber||p.number}번`:'' ].filter(Boolean).join(' · '))}</small></span></label>`).join('')||'<p class="hint">조건에 맞는 미등록 문제가 없습니다. 다른 과목·단원·출처를 선택해 보세요.</p>';
    host.querySelectorAll('[data-bank-wrong-id]').forEach(cb=>cb.onchange=()=>{
      const id=cb.dataset.bankWrongId;
      if(cb.checked)selectedBankWrongIds.add(id);else selectedBankWrongIds.delete(id);
      updateBankWrongSelectionStatus();
    });
    updateBankWrongSelectionStatus();
  }
  function updateBankWrongSelectionStatus(){
    const count=$('wnBankSelectedCount'),button=$('wnRegisterBankWrong');
    if(count)count.textContent=`${selectedBankWrongIds.size}개 선택`;
    if(button)button.disabled=!$('wnStudent').value||selectedBankWrongIds.size===0;
  }
  function renderWrongNotebookBuilder(){renderWrongList();renderWrongBankCandidates();}
  // Replace the legacy global renderer used by the navigation tab and older callbacks.
  window.renderWrongNotebookBuilder=renderWrongNotebookBuilder;
  function wrongNotebookBookLabel(qs){return $('wnBookLabel').value.trim()||[...new Set(qs.map(q=>q.bookName).filter(Boolean))].join(', ')||'직접 제작 문제';}
  $('wnStudent')?.addEventListener('change',()=>{selectedWrongRows=[];selectedBankWrongIds.clear();$('wnBankRegisterMessage').textContent='';populateWrongFilters();$('wnSubject').value='';$('wnUnit').value='';renderWrongList();renderWrongBankCandidates();});
  ['wnSubject','wnUnit','wnSourceType'].forEach(id=>$(id)?.addEventListener('change',()=>{renderWrongList();renderWrongBankCandidates();}));
  $('wnSearch')?.addEventListener('input',renderWrongList);
  $('wnSearchBtn')?.addEventListener('click',renderWrongList);
  $('wnBankSearch')?.addEventListener('input',renderWrongBankCandidates);
  $('wnBankSearchBtn')?.addEventListener('click',renderWrongBankCandidates);
  $('wnBankSelectVisible')?.addEventListener('click',()=>{$('wnBankProblemList')?.querySelectorAll('[data-bank-wrong-id]').forEach(cb=>{cb.checked=true;selectedBankWrongIds.add(cb.dataset.bankWrongId)});updateBankWrongSelectionStatus();});
  $('wnBankClear')?.addEventListener('click',()=>{selectedBankWrongIds.clear();renderWrongBankCandidates();});
  $('wnRegisterBankWrong')?.addEventListener('click',()=>{
    const studentId=$('wnStudent').value,student=db.students.find(x=>x.id===studentId);
    if(!student)return alert('학생을 먼저 선택해 주세요.');
    const chosen=[...selectedBankWrongIds].map(id=>db.problems.find(p=>p.id===id)).filter(Boolean);
    if(!chosen.length)return alert('등록할 문제를 선택해 주세요.');
    const previous=JSON.stringify(db.wrongs);let added=0,skipped=0;
    for(const p of chosen){
      const exists=db.wrongs.some(w=>w.studentId===studentId&&(w.problemId===p.id||(
        !!(p.bookName&&(p.page||p.sourceNumber||p.number))&&String(w.subject||'')===String(p.subject||'')&&String(w.bookName||'')===String(p.bookName||'')&&
        String(w.page||'')===String(p.page||'')&&String(w.number||w.sourceNumber||'')===String(p.sourceNumber||p.number||'')
      )));
      if(exists){skipped++;continue;}
      const book=db.books.find(b=>b.id===p.bookId)||db.books.find(b=>b.subject===p.subject&&b.name===p.bookName);
      if(book)addUnitToBook(book,p.unit);
      db.wrongs.push({id:uidSafe(),studentId,bookId:book?.id||p.bookId||'',subject:p.subject||'',bookName:p.bookName||'',unit:p.unit||'',page:p.page||'',number:p.sourceNumber||p.number||'',sourceNumber:p.sourceNumber||p.number||'',reason:'학생별 오답 등록',memo:'공통 문제은행에서 학생별 오답으로 연결',image:p.image||(p.images||[])[0]||'',images:p.images||[],questionText:p.questionText||'',questionType:p.questionType||'',choices:p.choices||[],answer:p.answer||'',explanation:p.explanation||'',sourceType:p.sourceType||'workbook',count:1,created:Date.now(),assignedDate:$('wnDate').value||todayISO(),problemId:p.id});
      added++;
    }
    if(!save()){db.wrongs=JSON.parse(previous);return;}
    selectedBankWrongIds.clear();refresh();renderWrongList();renderWrongBankCandidates();
    $('wnBankRegisterMessage').textContent=`${student.name} 학생에게 ${added}개 문제를 오답으로 등록했습니다.${skipped?` 이미 등록된 ${skipped}개는 제외했습니다.`:''}`;
  });
  $('wnDate')?.addEventListener('input',renderWrongLivePreview);
  $('wnBookLabel')?.addEventListener('input',renderWrongLivePreview);

  function openNotebookPrint(title,info,qs,showSource,useLiveClone=true,previewOptions={}){
    const root=$('printRoot');
    if(!root)throw new Error('출력 미리보기 영역(printRoot)을 찾을 수 없습니다.');
    const questions=Array.isArray(qs)?qs.filter(q=>q&&typeof q==='object'):[];
    if(!questions.length)throw new Error('출력할 오답 문항 데이터가 없습니다.');
    const stName=previewOptions.studentName??((info||'').match(/이름:\s*([^<]+)/)?.[1]||'');
    const dateText=previewOptions.date??((info||'').match(/날짜:\s*([^<]+)/)?.[1]||'');
    const liveWN=document.querySelector('#wnLivePreview .builder-live-preview-content');
    let clonedLive='';
    let previousLiveHtml=null;
    if(useLiveClone&&liveWN){
      previousLiveHtml=liveWN.innerHTML;
      try{
        renderWrongLivePreview({questions,studentName:stName,date:dateText,logo:previewOptions.logo??academyLogo,showSource});
        const livePages=Array.from(liveWN.querySelectorAll('.wn-live-explicit-page-84'));
        clonedLive=livePages.map(p=>{const c=p.cloneNode(true);c.style.zoom='1';c.style.transform='none';return c.outerHTML;}).join('');
      }finally{
        if(previousLiveHtml!==null)liveWN.innerHTML=previousLiveHtml;
      }
    }
    // Fallback only if the live renderer is unavailable: normally all previews use the same DOM.
    const pages=paginateWrongNotebook(questions);
    const pageHTML=pages.map((p,pi)=>`<div class="paper-mini notebook-print-sheet wn-explicit-page-v81"><div class="paper-mini-head"><div class="paper-mini-brand">${previewOptions.logo??academyLogo?`<img src="${previewOptions.logo??academyLogo}" alt="로고">`:''}<span>${escHtml(db.settings?.academyName||'')}</span></div><div class="paper-mini-head-right"><span class="paper-mini-student">${escHtml(stName)}</span><span class="paper-mini-title">${escHtml(title)}</span></div></div><div class="paper-mini-meta">${dateText?`<span>날짜: ${escHtml(dateText)}</span>`:''}<span>문항 수: ${questions.length}문항</span></div><div class="wn-explicit-columns-v81"><div class="wn-explicit-column-v81">${p.left.map(q=>questionCard(q,questions.indexOf(q)+1,showSource)).join('')}</div><div class="wn-explicit-column-v81">${p.right.map(q=>questionCard(q,questions.indexOf(q)+1,showSource)).join('')}</div></div><div class="wn-page-number-v81">${pi+1} / ${pages.length}</div></div>`).join('');
    root.classList.remove('printing','previewing','planner-printing','builder-previewing');
    root.innerHTML=`<div class="builder-preview-actions no-print"><span class="hint">오답노트 · A4 미리보기 · 실시간 미리보기와 동일한 페이지 구성</span><button class="btn primary" id="nayuPrintNow" type="button">PDF 파일로 저장</button><button class="btn" id="nayuPrintClose" type="button">닫기</button></div>${clonedLive?`<div id="wnLivePreview" class="wn-preview-cloned-context"><div class="builder-live-preview-content">${clonedLive}</div></div>`:pageHTML}`;
    root.classList.add('builder-previewing');
    const printButton=$('nayuPrintNow'),closeButton=$('nayuPrintClose');
    if(!printButton||!closeButton)throw new Error('미리보기 인쇄/닫기 버튼을 만들지 못했습니다.');
    printButton.onclick=()=>{root.querySelectorAll('.wn-explicit-page-v81,.wn-live-explicit-page-84').forEach(el=>el.style.zoom='1');try{window.focus();window.print();}catch(err){console.error(err);alert('PDF 저장 창을 열지 못했습니다. 브라우저 메뉴에서 인쇄를 선택해 PDF로 저장해 주세요.')}};
    closeButton.onclick=()=>{root.classList.remove('builder-previewing','previewing','printing','planner-printing');root.innerHTML='';};
  }


  // Remove any duplicate legacy save/list controls created by the previous experimental patch.
  document.querySelectorAll('#wnSavedList').forEach(el=>{if(!el.closest('#wnSavedCard'))el.closest('.register-card')?.remove();});
  $('wnPreviewBtn')?.parentElement?.querySelectorAll('button').forEach(b=>{if(b!==$('wnPreviewBtn')&&b!==$('wnSaveNotebookBtn')&&b.textContent.trim()==='오답노트 저장')b.remove();});
  db.wrongNotes=Array.isArray(db.wrongNotes)?db.wrongNotes:[];
  function renderSavedWrongNotes(){
    const host=$('wnSavedList');if(!host)return;
    host.innerHTML=db.wrongNotes.slice().reverse().map(n=>`<div class="item"><span class="grow"><b>${escHtml(n.studentName||'학생')} · ${escHtml(n.date||'')}</b><br><small>${(n.questions||[]).length}문항</small></span><button class="smallbtn" type="button" data-open-note="${escHtml(n.id)}">미리보기·인쇄·PDF</button></div>`).join('')||'<p class="hint">저장된 오답노트가 없습니다.</p>';
    host.querySelectorAll('[data-open-note]').forEach(b=>b.onclick=null);
    if(!host.dataset.previewBound){
      host.dataset.previewBound='1';
      host.addEventListener('click',e=>{
        const b=e.target.closest?.('[data-open-note]');if(!b)return;
        const n=db.wrongNotes.find(x=>String(x.id)===String(b.dataset.openNote));if(!n)return;
        try{
          const oldLogo=academyLogo;academyLogo=n.logo||oldLogo;
          openNotebookPrint('오답노트',`<span>이름: ${escHtml(n.studentName||'')}</span><span>날짜: ${escHtml(n.date||'')}</span>`,n.questions||[],true,true,{studentName:n.studentName||'',date:n.date||'',logo:n.logo||academyLogo});
          academyLogo=oldLogo;
        }catch(err){console.error('[저장 오답노트 미리보기 오류]',err);alert(`저장된 오답노트를 여는 중 오류가 발생했습니다.\n${err?.message||String(err)}`);}
      });
    }
  }
  // 위임 이벤트: 통합 메뉴 전환 중 버튼 DOM이 교체되어도 클릭 연결을 유지합니다.
  function handleWrongNotebookPreview(){
    const st=db.students.find(x=>String(x.id)===String($('wnStudent')?.value||''));
    if(!st){alert('학생을 먼저 선택해 주세요.');return;}
    const qs=(selectedWrongRows||[]).map(r=>r?.problem).filter(Boolean);
    if(!qs.length){alert('미리 볼 오답 문제를 선택해 주세요.');return;}
    const info=`<span>이름: ${escHtml(st.name)}</span><span>날짜: ${escHtml($('wnDate')?.value||todayISO())}</span>`;
    openNotebookPrint('오답노트',info,qs,true);
  }
  function handleWrongNotebookSave(){
    const st=db.students.find(x=>String(x.id)===String($('wnStudent')?.value||''));
    if(!st){alert('학생을 먼저 선택해 주세요.');return;}
    const qs=(selectedWrongRows||[]).map(r=>r?.problem).filter(Boolean);
    if(!qs.length){alert('저장할 오답 문제를 선택해 주세요.');return;}
    db.wrongNotes=Array.isArray(db.wrongNotes)?db.wrongNotes:[];
    const note={id:uidSafe(),studentId:st.id,studentName:st.name,date:$('wnDate')?.value||todayISO(),bookLabel:wrongNotebookBookLabel(qs),questions:qs.map(q=>({...q})),logo:academyLogo,created:Date.now()};
    // Append-only save: snapshot and restore safely on a synchronous save failure.
    const previousNotes=db.wrongNotes.slice();
    db.wrongNotes.push(note);
    if(!save()){db.wrongNotes=previousNotes;return;}
    renderSavedWrongNotes();
    const msg=$('wnAssignMessage');if(msg)msg.textContent=`오답노트를 저장했습니다. (${qs.length}문항)`;
  }
  document.addEventListener('click',e=>{
    const preview=e.target.closest?.('#wnPreviewBtn');
    const saveButton=e.target.closest?.('#wnSaveNotebookBtn');
    if(!preview&&!saveButton)return;
    e.preventDefault();e.stopImmediatePropagation();
    try{if(preview)handleWrongNotebookPreview();else handleWrongNotebookSave();}
    catch(err){console.error('[오답노트 버튼 실행 오류]',err);alert(`오답노트 처리 중 오류가 발생했습니다.\n${err?.message||String(err)}`);}
  },true);
  renderSavedWrongNotes();
  renderWrongList();
  renderWrongBankCandidates();

  // The assessment builder uses the same academy identity configured on Home.
  if($('abPreviewBtn')){
    $('abPreviewBtn').type='button';
    $('abPreviewBtn').onclick=()=>{
      try{
        const qs=assessmentQuestionSnapshots();
        const title=$('abTitle')?.value.trim()||'';
        if(!title)return alert('평가지 이름을 입력해 주세요.');
        if(!qs.length)return alert('문항을 먼저 선택해 주세요.');
        const info=`<span>과목: ${escHtml($('abSubject')?.value||'')}</span><span>학년: ${escHtml($('abGrade')?.value||'')}</span><span>학기: ${escHtml($('abTerm')?.value||'')}</span><span>단원: ${escHtml($('abUnit')?.value||'')}</span><span>이름: __________________</span>`;
        window.openBuilderPreview(title,db.settings?.academyName||'',(db.settings?.academyLogo||''),info,qs,'assessment',false);
      }catch(err){console.error('[시험지 미리보기 오류]',err);alert(`시험지 미리보기를 여는 중 오류가 발생했습니다.\n${err?.message||String(err)}`);}
    };
  }
  // Assessment preview, saving and saved-paper reopening all use the Home brand settings.
  function assessmentQuestionSnapshots(){
    return typeof assessmentQuestionsFromSelection==='function'?assessmentQuestionsFromSelection():[];
  }
  function renderAssessmentLivePreview(snapshotOptions={}){
    const host=$('abLivePreview')?.querySelector('.builder-live-preview-content');if(!host)return;
    // The same renderer is used for the editor preview and saved-assessment preview.
    // Supplying a snapshot prevents saved previews from borrowing the editor's current selection.
    const qs=Array.isArray(snapshotOptions.questions)?snapshotOptions.questions:assessmentQuestionSnapshots();
    const title=snapshotOptions.title??($('abTitle')?.value.trim()||'평가지');
    const subject=snapshotOptions.subject??($('abSubject')?.value.trim()||'');
    const grade=snapshotOptions.grade??($('abGrade')?.value||'');
    const term=snapshotOptions.term??($('abTerm')?.value||'');
    const unit=snapshotOptions.unit??($('abUnit')?.value.trim()||'');
    const org=snapshotOptions.orgName??(db.settings?.academyName||'');
    const logo=snapshotOptions.logo??(db.settings?.academyLogo||'');
    // 문항 DOM 높이를 실제 미리보기와 유사한 너비에서 측정합니다.
    // 이미지 로딩 전/실패 시에는 기존 추정값을 안전한 fallback으로 사용합니다.
    const fallbackEstimate=q=>{const imgs=Array.isArray(q?.images)?q.images:(q?.image?[q.image]:[]);const text=String(q?.questionText||'').length;const choices=Array.isArray(q?.choices)?q.choices.length:0;return (imgs.length?48:22)+Math.min(45,Math.ceil(text/90)*5)+choices*5;};
    const probe=document.createElement('div');probe.style.cssText='position:fixed;left:-10000px;top:0;visibility:hidden;width:82mm;box-sizing:border-box;';document.body.appendChild(probe);
    const estimate=(q,index)=>{probe.innerHTML=questionCard(q,index+1,false);const el=probe.firstElementChild;if(!el)return fallbackEstimate(q);const hasUnloadedImage=Array.from(el.querySelectorAll('img')).some(im=>!im.complete||!im.naturalHeight);const measured=el.getBoundingClientRect().height;return hasUnloadedImage||!Number.isFinite(measured)||measured<=0?fallbackEstimate(q):measured+12;};
    const cap=230*96/25.4;
    let measuredPages;try{measuredPages=window.NayuniPaginationCore?.paginateQuestions(qs,estimate,cap);}finally{probe.remove();}
    const pages=(measuredPages
      ? measuredPages
      : (()=>{const out=[];let page={left:[],right:[]},side=0,used=[0,0];const push=()=>{if(page.left.length||page.right.length)out.push(page);page={left:[],right:[]};side=0;used=[0,0];};qs.forEach((q,index)=>{const h=estimate(q);if(side===0&&page.left.length&&used[0]+h>cap)side=1;if(side===1&&page.right.length&&used[1]+h>cap)push();(side===0?page.left:page.right).push({item:q,index,height:h});used[side]+=h;});push();return out;})())
      .map(p=>({left:p.left.map(x=>x.item??x),right:p.right.map(x=>x.item??x)}));
    const header=`<div class="paper-mini-head"><div class="paper-mini-brand">${logo?`<img src="${logo}" alt="로고">`:''}<span>${escHtml(org)}</span></div><div class="paper-mini-head-right"><span class="paper-mini-title">${escHtml(title)}</span></div></div><div class="paper-mini-meta"><span>과목: ${escHtml(subject)}</span><span>학년: ${escHtml(grade)}</span><span>학기: ${escHtml(term)}</span><span>단원: ${escHtml(unit)}</span><span>문항 수: ${qs.length}문항</span></div>`;
    host.innerHTML=pages.map((p,i)=>`<div class="paper-mini notebook-print-sheet assessment-mini-sheet assessment-live-page-v72">${header}<div class="assessment-live-explicit-cols-v72"><div class="assessment-live-col-v72">${p.left.map((q)=>questionCard(q,qs.indexOf(q)+1,false)).join('')}</div><div class="assessment-live-col-v72">${p.right.map(q=>questionCard(q,qs.indexOf(q)+1,false)).join('')}</div></div><div class="assessment-live-page-number-v72">${i+1} / ${pages.length}</div></div>`).join('')||`<div class="paper-mini notebook-print-sheet assessment-mini-sheet">${header}<div class="assessment-live-explicit-cols-v72"></div></div>`;
  }

  const oldAssessmentRender=window.renderAssessmentBuilder;
  if(typeof oldAssessmentRender==='function'){
    window.renderAssessmentBuilder=function(){oldAssessmentRender();renderAssessmentLivePreview();};
  }
  ['abTitle','abSubject','abUnit'].forEach(id=>$(id)?.addEventListener('input',renderAssessmentLivePreview));
  $('abProblemList')?.addEventListener('change',()=>setTimeout(renderAssessmentLivePreview,0));
  renderAssessmentLivePreview();
  if($('abSaveBtn')){
    $('abSaveBtn').type='button';
    $('abSaveBtn').onclick=()=>{
      try{
        const title=$('abTitle')?.value.trim()||'',qs=assessmentQuestionSnapshots();
        if(!title)return alert('평가지 이름을 입력해 주세요.');
        if(!qs.length)return alert('저장할 문항을 먼저 선택해 주세요.');
        db.assessments=Array.isArray(db.assessments)?db.assessments:[];
        const a={id:uidSafe(),title,subject:$('abSubject')?.value.trim()||'',grade:$('abGrade')?.value||'',term:$('abTerm')?.value||'',
          unit:$('abUnit')?.value.trim()||'',date:'',orgName:db.settings?.academyName||'',studentName:'',logo:(db.settings?.academyLogo||''),
          questions:qs.map((q,i)=>({id:uidSafe(),problemId:q.problemId||q.id,number:i+1,points:Number(q.points)||5,answer:q.answer||'',
            explanation:q.explanation||'',image:q.image||'',images:Array.isArray(q.images)?q.images:(q.image?[q.image]:[]),questionText:q.questionText||'',
            questionType:q.questionType||'image',choices:Array.isArray(q.choices)?q.choices:[],subject:q.subject||'',bookName:q.bookName||'',
            unit:q.unit||'',page:q.page||'',sourceNumber:q.sourceNumber||q.number||''})),
          questionCount:qs.length,results:[],created:Date.now(),updated:Date.now()};
        db.assessments.push(a);
        if(!save()){db.assessments.pop();return alert('평가지 저장에 실패했어요. 저장 공간 상태를 확인해 주세요.');}
        abSelectedIds=[];renderAssessmentBuilder();renderSavedAssessments();
        const msg=$('abSaveFeedback');if(msg)msg.textContent=`'${title}' 평가지가 저장되었습니다.`;
        alert('평가지를 저장했어요. 저장된 평가지 목록에서 미리보기와 채점을 할 수 있습니다.');
      }catch(err){console.error('[평가지 저장 오류]',err);alert(`평가지를 저장하는 중 오류가 발생했습니다.\n${err?.message||String(err)}`);}
    };
  }
  window.openSavedAssessmentPreview=id=>{
    const a=db.assessments.find(x=>x.id===id);if(!a)return;
    const qs=(a.questions||[]).map(q=>({...db.problems.find(p=>p.id===q.problemId),...q}));
    const info=`<span>과목: ${escHtml(a.subject||'________')}</span><span>학년: ${escHtml(a.grade||'________')}</span><span>학기: ${escHtml(a.term||'________')}</span><span>단원: ${escHtml(a.unit||'________')}</span><span>이름: __________________</span>`;
    const host=$('abLivePreview')?.querySelector('.builder-live-preview-content');
    if(!host){window.openBuilderPreview(a.title,a.orgName||db.settings?.academyName||'',a.logo||db.settings?.academyLogo||'',info,qs,'assessment',false);return;}
    // openBuilderPreview's single-source wrapper clones the live preview DOM.
    // Temporarily render the saved snapshot into that exact source, then restore the editor.
    const previousHtml=host.innerHTML;
    try{
      renderAssessmentLivePreview({questions:qs,title:a.title,subject:a.subject||'',grade:a.grade||'',term:a.term||'',unit:a.unit||'',orgName:a.orgName??db.settings?.academyName??'',logo:a.logo??db.settings?.academyLogo??''});
      window.openBuilderPreview(a.title,a.orgName??db.settings?.academyName??'',a.logo??db.settings?.academyLogo??'',info,qs,'assessment',false);
    }finally{
      host.innerHTML=previousHtml;
    }
  };
  window.renderSavedAssessments=function(){
    const host=$('abSavedList');if(!host)return;
    host.innerHTML=(db.assessments||[]).map(a=>`<div class="item"><span class="grow"><b>${escHtml(a.title)}</b><br><small>${escHtml(a.subject||'')} · ${escHtml(a.grade||'')} · ${(a.questions||[]).length}문항</small></span><button class="smallbtn" type="button" onclick="openSavedAssessmentPreview('${escHtml(a.id)}')">미리보기·인쇄·PDF</button><button class="smallbtn" type="button" onclick="tab('assessment');openAssessment('${escHtml(a.id)}')">채점하기</button></div>`).join('')||'<p class="hint">저장된 평가지가 없습니다.</p>';
  };
  renderAssessmentLivePreview();
  if(typeof renderSavedAssessments==='function')renderSavedAssessments();

  // Global home branding is shared by the assessment builder as well.
  const assessmentBuilder=$('assessmentBuilder');
  if(assessmentBuilder){
    const oldBrandFields=assessmentBuilder.querySelectorAll('#abOrgName,#abLogoFile');
    oldBrandFields.forEach(el=>{const wrap=el.closest('div');if(wrap)wrap.style.display='none';});
  }
  const style=document.createElement('style');
  style.textContent=`
    /* Shared student selector remains available in both student-management views. */
    #planner .student-management-student-select{max-width:420px;margin:10px 0 12px}
    #planner .student-management-student-select label{display:block;margin-bottom:5px;font-weight:700}
    #planner .student-management-student-select select{width:100%;min-height:42px}
    #planner .planner-toolbar{grid-template-columns:.85fr .55fr 1.15fr 1.15fr 1.3fr}
    /* Student management: use the same prominent two-choice switcher as problem registration. */
    #studentManagementModeTabs{display:grid;grid-template-columns:1fr 1fr;gap:14px;margin:14px 0 18px}
    #studentManagementModeTabs .student-management-mode-tab{min-height:76px;padding:20px 24px;border:2px solid #cbd5e1;border-radius:14px;background:#f8fafc;color:#243247;font-size:19px;font-weight:800;letter-spacing:-.3px;box-shadow:0 2px 5px rgba(15,23,42,.07);cursor:pointer;transition:all .15s ease}
    #studentManagementModeTabs .student-management-mode-tab.active{border-color:#315f9d;background:#eaf2ff;color:#174a86;box-shadow:0 4px 12px rgba(49,95,157,.16)}
    #studentManagementModeTabs .student-management-mode-tab:hover{transform:translateY(-1px);border-color:#6b91c2}
    #studentManagementModeTabs .student-management-mode-tab:focus-visible{outline:3px solid #93b4e2;outline-offset:2px}
    /* Learning sheet builder: match the large mode buttons used in problem registration. */
    #learningSheetModeTabs{display:grid;grid-template-columns:1fr 1fr;gap:14px;margin:14px 0 18px}
    #learningSheetModeTabs .learning-sheet-mode-tab{min-height:76px;padding:20px 24px;border:2px solid #cbd5e1;border-radius:14px;background:#f8fafc;color:#243247;font-size:19px;font-weight:800;letter-spacing:-.3px;box-shadow:0 2px 5px rgba(15,23,42,.07);cursor:pointer;transition:all .15s ease}
    #learningSheetModeTabs .learning-sheet-mode-tab.active{border-color:#315f9d;background:#eaf2ff;color:#174a86;box-shadow:0 4px 12px rgba(49,95,157,.16)}
    #learningSheetModeTabs .learning-sheet-mode-tab:hover{transform:translateY(-1px);border-color:#6b91c2}
    #learningSheetModeTabs .learning-sheet-mode-tab:focus-visible{outline:3px solid #93b4e2;outline-offset:2px}
    /* Problem registration: restore the prominent two-choice mode switcher. */
    #bankModeTabs{display:grid;grid-template-columns:1fr 1fr;gap:14px;margin:14px 0 18px}
    #bankModeTabs .bank-mode-tab{min-height:76px;padding:20px 24px;border:2px solid #cbd5e1;border-radius:14px;background:#f8fafc;color:#243247;font-size:19px;font-weight:800;letter-spacing:-.3px;box-shadow:0 2px 5px rgba(15,23,42,.07);cursor:pointer;transition:all .15s ease}
    #bankModeTabs .bank-mode-tab.active{border-color:#315f9d;background:#eaf2ff;color:#174a86;box-shadow:0 4px 12px rgba(49,95,157,.16)}
    #bankModeTabs .bank-mode-tab:hover{transform:translateY(-1px);border-color:#6b91c2}
    /* Workbook extraction: PDF viewer on the left, all registration fields on the right. */
    #problemBank .register-layout{display:grid!important;grid-template-columns:minmax(0,1.05fr) minmax(340px,.95fr)!important;gap:16px!important;align-items:start}
    #problemBank .register-right{display:grid!important;grid-template-columns:minmax(0,1fr)!important;gap:12px!important;min-width:0}
    #problemBank #workbookRegistrationFields,#problemBank #customRegistrationFields{grid-column:1!important;min-width:0}
    /* Direct authoring: the entire input form stays on the left and its live preview sits on the right. */
    #problemBank .register-layout.is-custom .register-right{grid-template-columns:minmax(0,1.08fr) minmax(280px,.92fr)!important;align-items:start}
    #problemBank .register-layout.is-custom #customRegistrationFields{grid-column:1;min-width:0}
    #problemBank .register-layout.is-custom #customQuestionPreviewCard{grid-column:2;grid-row:1;position:sticky;top:12px;min-width:0;max-height:calc(100vh - 150px);overflow:auto}
    #problemBank #customQuestionPreview{min-height:300px}
    #problemBank #workbookCropPreview{min-height:90px;border:1px dashed #cbd5e1;border-radius:9px;padding:8px;background:#fff;display:flex;align-items:center;justify-content:center}
    #problemBank #workbookCropPreview img{display:block;max-width:100%;max-height:260px;object-fit:contain}
    #problemBank #workbookCropPreviewWrap{margin-top:12px}
    /* Wrong notebook live sheet: clear heading hierarchy and stable two-column question area. */
    #wrongNotebookBuilder .paper-mini{aspect-ratio:auto;min-height:520px;overflow:visible}
    #wrongNotebookBuilder .paper-mini-head{display:flex;justify-content:space-between;align-items:center;gap:10px;padding-bottom:9px}
    #wrongNotebookBuilder .paper-mini-brand{display:flex;align-items:center;gap:8px;min-width:0;font-weight:700}
    #wrongNotebookBuilder .paper-mini-brand img{max-width:74px;max-height:34px;object-fit:contain}
    #wrongNotebookBuilder .paper-mini-head-right{display:flex;align-items:center;gap:10px;white-space:nowrap}
    #wrongNotebookBuilder .paper-mini-student{font-size:13px;font-weight:700}
    #wrongNotebookBuilder .paper-mini-title{font-size:17px}
    #wrongNotebookBuilder .paper-mini-meta{display:block;margin:8px 0 12px;padding:0 0 8px}
    #wrongNotebookBuilder .paper-mini-cols{columns:2;column-gap:12px;column-rule:1px solid #ddd}
    #wrongNotebookBuilder .paper-mini-cols .builder-preview-question{break-inside:avoid;margin:0 0 12px;padding:7px 5px}
    @media(max-width:900px){
      #problemBank .register-layout{grid-template-columns:1fr!important}
      #problemBank .register-layout.is-custom .register-right{grid-template-columns:1fr!important}
      #problemBank .register-layout.is-custom #customQuestionPreviewCard{grid-column:1;grid-row:auto;position:static;max-height:none}
    }
    @media(max-width:600px){
      #bankModeTabs .bank-mode-tab{min-height:64px;padding:14px 10px;font-size:16px}
      #learningSheetModeTabs .learning-sheet-mode-tab{min-height:64px;padding:14px 10px;font-size:16px}
      #studentManagementModeTabs .student-management-mode-tab{min-height:64px;padding:14px 10px;font-size:16px}
      #wrongNotebookBuilder .paper-mini-cols{columns:1}
      #wrongNotebookBuilder .paper-mini-head-right{gap:6px}
    }


    /* Workbook extraction: two clean metadata rows. */
    #problemBank #workbookRegistrationFields .workbook-meta-top{grid-template-columns:repeat(2,minmax(0,1fr));gap:12px}
    #problemBank #workbookRegistrationFields .workbook-detail-row{grid-template-columns:1.2fr 1fr 1fr;gap:12px}
    /* Direct authoring: subject and unit share one full-width row. */
    #problemBank #customRegistrationFields .custom-subject-unit-row{display:grid;grid-template-columns:1fr 1fr;gap:12px;align-items:end;margin-bottom:10px}
    #problemBank #customRegistrationFields .custom-subject-unit-row>div{min-width:0}
    @media(max-width:600px){
      #problemBank #workbookRegistrationFields .workbook-meta-top,
      #problemBank #workbookRegistrationFields .workbook-detail-row,
      #problemBank #customRegistrationFields .custom-subject-unit-row{grid-template-columns:1fr}
    }

    /* Workbook extraction metadata and preview order/layout */
    #problemBank #workbookRegistrationFields .workbook-meta-top{grid-template-columns:repeat(3,minmax(0,1fr));gap:12px}
    #problemBank #workbookRegistrationFields .workbook-page-number{grid-template-columns:repeat(2,minmax(0,1fr));gap:12px}
    #problemBank #workbookCropPreviewWrap{margin-top:12px}
    #problemBank #workbookCropPreview{min-height:130px;border:1px dashed #cbd5e1;border-radius:9px;padding:10px;background:#fff;display:flex;align-items:center;justify-content:center}
    #problemBank #workbookCropPreview img{display:block;max-width:100%;max-height:300px;object-fit:contain}
    /* Direct authoring: full-size two-column workspace, form left and preview right. */
    #problemBank .register-layout.is-custom{display:grid!important;grid-template-columns:minmax(0,1fr) minmax(0,1fr)!important;gap:16px!important;align-items:start}
    #problemBank .register-layout.is-custom #workbookPdfWorkspace{display:none!important}
    #problemBank .register-layout.is-custom .register-right{display:contents!important}
    #problemBank .register-layout.is-custom #workbookRegistrationFields{display:none!important}
    #problemBank .register-layout.is-custom #customRegistrationFields{display:block!important;grid-column:1;grid-row:1;min-width:0;width:100%;padding:20px}
    #problemBank .register-layout.is-custom #customQuestionPreviewCard{display:block!important;grid-column:2;grid-row:1;position:sticky;top:12px;min-width:0;width:100%;max-height:calc(100vh - 150px);overflow:auto;padding:20px}
    #problemBank .register-layout.is-custom #customRegistrationFields>div,
    #problemBank .register-layout.is-custom #customRegistrationFields>.grid{max-width:100%;min-width:0}
    #problemBank .register-layout.is-custom #customRegistrationFields textarea{min-height:90px}
    #problemBank .register-layout.is-custom #customQuestionPreview{min-height:420px}
    @media(max-width:900px){
      #problemBank .register-layout.is-custom{grid-template-columns:minmax(0,1fr)!important}
      #problemBank .register-layout.is-custom #customRegistrationFields{grid-column:1;grid-row:1}
      #problemBank .register-layout.is-custom #customQuestionPreviewCard{grid-column:1;grid-row:2;position:static;max-height:none}
      #problemBank #workbookRegistrationFields .workbook-meta-top{grid-template-columns:1fr}
    }

    .custom-question-preview{background:#fff;border:1px solid #dbe2ea;border-radius:10px;padding:14px;min-height:100px}
    .custom-preview-paper{color:#222;font-size:14px;line-height:1.6;text-align:left}
    .custom-preview-paper img{display:block;width:auto;max-width:100%;max-height:240px;object-fit:contain;margin:10px auto}
    .custom-preview-paper .qchoices{margin:10px 0 0 16px}
    .custom-preview-explanation{margin-top:14px;padding-top:10px;border-top:1px dashed #bbb;color:#555}
    .custom-answer-line{margin-top:20px;border-bottom:1px solid #888;padding-bottom:6px}
    #wrongNotebookBuilder .wn-controls-grid{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:10px 12px}
    #wrongNotebookBuilder .wn-controls-grid>div{min-width:0}
    #wrongNotebookBuilder .wn-controls-grid input,#wrongNotebookBuilder .wn-controls-grid select{min-width:0;padding:8px 9px}
    #wrongNotebookBuilder #wnBankProblemList .item{align-items:center}
    #wrongNotebookBuilder #wnBankProblemList input[type="checkbox"]{width:18px;min-width:18px;flex:0 0 18px;margin:2px 3px 0 0}
    #wrongNotebookBuilder .builder-split{display:grid!important;grid-template-columns:minmax(0,1fr) minmax(320px,.85fr)!important;gap:14px}
    #wrongNotebookBuilder .builder-live-preview{display:block!important;position:sticky;top:10px;align-self:start;max-height:85vh;overflow:auto}
    @media(max-width:850px){#wrongNotebookBuilder .wn-controls-grid{grid-template-columns:repeat(2,minmax(0,1fr))}}
    @media(max-width:520px){#wrongNotebookBuilder .wn-controls-grid{grid-template-columns:1fr}}
    .paper-mini{background:#fff;color:#222;border:1px solid #ddd;padding:14px;aspect-ratio:210/297;overflow:auto;font-size:11px}
    .paper-mini-head{display:flex;justify-content:space-between;align-items:center;gap:12px;border-bottom:2px solid #333;padding-bottom:8px}
    .paper-mini-head img{max-width:90px;max-height:38px;object-fit:contain}
    .paper-mini-title{font-weight:800;font-size:18px}
    .paper-mini-meta{display:flex;gap:10px;flex-wrap:wrap;margin:9px 0 14px;border-bottom:1px solid #ddd;padding-bottom:8px}
    .paper-mini-cols{columns:2;column-gap:14px;column-rule:1px solid #eee}
    .paper-mini-cols .builder-preview-question{break-inside:avoid;margin:0 0 12px}
    /* Assessment live preview mirrors the A4 document generated by the preview/print action. */
    #abLivePreview .builder-live-preview-content{background:#eef1f6;padding:12px;overflow:auto;max-height:82vh}
    #abLivePreview .assessment-live-page{transform-origin:top center;min-height:278mm;margin:0 auto 14px;box-shadow:0 3px 14px #1d29391c}
    #abLivePreview .assessment-logo-placeholder{border:1px dashed #aaa;display:flex;align-items:center;justify-content:center;font-size:9pt}
    #abLivePreview .assessment-live-org{text-align:center;font-size:10pt}
    #abLivePreview .assessment-live-page-number{text-align:right;font-size:8pt;margin-top:8mm}
    #abLivePreview .assessment-live-paper-empty{background:#fff;border:1px dashed #cbd5e1;padding:30px 14px;text-align:center;color:#667085;border-radius:8px}
    .paper-mini-cols img{max-width:100%;height:auto}
    .nayu-two-columns{columns:2;column-count:2;column-gap:8mm;column-rule:1px solid #ddd;column-fill:balance}
    .nayu-two-columns .builder-preview-question{display:inline-block;width:100%;break-inside:avoid;page-break-inside:avoid;vertical-align:top}
    .nayu-two-columns .builder-preview-question{break-inside:avoid;margin:0 0 6mm}
    .brand-slot{display:flex;align-items:center;justify-content:space-between;gap:6mm;min-width:0}
    .brand-name{display:flex;align-items:center;justify-content:center;font-size:11pt;font-weight:700;overflow-wrap:anywhere}
    @media(max-width:950px){#wrongNotebookBuilder .builder-split{grid-template-columns:1fr!important}}
    @media print{#printRoot.builder-previewing .builder-preview-page{columns:auto!important}#printRoot.builder-previewing .nayu-two-columns{columns:2!important;column-count:2!important;column-gap:8mm!important;column-fill:balance!important}}

    /* v1.10.8: 오답노트 필터 4개 한 줄, 오답 등록은 별도 메뉴 */
    #wrongNotebookBuilder .wn-controls-grid{grid-template-columns:repeat(4,minmax(0,1fr))!important;gap:8px 10px}
    #wrongNotebookBuilder #wnStudentAssignCard{display:none!important}
    #wrongNotebookBuilder .wn-controls-grid>div{min-width:0}
    #wrongNotebookBuilder .wn-controls-grid label{font-size:.82rem;margin-bottom:4px}
    #wrongNotebookBuilder .wn-controls-grid select{min-width:0;padding:8px 7px;font-size:.9rem}
    #wrongRegistration .wrong-registration-filters{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:10px}
    #wrongRegistration .wrong-registration-filters>div{min-width:0}
    #wrongRegistration .wrong-registration-filters select{min-width:0;padding:9px 8px}
    #wrongRegistration .wr-candidate-item{align-items:center}
    #wrongRegistration .wr-candidate-item input[type=checkbox]{width:18px;min-width:18px;flex:0 0 18px;margin:2px 5px 0 0}
    #wrongRegistration .wr-already{display:inline-block;margin-left:8px;color:#7b8794;font-weight:600}
    #wrongRegistration .wr-image-count{display:block;color:var(--muted,#667085);font-size:.78rem;margin-top:3px}
    @media(max-width:850px){#wrongNotebookBuilder .wn-controls-grid,#wrongRegistration .wrong-registration-filters{grid-template-columns:repeat(2,minmax(0,1fr))!important}}
    @media(max-width:520px){#wrongNotebookBuilder .wn-controls-grid,#wrongRegistration .wrong-registration-filters{grid-template-columns:1fr!important}}
  `;

  /* v1.10.8: 오답 등록 문제 선택 영역 클릭·체크 안정화 */
  style.textContent += `
    #wrongRegistration .wr-candidate-item{display:flex;align-items:center;gap:10px;min-height:48px;user-select:none}
    #wrongRegistration .wr-candidate-item input[type="checkbox"]{appearance:auto!important;opacity:1!important;position:static!important;pointer-events:auto!important;width:20px!important;height:20px!important;min-width:20px!important;max-width:20px!important;flex:0 0 20px!important;margin:0 4px 0 0!important;cursor:pointer;accent-color:var(--primary,#315efb)}
    #wrongRegistration .wr-candidate-item:not(:has(input:disabled)):hover{background:var(--surface-hover,#f4f7fb)}
    #wrongRegistration .wr-candidate-item .grow{min-width:0;pointer-events:none}
    #wrongRegistration .wr-candidate-item input:disabled{cursor:not-allowed;opacity:.55}
  `;
  document.head.appendChild(style);

  // v1.10.8: 별도 '오답 등록' 메뉴. 문제은행의 공통 문항을 선택 학생의 오답으로 연결합니다.
  let wrSelectedIds=new Set();
  const wrSourceOf=p=>p?.sourceType==='custom'?'custom':p?.sourceType==='assessment'?'assessment':'workbook';
  function wrIsAlreadyAssigned(studentId,p){
    return (db.wrongs||[]).some(w=>String(w.studentId)===String(studentId)&&(String(w.problemId??'')===String(p.id??'')||(
      !!(p.bookName&&(p.page||p.sourceNumber||p.number))&&String(w.subject||'')===String(p.subject||'')&&
      String(w.bookName||'')===String(p.bookName||'')&&String(w.page||'')===String(p.page||'')&&
      String(w.number||w.sourceNumber||'')===String(p.sourceNumber||p.number||'')
    )));
  }
  function renderAssignedWrongManagement(){
    const host=$('wrAssignedList');
    if(!host||!$('wrStudent'))return;
    const studentId=String($('wrStudent').value||'');
    if(!studentId){
      $('wrAssignedCount').textContent='0개 등록';
      host.innerHTML='<p class="hint">학생을 선택하면 등록된 오답이 표시됩니다.</p>';
      return;
    }
    const rows=(db.wrongs||[]).map((w,index)=>({w,index})).filter(x=>String(x.w.studentId||'')===studentId);
    $('wrAssignedCount').textContent=`${rows.length}개 등록`;
    host.innerHTML=rows.map(({w,index})=>{
      const p=(db.problems||[]).find(x=>String(x.id)===String(w.problemId??''))||{};
      const question=w.questionText||p.questionText||'이미지 문제';
      const images=w.images?.length?w.images:(w.image?[w.image]:(p.images?.length?p.images:(p.image?[p.image]:[])));
      const meta=[w.subject||p.subject,w.unit||p.unit,w.bookName||p.bookName,w.page?`${w.page}쪽`:p.page?`${p.page}쪽`:'',(w.number||w.sourceNumber||p.sourceNumber||p.number)?`${w.number||w.sourceNumber||p.sourceNumber||p.number}번`:'' ].filter(Boolean).join(' · ');
      const count=Math.max(1,Number(w.count)||1);
      return `<div class="item wr-assigned-row" data-wr-assigned-index="${index}"><span class="grow"><b>${escHtml(question)}</b><br><small>${escHtml(meta||'문제 정보 없음')} · 누적 오답 ${count}회</small>${images.length?`<small class="wr-image-count">이미지 ${images.length}개 포함</small>`:''}</span><div class="row" style="gap:6px;flex-wrap:nowrap"><button class="btn" type="button" data-wr-edit-index="${index}" aria-label="등록된 오답 수정">수정</button><button class="btn" type="button" data-wr-remove-index="${index}" aria-label="등록된 오답 삭제">삭제</button></div></div>`;
    }).join('')||'<p class="hint">이 학생에게 등록된 오답이 없습니다.</p>';
    host.onclick=(event)=>{
      const editButton=event.target.closest?.('[data-wr-edit-index]');
      const removeButton=event.target.closest?.('[data-wr-remove-index]');
      const actionButton=editButton||removeButton;
      if(!actionButton)return;
      const index=Number(actionButton.dataset.wrEditIndex??actionButton.dataset.wrRemoveIndex);
      const target=db.wrongs[index];
      if(!Number.isInteger(index)||!target||String(target.studentId||'')!==String($('wrStudent').value||''))return;
      if(editButton){if(typeof window.editWrongInfo==='function')window.editWrongInfo(target.id);else alert('오답 수정 기능을 불러오지 못했습니다.');return;}
      if(!removeButton)return;
      const p=(db.problems||[]).find(x=>String(x.id)===String(target.problemId??''))||{};
      const label=target.questionText||p.questionText||`${target.subject||p.subject||''} ${target.unit||p.unit||''} ${target.page||p.page||''}쪽 ${target.number||target.sourceNumber||p.number||''}번`;
      if(!confirm(`이 학생의 오답 목록에서 다음 문제를 삭제할까요?\n\n${label}\n\n공통 문제은행의 원본 문제는 삭제되지 않습니다.`))return;
      const backup=JSON.stringify(db.wrongs);
      db.wrongs.splice(index,1);
      if(!save()){
        db.wrongs=JSON.parse(backup);
        renderAssignedWrongManagement();
        return;
      }
      refresh();
      renderWrongRegistration();
      if(String($('wnStudent')?.value||'')===String(target.studentId))renderWrongList();
      if($('wrRegisterStatus'))$('wrRegisterStatus').textContent='선택한 학생의 오답 등록을 삭제했습니다. 문제은행 원본은 유지됩니다.';
    };
  }
  function wrFillFilters(){
    const subjectKeep=$('wrSubject').value,unitKeep=$('wrUnit').value;
    const subjects=[...new Set((db.problems||[]).map(p=>String(p.subject||'').trim()).filter(Boolean))].sort((a,b)=>a.localeCompare(b,'ko',{numeric:true}));
    $('wrSubject').innerHTML='<option value="">전체 과목</option>'+subjects.map(x=>`<option value="${escHtml(x)}">${escHtml(x)}</option>`).join('');
    if(subjects.includes(subjectKeep))$('wrSubject').value=subjectKeep;
    const units=[...new Set((db.problems||[]).filter(p=>!$('wrSubject').value||p.subject===$('wrSubject').value).map(p=>String(p.unit||'').trim()).filter(Boolean))].sort((a,b)=>a.localeCompare(b,'ko',{numeric:true}));
    $('wrUnit').innerHTML='<option value="">전체 단원</option>'+units.map(x=>`<option value="${escHtml(x)}">${escHtml(x)}</option>`).join('');
    if(units.includes(unitKeep))$('wrUnit').value=unitKeep;
  }
  function wrUpdateCount(){
    $('wrSelectedCount').textContent=`${wrSelectedIds.size}개 선택`;
    $('wrRegisterBtn').disabled=!$('wrStudent').value||wrSelectedIds.size===0;
  }
  function renderWrongRegistration(){
    if(!$('wrStudent'))return;
    const keepStudent=$('wrStudent').value;
    $('wrStudent').innerHTML='<option value="">학생 선택</option>'+db.students.map(st=>`<option value="${escHtml(st.id)}">${escHtml(st.name)}${st.grade?' · '+escHtml(st.grade):''}</option>`).join('');
    if(db.students.some(st=>st.id===keepStudent))$('wrStudent').value=keepStudent;
    wrFillFilters();
    const studentId=$('wrStudent').value,host=$('wrCandidateList');
    renderAssignedWrongManagement();
    if(!studentId){host.innerHTML='<p class="hint">학생을 선택하면 문제 목록이 표시됩니다.</p>';wrSelectedIds.clear();wrUpdateCount();return;}
    const term=($('wrSearch').value||'').trim().toLowerCase(),subject=$('wrSubject').value,unit=$('wrUnit').value,source=$('wrSource').value;
    const rows=(db.problems||[]).filter(p=>(!subject||p.subject===subject)&&(!unit||p.unit===unit)&&(!grade||pmEffectiveGrade(p)===grade)&&(source==='all'||wrSourceOf(p)===source)&&
      (!term||[p.subject,p.bookName,p.unit,p.page,p.number,p.sourceNumber,p.questionText,(p.choices||[]).join(' ')].join(' ').toLowerCase().includes(term)))
      .sort((a,b)=>(a.subject||'').localeCompare(b.subject||'','ko',{numeric:true})||(a.unit||'').localeCompare(b.unit||'','ko',{numeric:true})||(a.bookName||'').localeCompare(b.bookName||'','ko',{numeric:true})||Number(a.page||0)-Number(b.page||0)||String(a.sourceNumber||a.number||'').localeCompare(String(b.sourceNumber||b.number||''),'ko',{numeric:true}));
    const available=new Set(rows.map(p=>String(p.id)));
    wrSelectedIds=new Set([...wrSelectedIds].map(String).filter(id=>available.has(id)));
    host.innerHTML=rows.map(p=>{
      const already=wrIsAlreadyAssigned(studentId,p),images=p.images?.length?p.images:(p.image?[p.image]:[]),pid=String(p.id);
      const meta=[p.subject,p.unit,p.bookName,p.page?`${p.page}쪽`:'',p.sourceNumber||p.number?`${p.sourceNumber||p.number}번`:'' ].filter(Boolean).join(' · ');
      const existing=(db.wrongs||[]).find(w=>String(w.studentId)===String(studentId)&&(String(w.problemId??'')===String(p.id??'')||(
        !!(p.bookName&&(p.page||p.sourceNumber||p.number))&&String(w.subject||'')===String(p.subject||'')&&
        String(w.bookName||'')===String(p.bookName||'')&&String(w.page||'')===String(p.page||'')&&
        String(w.number||w.sourceNumber||'')===String(p.sourceNumber||p.number||'')
      )));
      const currentCount=Math.max(1,Number(existing?.count)||1);
      return `<label class="item wr-candidate-item" data-wr-row="${escHtml(pid)}" style="cursor:pointer"><input type="checkbox" data-wr-problem="${escHtml(pid)}" ${wrSelectedIds.has(pid)?'checked':''} aria-label="${escHtml(meta||'문제 선택')}"><span class="grow"><b>${escHtml(p.questionText||'이미지 문제')}</b><br><small>${escHtml(wrSourceOf(p)==='custom'?'직접 만든 문제':wrSourceOf(p)==='assessment'?'평가지에서 추출':'문제집에서 추출')} · ${escHtml(meta)}</small>${already?`<small class="wr-already">이미 등록됨 · 누적 오답 ${currentCount}회 (다시 체크하면 1회 추가)</small>`:''}${!p.questionText&&images.length?`<span class="wr-image-count">이미지 ${images.length}개 포함</span>`:''}</span></label>`;
    }).join('')||'<p class="hint">선택한 조건에 해당하는 문제가 없습니다. 과목·단원·출처 조건을 바꾸거나 문제 등록 메뉴에서 먼저 문제를 등록해 주세요.</p>';
    // Delegate checkbox changes from the list container so selection continues to work
    // after every filter/search re-render. Always compare IDs as strings because older
    // records may contain numeric IDs while HTML data attributes are strings.
    host.onchange=(event)=>{
      const cb=event.target.closest?.('[data-wr-problem]');
      if(!cb||cb.disabled)return;
      const id=String(cb.dataset.wrProblem);
      if(cb.checked)wrSelectedIds.add(id);else wrSelectedIds.delete(id);
      wrUpdateCount();
    };
    host.onclick=null; // The wrapping label provides the native, accessible checkbox click target.
    wrUpdateCount();
  }
  window.renderWrongRegistration=renderWrongRegistration;
  $('wrStudent')?.addEventListener('change',()=>{wrSelectedIds.clear();renderWrongRegistration();});
  ['wrSubject','wrUnit','wrSource'].forEach(id=>$(id)?.addEventListener('change',()=>{wrSelectedIds.clear();renderWrongRegistration();}));
  $('wrSearch')?.addEventListener('input',renderWrongRegistration);
  $('wrSearchBtn')?.addEventListener('click',renderWrongRegistration);
  $('wrSelectVisible')?.addEventListener('click',()=>{$('wrCandidateList').querySelectorAll('[data-wr-problem]:not(:disabled)').forEach(cb=>{cb.checked=true;wrSelectedIds.add(String(cb.dataset.wrProblem))});wrUpdateCount();});
  $('wrClearSelection')?.addEventListener('click',()=>{wrSelectedIds.clear();renderWrongRegistration();});
  $('wrRegisterBtn')?.addEventListener('click',()=>{
    const studentId=$('wrStudent').value,student=db.students.find(st=>st.id===studentId);
    if(!student)return alert('학생을 먼저 선택해 주세요.');
    const chosen=[...wrSelectedIds].map(id=>db.problems.find(p=>String(p.id)===String(id))).filter(Boolean);
    if(!chosen.length)return alert('오답으로 등록할 문제를 선택해 주세요.');
    const oldWrongs=JSON.stringify(db.wrongs);let added=0,incremented=0;
    for(const p of chosen){
      const existing=(db.wrongs||[]).find(w=>String(w.studentId)===String(studentId)&&(String(w.problemId??'')===String(p.id??'')||(
        !!(p.bookName&&(p.page||p.sourceNumber||p.number))&&String(w.subject||'')===String(p.subject||'')&&
        String(w.bookName||'')===String(p.bookName||'')&&String(w.page||'')===String(p.page||'')&&
        String(w.number||w.sourceNumber||'')===String(p.sourceNumber||p.number||'')
      )));
      if(existing){
        existing.count=Math.max(1,Number(existing.count)||1)+1;
        existing.lastWrongAt=Date.now();
        incremented++;
        continue;
      }
      const book=db.books.find(b=>b.id===p.bookId)||db.books.find(b=>b.subject===p.subject&&b.name===p.bookName);
      if(book&&p.unit&&typeof addUnitToBook==='function')addUnitToBook(book,p.unit);
      db.wrongs.push({id:uidSafe(),studentId,bookId:book?.id||p.bookId||'',subject:p.subject||'',bookName:p.bookName||'',unit:p.unit||'',page:p.page||'',number:p.sourceNumber||p.number||'',sourceNumber:p.sourceNumber||p.number||'',reason:'학생별 오답 등록',memo:'오답 등록 메뉴에서 문제은행과 연결',image:p.image||(p.images||[])[0]||'',images:p.images||[],questionText:p.questionText||'',questionType:p.questionType||'',choices:p.choices||[],answer:p.answer||'',explanation:p.explanation||'',sourceType:p.sourceType||'workbook',count:1,created:Date.now(),assignedDate:todayISO(),problemId:p.id});
      added++;
    }
    if(!save()){db.wrongs=JSON.parse(oldWrongs);return;}
    wrSelectedIds.clear();refresh();renderWrongRegistration();
    if($('wnStudent')?.value===studentId)renderWrongList();
    $('wrRegisterStatus').textContent=`${student.name} 학생: 신규 ${added}개 등록, 기존 문제 ${incremented}개 오답 횟수 추가`;
  });
  renderWrongRegistration();

  renderCustomQuestionPreview();
})();