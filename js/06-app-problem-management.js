
/* v1.12.7: 등록 문제 관리 미리보기의 주관식·서술형 답안 작성 공간 표시. 등록 문제 관리 페이지. 기존 문제은행 원본과 연결된 학생/평가지 기록을 함께 안전하게 관리합니다. */
(()=>{
  const $pm=id=>document.getElementById(id);
  if(!$pm('problemManagement')||typeof db==='undefined')return;
  let pmEditingId=null;
  let pmAssignSelectedIds=new Set();
  const pmEsc=value=>typeof esc==='function'?esc(value):String(value??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  const pmSource=p=>p?.sourceType==='custom'?'custom':p?.sourceType==='assessment'?'assessment':'workbook';
  const pmSourceLabel=source=>source==='custom'?'직접 만든 문제':source==='assessment'?'평가지에서 추출':'문제집에서 추출';
  const pmImages=p=>Array.isArray(p?.images)&&p.images.length?p.images:(p?.image?[p.image]:[]);
  const pmEffectiveGrade=p=>String(p.grade||((db.books||[]).find(b=>String(b.subject||'')===String(p.subject||'')&&String(b.name||'')===String(p.bookName||''))?.grade)||'').trim();
  // v1.15.21: only an explicit problemId is a link; metadata is search data, not linkage.
  function pmLinkedWrongRows(problem){
    return (db.wrongs||[]).filter(w=>!!w.problemId&&String(w.problemId)===String(problem.id));
  }
  function pmLinkedAssessments(problem){
    return (db.assessments||[]).flatMap(a=>(a.questions||[]).filter(q=>String(q.problemId??'')===String(problem.id??'')).map(q=>({assessment:a,question:q})));
  }
  function pmFillFilters(){
    const subjectKeep=$pm('pmSubject').value,unitKeep=$pm('pmUnit').value;
    const gradeKeep=$pm('pmGrade')?.value||'';
    const subjects=[...new Set((db.problems||[]).map(p=>String(p.subject||'').trim()).filter(Boolean))].sort((a,b)=>a.localeCompare(b,'ko',{numeric:true}));
    $pm('pmSubject').innerHTML='<option value="">전체 과목</option>'+subjects.map(x=>`<option value="${pmEsc(x)}">${pmEsc(x)}</option>`).join('');
    if(subjects.includes(subjectKeep))$pm('pmSubject').value=subjectKeep;
    const units=[...new Set((db.problems||[]).filter(p=>!$pm('pmSubject').value||p.subject===$pm('pmSubject').value).map(p=>String(p.unit||'').trim()).filter(Boolean))].sort((a,b)=>a.localeCompare(b,'ko',{numeric:true}));
    $pm('pmUnit').innerHTML='<option value="">전체 단원</option>'+units.map(x=>`<option value="${pmEsc(x)}">${pmEsc(x)}</option>`).join('');
    if(units.includes(unitKeep))$pm('pmUnit').value=unitKeep;
    const grades=[...new Set((db.problems||[]).map(pmEffectiveGrade).filter(Boolean))].sort((a,b)=>a.localeCompare(b,'ko',{numeric:true}));
    $pm('pmGrade').innerHTML='<option value="">전체 학년</option>'+grades.map(x=>`<option value="${pmEsc(x)}">${pmEsc(x)}</option>`).join('');
    if(grades.includes(gradeKeep))$pm('pmGrade').value=gradeKeep;
  }
  function pmUpdateAssignControls(){
    const count=$pm('pmAssignSelectedCount'),button=$pm('pmAssignRegisterBtn');
    if(count)count.textContent=`${pmAssignSelectedIds.size}개 선택`;
    if(button)button.disabled=!$pm('pmAssignStudent')?.value||pmAssignSelectedIds.size===0;
    const delButton=$pm('pmDeleteSelected');
    if(delButton){const n=pmVisibleSelectedIds().length;delButton.disabled=n===0;delButton.textContent=n?`선택 삭제 (${n}개)`:'선택 삭제'}
  }
  // 지금 화면 목록에 보이는 문제 중 체크된 것만 (필터로 숨겨진 선택 항목은 삭제 대상에서 제외)
  function pmVisibleSelectedIds(){
    const list=$pm('pmProblemList');if(!list)return [];
    return [...list.querySelectorAll('[data-pm-assign]')].map(cb=>String(cb.dataset.pmAssign)).filter(id=>pmAssignSelectedIds.has(id));
  }
  function pmRender(){
    if(!$pm('pmProblemList'))return;
    pmFillFilters();
    const subject=$pm('pmSubject').value,unit=$pm('pmUnit').value,source=$pm('pmSource').value,term=($pm('pmSearch').value||'').trim().toLocaleLowerCase('ko');
    const grade=$pm('pmGrade')?.value||'',sortMode=$pm('pmSort')?.value||'default';
    const allProblems=db.problems||[], allWrongs=db.wrongs||[], allAssessments=db.assessments||[];
    const baseCompare=(a,b)=>(a.subject||'').localeCompare(b.subject||'','ko',{numeric:true})||(a.unit||'').localeCompare(b.unit||'','ko',{numeric:true})||(a.bookName||'').localeCompare(b.bookName||'','ko',{numeric:true})||Number(a.page||0)-Number(b.page||0)||String(a.sourceNumber||a.number||'').localeCompare(String(b.sourceNumber||b.number||''),'ko',{numeric:true});
    const keyParts=(p)=>[p.subject,p.bookName,pmEffectiveGrade(p),p.page,p.sourceNumber||p.number].map(v=>String(v||'').trim().toLocaleLowerCase('ko'));
    const makeKey=(parts)=>parts.join('||');
    const duplicateMap=new Map();
    allProblems.forEach(p=>{const k=makeKey(keyParts(p));duplicateMap.set(k,(duplicateMap.get(k)||0)+1)});
    const wrongById=new Map(),wrongByFallback=new Map();
    allWrongs.forEach(w=>{
      if(w.problemId!=null){const k=String(w.problemId);if(!wrongById.has(k))wrongById.set(k,[]);wrongById.get(k).push(w)}
      const k=[w.subject,w.bookName,w.page,w.number||w.sourceNumber].map(v=>String(v||'')).join('||');if(!wrongByFallback.has(k))wrongByFallback.set(k,[]);wrongByFallback.get(k).push(w);
    });
    const assessmentByProblemId=new Map();
    allAssessments.forEach(a=>(a.questions||[]).forEach(q=>{const k=String(q.problemId??'');if(!k)return;if(!assessmentByProblemId.has(k))assessmentByProblemId.set(k,[]);assessmentByProblemId.get(k).push({assessment:a,question:q})}));
    const linkedWrongs=p=>{const idRows=wrongById.get(String(p.id??''))||[];if(idRows.length)return idRows;const fallbackKey=[p.subject,p.bookName,p.page,p.sourceNumber||p.number].map(v=>String(v||'')).join('||');return (wrongByFallback.get(fallbackKey)||[]).filter(w=>String(w.problemId??'')!==String(p.id??''));};
    const wrongTotalFor=wrongs=>wrongs.reduce((sum,w)=>sum+Math.max(1,Number(w.count)||1),0);
    const rows=allProblems.filter(p=>(!subject||p.subject===subject)&&(!unit||p.unit===unit)&&(source==='all'||pmSource(p)===source)&&(!grade||pmEffectiveGrade(p)===grade)&&(!term||[p.subject,p.bookName,p.unit,p.page,p.number,p.sourceNumber,p.questionText,p.answer,p.explanation,(p.choices||[]).join(' ')].join(' ').toLocaleLowerCase('ko').includes(term)));
    if(sortMode!=='default')rows.sort((a,b)=>{const wa=wrongTotalFor(linkedWrongs(a)),wb=wrongTotalFor(linkedWrongs(b));return (sortMode==='wrongDesc'?wb-wa:wa-wb)||baseCompare(a,b)});else rows.sort(baseCompare);
    $pm('pmCount').textContent=`등록된 문제 ${rows.length}개`;
    let linkedTotal=0;
    const rendered=rows.map(p=>{
      const wrongs=linkedWrongs(p);linkedTotal+=wrongs.length;
      const studentNames=[...new Set(wrongs.map(w=>db.students.find(st=>String(st.id)===String(w.studentId))?.name).filter(Boolean))];
      const assessments=assessmentByProblemId.get(String(p.id??''))||[],images=pmImages(p),sourceType=pmSource(p);
      const meta=[p.subject||'과목 미입력',pmEffectiveGrade(p)||'학년 미입력',p.unit||'단원 미입력',pmSourceLabel(sourceType),p.bookName||'교재명 없음',p.page?`${p.page}쪽`:'',p.sourceNumber||p.number?`${p.sourceNumber||p.number}번`:'' ,p.questionType==='choice'?`객관식 ${p.choiceCount||p.choices?.length||0}지`:p.questionType==='short'?'주관식':p.questionType==='essay'?'서술형':'이미지 문항'].filter(Boolean).join(' · ');
      const snippet=(p.questionText||'').trim(),duplicateCount=duplicateMap.get(makeKey(keyParts(p)))||1,wt=wrongTotalFor(wrongs);
      return `<div class="item pm-problem-row" data-pm-problem="${pmEsc(p.id)}"><input type="checkbox" data-pm-assign="${pmEsc(p.id)}" ${pmAssignSelectedIds.has(String(p.id))?'checked':''} aria-label="학생에게 오답 등록할 문제 선택">${images[0]?`<img class="pm-thumb" src="${images[0]}" alt="문제 이미지">`:''}<div class="pm-problem-copy"><div class="pm-problem-title">${pmEsc(snippet||'이미지 문제')}</div><small class="pm-problem-meta">${pmEsc(meta)}${duplicateCount>1?` · <strong style="color:#b45309">동일 출처 중복 ${duplicateCount}개</strong>`:''}${images.length?` · 이미지 ${images.length}개`:''}</small><small class="pm-linked">오답 누적 ${wt}회 · 학생 연결 ${wrongs.length}건${studentNames.length?` (${pmEsc(studentNames.join(', '))})`:''} · 평가지 ${assessments.length}건</small></div><div class="pm-actions"><button class="smallbtn" type="button" data-pm-edit="${pmEsc(p.id)}">수정</button><button class="smallbtn danger" type="button" data-pm-delete="${pmEsc(p.id)}">삭제</button></div></div>`;
    }).join('');
    $pm('pmLinkedSummary').textContent=`학생 오답 연결 ${linkedTotal}건 · 전체 문제은행 ${allProblems.length}개`;
    $pm('pmProblemList').innerHTML=rendered||'<p class="hint">선택한 조건에 해당하는 문제가 없습니다.</p>';
    pmAssignSelectedIds=new Set([...pmAssignSelectedIds].filter(id=>allProblems.some(p=>String(p.id)===id)));
    const studentSelect=$pm('pmAssignStudent');if(studentSelect){const keep=studentSelect.value;studentSelect.innerHTML='<option value="">학생 선택</option>'+db.students.map(st=>`<option value="${pmEsc(st.id)}">${pmEsc(st.name)}${st.grade?' · '+pmEsc(st.grade):''}</option>`).join('');if(db.students.some(st=>String(st.id)===String(keep)))studentSelect.value=keep;}
    pmUpdateAssignControls();
  }
  function pmUpdateSourceFields(renderType=true){
    const source=$pm('pmEditSource').value;
    const custom=source==='custom';
    const fields=$pm('pmEditCustomFields');
    const imageFields=$pm('pmEditImageSourceFields');
    if(fields)fields.style.display=custom?'block':'none';
    if(imageFields)imageFields.style.display=custom?'none':'grid';
    const note=$pm('pmEditSourceNote');
    if(note)note.textContent=custom?'직접 만든 문제는 문제 내용을 입력하고, 문제 유형·정답·해설을 아래에서 수정합니다.':'문제집·평가지에서 가져온 문제는 페이지와 문제 번호를 입력하고, 객관식/주관식 유형과 정답·해설도 구분해 관리합니다.';
    pmUpdateCustomEditType(renderType);
  }
  function pmUpdateCustomEditType(renderFields=true){
    const choice=$pm('pmEditType').value==='choice',custom=$pm('pmEditSource').value==='custom';
    $pm('pmEditChoiceCountWrap').style.display=choice&&custom?'block':'none';
    $pm('pmEditChoicesWrap').style.display=choice?'block':'none';
    $pm('pmEditWrittenAnswerWrap').style.display=choice?'none':'block';
    const label=$pm('pmEditChoicesWrap')?.querySelector('label');
    if(label)label.textContent=custom?'보기 내용 및 정답 선택':'정답 번호 선택';
    if(choice&&renderFields)pmRenderEditChoiceFields(true);
  }
  function pmRenderEditChoiceFields(preserve=true){
    const host=$pm('pmEditChoicesFields');if(!host)return;
    const custom=$pm('pmEditSource').value==='custom';
    const old=[...host.querySelectorAll('input[type="text"]')].map(x=>x.value);
    // 새 문제를 열 때는 이전 문제의 DOM 체크 상태를 절대 재사용하지 않습니다.
    const checked=preserve?host.querySelector('.pm-edit-choice-correct input:checked')?.dataset.index:undefined;
    const choices=(preserve&&old.length?old:(pmEditLoadedChoices||[]));
    host.classList.toggle('pm-edit-choices-number-only',!custom);
    const count=custom?Math.max(2,Math.min(5,Number($pm('pmEditChoiceCount').value)||5)):5;
    const symbols=['①','②','③','④','⑤'];
    host.innerHTML=Array.from({length:count},(_,i)=>`<div class="pm-edit-choice-row"><span class="pm-edit-choice-number">${symbols[i]}</span>${custom?`<input type="text" data-choice-index="${i}" placeholder="${i+1}번 보기 내용을 입력하세요" value="${pmEsc(choices[i]||'')}">`:''}<label class="pm-edit-choice-correct"><input type="checkbox" class="pm-edit-correct-check" data-index="${i}" ${String(i)===String(checked??pmEditCorrectIndex)?'checked':''}> 정답</label></div>`).join('');
    host.querySelectorAll('.pm-edit-correct-check').forEach(box=>box.addEventListener('change',()=>{if(box.checked)host.querySelectorAll('.pm-edit-correct-check').forEach(other=>{if(other!==box)other.checked=false});pmEditCorrectIndex=box.checked?Number(box.dataset.index):-1;}));
    host.querySelectorAll('input[type="text"]').forEach(input=>input.addEventListener('input',()=>{const p=(db.problems||[]).find(x=>String(x.id)===String(pmEditingId));if(p)pmRenderEditPreview(p)}));
    pmEditCorrectIndex=host.querySelector('.pm-edit-correct-check:checked')?Number(host.querySelector('.pm-edit-correct-check:checked').dataset.index):-1;
  }
  function pmGetEditChoices(){return [...$pm('pmEditChoicesFields').querySelectorAll('input[type="text"]')].map(x=>x.value.trim());}
  let pmEditLoadedChoices=[];
  let pmEditCorrectIndex=-1;
  function pmOpenEdit(id){
    const p=(db.problems||[]).find(x=>String(x.id)===String(id));if(!p)return;
    pmEditingId=p.id;pmEditPreviewImagesOverride=null;
    $pm('pmEditSubject').value=p.subject||'';$pm('pmEditSource').value=pmSource(p);$pm('pmEditBook').value=p.bookName||'';$pm('pmEditUnit').value=p.unit||'';$pm('pmEditPage').value=p.page??'';$pm('pmEditNumber').value=p.sourceNumber||p.number||'';$pm('pmEditType').value=['choice','short','essay'].includes(p.questionType)?p.questionType:'choice';$pm('pmEditQuestion').value=p.questionText||'';$pm('pmEditAnswer').value=p.answer||'';$pm('pmEditExplanation').value=p.explanation||'';$pm('pmEditImages').value='';
    pmEditLoadedChoices=Array.isArray(p.choices)?[...p.choices]:[];
    $pm('pmEditChoiceCount').value=String(Math.max(2,Math.min(5,Number(p.choiceCount)||pmEditLoadedChoices.length||5)));
    const hasSavedCorrect=p.correctChoiceIndex!==undefined&&p.correctChoiceIndex!==null&&String(p.correctChoiceIndex).trim()!=='';
    const savedCorrect=hasSavedCorrect&&Number.isInteger(Number(p.correctChoiceIndex))&&Number(p.correctChoiceIndex)>=0&&Number(p.correctChoiceIndex)<=4?Number(p.correctChoiceIndex):-1;
    const answerText=String(p.answer||'').trim();
    const symbolIndex=['①','②','③','④','⑤'].indexOf(answerText);
    pmEditCorrectIndex=savedCorrect>=0?savedCorrect:(symbolIndex>=0?symbolIndex:pmEditLoadedChoices.findIndex(v=>String(v).trim()===answerText));
    pmUpdateSourceFields(false);pmUpdateCustomEditType(false);pmRenderEditChoiceFields(false);pmRenderEditPreview(p);
    const dialog=$pm('editBankProblemDialog');if(typeof dialog.showModal==='function')dialog.showModal();else dialog.setAttribute('open','');
  }
  let pmEditPreviewImagesOverride=null;
  function pmRenderEditPreview(original){
    const host=$pm('pmEditProblemPreview');if(!host||!original)return;
    const images=pmEditPreviewImagesOverride||pmImages(original);
    const subject=$pm('pmEditSubject').value.trim()||'과목 미입력';
    const unit=$pm('pmEditUnit').value.trim()||'단원 미입력';
    const book=$pm('pmEditBook').value.trim();
    const page=$pm('pmEditPage').value.trim();
    const number=$pm('pmEditNumber').value.trim();
    const source=$pm('pmEditSource').value;
    const isCustom=source==='custom';
    const type=$pm('pmEditType').value;
    const question=isCustom?$pm('pmEditQuestion').value.trim():'';
    const choices=isCustom&&type==='choice'?pmGetEditChoices().filter(Boolean):[];
    const imageHtml=images.length?`<div class="pm-edit-preview-images">${images.map((src,i)=>`<img src="${src}" alt="문제 이미지 ${i+1}">`).join('')}</div>`:'';
    const questionHtml=question?`<div class="pm-edit-preview-question">${pmEsc(question)}</div>`:'';
    const choicesHtml=isCustom&&type==='choice'&&choices.length?`<div class="pm-edit-preview-choices">${choices.map((choice,i)=>`<div class="pm-edit-preview-choice">${['①','②','③','④','⑤'][i]} ${pmEsc(choice)}</div>`).join('')}</div>`:'';
    // 등록 문제 수정 미리보기에도 실제 학습지에 인쇄될 주관식·서술형 답안 공간을 표시합니다.
    const answerSpaceHtml=isCustom&&type==='short'?`<div class="problem-answer-space"><div class="problem-answer-row"><span class="problem-answer-label">답 :</span><span class="problem-answer-blank"></span></div></div>`:isCustom&&type==='essay'?`<div class="problem-answer-space problem-essay-space"><div class="problem-answer-row"><span class="problem-answer-label">풀이 :</span><span class="problem-answer-blank"></span></div><div class="problem-answer-blank problem-answer-full"></div><div class="problem-answer-blank problem-answer-full"></div><div class="problem-answer-blank problem-answer-full"></div><div class="problem-answer-row problem-final-answer"><span class="problem-answer-label">답 :</span><span class="problem-answer-blank"></span></div></div>`:'';
    host.innerHTML=`<div class="pm-edit-preview-meta">${pmEsc(subject)} · ${pmEsc(unit)}${book?' · '+pmEsc(book):''}${!isCustom&&page?' · '+pmEsc(page)+'쪽':''}${!isCustom&&number?' · '+pmEsc(number)+'번':''}</div>${imageHtml}${questionHtml}${choicesHtml}${answerSpaceHtml}${!imageHtml&&!questionHtml&&!choicesHtml&&!answerSpaceHtml?'<div class="pm-edit-preview-empty">문제 이미지나 내용을 입력하면 여기에 미리보기가 표시됩니다.</div>':''}`;
  }
  function pmCloseEdit(){const d=$pm('editBankProblemDialog');if(d.close)d.close();else d.removeAttribute('open');pmEditingId=null;pmEditPreviewImagesOverride=null;}
  function pmReadFiles(files){return Promise.all([...files].map(file=>new Promise((resolve,reject)=>{const reader=new FileReader();reader.onload=()=>resolve(String(reader.result));reader.onerror=()=>reject(reader.error||new Error('이미지를 읽지 못했습니다.'));reader.readAsDataURL(file)})));}
  function pmSyncLinkedSnapshots(p,wrongRows=null,assessmentRows=null){
    const fields=['subject','bookId','bookName','unit','page','number','sourceNumber','questionText','questionType','choices','choiceCount','correctChoiceIndex','answer','explanation','image','images','sourceType','sourceLabel'];
    for(const w of (wrongRows||pmLinkedWrongRows(p))){for(const key of fields){if(p[key]!==undefined)w[key]=Array.isArray(p[key])?[...p[key]]:p[key]} }
    for(const item of (assessmentRows||pmLinkedAssessments(p))){const q=item.question||item;for(const key of fields){if(p[key]!==undefined)q[key]=Array.isArray(p[key])?[...p[key]]:p[key]} }
  }
  $pm('pmProblemList').addEventListener('click',event=>{
    const edit=event.target.closest('[data-pm-edit]'),del=event.target.closest('[data-pm-delete]');
    if(edit){pmOpenEdit(edit.dataset.pmEdit);return;}
    if(del){const p=(db.problems||[]).find(x=>String(x.id)===String(del.dataset.pmDelete));if(!p)return;
      const linked=pmLinkedWrongRows(p),assessments=pmLinkedAssessments(p),label=p.questionText||`${p.subject||''} ${p.unit||''} ${p.page||''}쪽 ${p.sourceNumber||p.number||''}번`;
      const message=`문제은행에서 이 문제를 삭제할까요?

${label}

학생 오답 연결: ${linked.length}건
평가지 연결: ${assessments.length}건

삭제 후에도 이미 학생에게 등록된 오답과 저장된 평가지 기록은 별도로 보존됩니다.`;
      if(!confirm(message))return;
      const old=JSON.stringify(db.problems),oldWrongs=JSON.stringify(db.wrongs),oldAssessments=JSON.stringify(db.assessments);
      // 연결된 학생 오답과 평가지가 문제은행 원본을 참조하지 않아도 되도록 현재 문제 정보를 스냅샷으로 남깁니다.
      pmSyncLinkedSnapshots(p);
      db.problems=db.problems.filter(x=>String(x.id)!==String(p.id));
      if(!save()){db.problems=JSON.parse(old);db.wrongs=JSON.parse(oldWrongs);db.assessments=JSON.parse(oldAssessments);return;}
      if(typeof refresh==='function')refresh();pmRender();
    }
  });
  $pm('pmSubject').addEventListener('change',()=>{$pm('pmUnit').value='';pmRender()});
  $pm('pmGrade')?.addEventListener('change',pmRender);
  ['pmUnit','pmSource','pmSort'].forEach(id=>$pm(id).addEventListener('change',pmRender));
  $pm('pmSearch').addEventListener('input',pmRender);
  $pm('pmSearch').addEventListener('keydown',e=>{if(e.key==='Enter'){e.preventDefault();pmRender()}});
  $pm('closeEditBankProblem').addEventListener('click',pmCloseEdit);$pm('cancelEditBankProblem').addEventListener('click',pmCloseEdit);
  $pm('editBankProblemDialog').addEventListener('click',e=>{if(e.target===$pm('editBankProblemDialog'))pmCloseEdit()});
  ['pmEditSubject','pmEditSource','pmEditBook','pmEditUnit','pmEditPage','pmEditNumber','pmEditQuestion','pmEditAnswer','pmEditExplanation'].forEach(id=>$pm(id).addEventListener('input',()=>{const p=(db.problems||[]).find(x=>String(x.id)===String(pmEditingId));if(p)pmRenderEditPreview(p)}));
  $pm('pmEditSource').addEventListener('change',()=>{pmUpdateSourceFields();const p=(db.problems||[]).find(x=>String(x.id)===String(pmEditingId));if(p)pmRenderEditPreview(p)});
  $pm('pmEditType').addEventListener('change',()=>{pmUpdateCustomEditType();const p=(db.problems||[]).find(x=>String(x.id)===String(pmEditingId));if(p)pmRenderEditPreview(p)});
  $pm('pmEditChoiceCount').addEventListener('change',()=>pmRenderEditChoiceFields(true));
  $pm('pmEditImages').addEventListener('change',async()=>{const p=(db.problems||[]).find(x=>String(x.id)===String(pmEditingId));if(!p)return;if(!$pm('pmEditImages').files?.length){pmEditPreviewImagesOverride=null;pmRenderEditPreview(p);return}try{pmEditPreviewImagesOverride=await pmReadFiles($pm('pmEditImages').files);pmRenderEditPreview(p)}catch(err){alert('이미지를 미리 볼 수 없습니다: '+err.message)}});
  $pm('editBankProblemForm').addEventListener('submit',async e=>{
    e.preventDefault();const p=(db.problems||[]).find(x=>String(x.id)===String(pmEditingId));if(!p)return;
    const subject=$pm('pmEditSubject').value.trim(),unit=$pm('pmEditUnit').value.trim();if(!subject)return alert('과목을 입력해 주세요.');if(!unit)return alert('단원을 입력해 주세요.');
    let images=pmImages(p);if($pm('pmEditImages').files?.length){try{images=await pmReadFiles($pm('pmEditImages').files)}catch(err){alert('이미지를 읽지 못했습니다: '+err.message);return}}
    const sourceType=$pm('pmEditSource').value,bookName=$pm('pmEditBook').value.trim(),isCustom=sourceType==='custom',number=isCustom?'':$pm('pmEditNumber').value.trim(),type=$pm('pmEditType').value,choices=type==='choice'?pmGetEditChoices():[];
    if(!isCustom&&(!$pm('pmEditPage').value.trim()||!number))return alert('문제집·평가지에서 가져온 문제는 페이지와 문제 번호를 입력해 주세요.');
    if(type==='choice'){if(isCustom&&choices.some(x=>!x))return alert('보기 개수만큼 모든 보기를 입력해 주세요.');if(pmEditCorrectIndex<0||pmEditCorrectIndex>=5)return alert('정답 번호를 하나 선택해 주세요.');}
    if(sourceType==='workbook'&&bookName){const duplicate=(db.problems||[]).find(x=>String(x.id)!==String(p.id)&&x.sourceType==='workbook'&&x.subject===subject&&x.bookName===bookName&&String(x.page||'')===String($pm('pmEditPage').value.trim())&&String(x.sourceNumber||x.number||'')===number);if(duplicate)return alert('같은 과목·교재·페이지·문제 번호로 등록된 문제가 이미 있습니다. 중복 정보를 확인해 주세요.');}
    const linkedWrongRecords=pmLinkedWrongRows(p),linkedAssessmentRecords=pmLinkedAssessments(p);
    const old=JSON.stringify(db.problems),oldWrongs=JSON.stringify(db.wrongs),oldAssessments=JSON.stringify(db.assessments);
    const matchedBook=(db.books||[]).find(b=>b.subject===subject&&b.name===bookName);
    const answer=type==='choice'?(isCustom?choices[pmEditCorrectIndex]:['①','②','③','④','⑤'][pmEditCorrectIndex]):$pm('pmEditAnswer').value.trim();
    const explanation=$pm('pmEditExplanation').value.trim();
    Object.assign(p,{subject,sourceType,sourceLabel:pmSourceLabel(sourceType),bookName,bookId:matchedBook?.id||'',unit,page:isCustom?'':$pm('pmEditPage').value.trim(),number,sourceNumber:number,questionType:type,questionText:isCustom?$pm('pmEditQuestion').value.trim():'',choices:isCustom?choices:[],choiceCount:type==='choice'&&isCustom?choices.length:0,correctChoiceIndex:type==='choice'?pmEditCorrectIndex:-1,answer,explanation,images,image:images[0]||''});
    pmSyncLinkedSnapshots(p,[],linkedAssessmentRecords);
    if(!save()){db.problems=JSON.parse(old);db.wrongs=JSON.parse(oldWrongs);db.assessments=JSON.parse(oldAssessments);return;}
    pmCloseEdit();if(typeof refresh==='function')refresh();pmRender();
  });
  // 등록 문제 관리 화면에서 학생 오답 연결을 통합 처리합니다.
  const pmHost=$pm('pmProblemList');
  pmHost?.addEventListener('change',e=>{const cb=e.target.closest('[data-pm-assign]');if(!cb)return;const id=String(cb.dataset.pmAssign);if(cb.checked)pmAssignSelectedIds.add(id);else pmAssignSelectedIds.delete(id);pmUpdateAssignControls();});
  $pm('pmAssignStudent')?.addEventListener('change',pmUpdateAssignControls);
  $pm('pmSelectVisible')?.addEventListener('click',()=>{pmHost?.querySelectorAll('[data-pm-assign]').forEach(cb=>{cb.checked=true;pmAssignSelectedIds.add(String(cb.dataset.pmAssign));});pmUpdateAssignControls();});
  $pm('pmClearSelection')?.addEventListener('click',()=>{pmAssignSelectedIds.clear();pmRender();});
  // v1.17.1: 선택 삭제. 개별 삭제와 같은 방식(연결된 오답·평가지는 현재 문제 정보를 스냅샷으로 남기고 보존)으로 여러 문제를 한 번에 삭제합니다.
  $pm('pmDeleteSelected')?.addEventListener('click',()=>{
    const ids=pmVisibleSelectedIds();
    const targets=ids.map(id=>(db.problems||[]).find(p=>String(p.id)===id)).filter(Boolean);
    if(!targets.length)return alert('삭제할 문제를 체크해 주세요.');
    const hidden=pmAssignSelectedIds.size-ids.length;
    const linkedWrongs=targets.reduce((n,p)=>n+pmLinkedWrongRows(p).length,0),linkedAssessments=targets.reduce((n,p)=>n+pmLinkedAssessments(p).length,0);
    const message=`선택한 문제 ${targets.length}개를 문제은행에서 삭제할까요?\n\n학생 오답 연결: ${linkedWrongs}건\n평가지 연결: ${linkedAssessments}건\n\n삭제 후에도 이미 학생에게 등록된 오답과 저장된 평가지 기록은 별도로 보존됩니다.`+(hidden>0?`\n\n※ 현재 조건에 보이지 않는 선택 ${hidden}개는 삭제되지 않습니다.`:'')+'\n\n이 작업은 되돌릴 수 없습니다.';
    if(!confirm(message))return;
    const old=JSON.stringify(db.problems),oldWrongs=JSON.stringify(db.wrongs),oldAssessments=JSON.stringify(db.assessments);
    for(const p of targets)pmSyncLinkedSnapshots(p);
    const removeIds=new Set(targets.map(p=>String(p.id)));
    db.problems=db.problems.filter(x=>!removeIds.has(String(x.id)));
    if(!save()){db.problems=JSON.parse(old);db.wrongs=JSON.parse(oldWrongs);db.assessments=JSON.parse(oldAssessments);return;}
    for(const id of removeIds)pmAssignSelectedIds.delete(id);
    if(typeof refresh==='function')refresh();pmRender();
  });
  // ===== v1.17.2: 중복 문제 정리 (자동 복제본 찾기 → 미리보기 → 선택 삭제) =====
  // 삭제 후보 판단은 js/problem-duplicates.js (오답·평가지·오답노트에서 쓰는 문제는 절대 포함하지 않음)
  const pmDupEsc=v=>String(v==null?'':v).replace(/[&<>"']/g,ch=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[ch]));
  let pmDupGroups=[];
  function pmDupCheckedGroups(){
    const panel=$pm('pmDupPanel');if(!panel)return [];
    return [...panel.querySelectorAll('[data-dup-index]')].filter(cb=>cb.checked).map(cb=>pmDupGroups[Number(cb.dataset.dupIndex)]).filter(Boolean);
  }
  function pmDupUpdateButton(){
    const panel=$pm('pmDupPanel');if(!panel)return;
    const n=pmDupCheckedGroups().reduce((sum,g)=>sum+g.remove.length,0),btn=panel.querySelector('#pmDupRun');
    if(btn){btn.disabled=n===0;btn.textContent=n?`선택한 그룹 정리 (${n}개 삭제)`:'정리할 그룹을 선택하세요'}
  }
  function pmDupScan(message){
    const panel=$pm('pmDupPanel');if(!panel)return;
    const result=window.NayuniDuplicates.findDuplicateGroups(db);
    pmDupGroups=result.groups;
    panel.style.display='block';
    const thumb=(p,color,title)=>p&&p.image?`<img src="${pmDupEsc(p.image)}" title="${title}" loading="lazy" style="height:44px;max-width:120px;object-fit:contain;border:2px solid ${color};border-radius:6px;background:#fff"/>`:'';
    const note=result.usedAutoCopies?`<p class="hint" style="margin:4px 0">오답·평가지에서 사용 중이라 보존되는 복제본 모양 문제: ${result.usedAutoCopies}개</p>`:'';
    if(!pmDupGroups.length){
      panel.innerHTML=`<h3 style="margin-top:0">중복 문제 정리</h3>${message?`<p><strong>${pmDupEsc(message)}</strong></p>`:''}<p class="hint">정리할 자동 복제본이 없습니다.</p>${note}<div class="row"><button class="btn" id="pmDupClose" type="button">닫기</button></div>`;
    }else{
      const rows=pmDupGroups.map((g,i)=>{
        const s=g.sample||{};
        const title=`${pmDupEsc(s.bookName||'교재 없음')} · ${pmDupEsc(s.page?('p.'+s.page):'쪽 없음')} · ${pmDupEsc(s.sourceNumber||s.number||'?')}번`;
        const keepNote=g.keep.some(p=>String(p.answer||'').trim())?'정답 있는 원본 유지':(g.keep.length?'사용 중/대표 문제 유지':'');
        return `<label style="display:flex;gap:10px;align-items:center;padding:6px 4px;border-bottom:1px solid #eee"><input type="checkbox" data-dup-index="${i}" checked/><span style="flex:1;min-width:0"><strong>${title}</strong><br><span class="hint">삭제 ${g.remove.length}개 · 유지 ${g.keep.length}개${keepNote?` (${keepNote})`:''}</span></span>${thumb(g.keep[0],'#2e8b57','유지될 문제')}${thumb(g.remove[0],'#c44','삭제될 문제')}</label>`;
      }).join('');
      panel.innerHTML=`<h3 style="margin-top:0">중복 문제 정리</h3>${message?`<p><strong>${pmDupEsc(message)}</strong></p>`:''}
<p>같은 문제가 <strong>${pmDupGroups.length}그룹</strong>에서 중복 등록되어 있습니다. 삭제 후보 <strong>${result.totalRemovable}개</strong> (정리 후 문제 ${(db.problems||[]).length-result.totalRemovable}개).</p>
<p class="hint" style="margin:4px 0">삭제 대상은 교재·정답 정보 없이 오답 기록에서 자동으로 만들어진 복제본 중, 학생 오답·평가지·오답노트에서 쓰이지 않는 것만입니다. 초록 테두리 이미지는 유지, 빨간 테두리 이미지는 삭제될 문제입니다.</p>${note}
<div class="row" style="margin:6px 0"><button class="btn" id="pmDupAll" type="button">전체 선택</button><button class="btn" id="pmDupNone" type="button">전체 해제</button></div>
<div style="max-height:340px;overflow:auto;border:1px solid #e3e3e3;border-radius:8px;padding:2px 8px">${rows}</div>
<div class="row" style="margin-top:10px"><button class="btn danger" id="pmDupRun" type="button">선택한 그룹 정리</button><button class="btn" id="pmDupClose" type="button">닫기</button></div>`;
      pmDupUpdateButton();
    }
  }
  function pmDupRun(){
    const checked=pmDupCheckedGroups();
    if(!checked.length)return;
    // 확인 직전에 다시 계산해서, 화면을 열어 둔 사이 바뀐 내용이 있어도 지금 기준으로만 삭제
    const fresh=window.NayuniDuplicates.findDuplicateGroups(db);
    const keys=new Set(checked.map(g=>g.key));
    const targets=fresh.groups.filter(g=>keys.has(g.key));
    const removeIds=new Set(targets.flatMap(g=>g.remove.map(p=>String(p.id))));
    if(!removeIds.size)return pmDupScan('삭제할 항목이 없습니다.');
    if(!confirm(`중복 문제 ${removeIds.size}개를 삭제할까요? (${targets.length}그룹)\n\n오답·평가지·오답노트에서 사용 중인 문제와 정답이 있는 원본은 삭제되지 않습니다.\n삭제 전에 현재 상태가 자동으로 백업됩니다.\n\n이 작업은 되돌릴 수 없습니다.`))return;
    if(window.desktopStore&&typeof window.desktopStore.snapshotNow==='function'){
      const snap=window.desktopStore.snapshotNow('before-duplicate-cleanup');
      if(!snap||!snap.ok)return alert('삭제 전 백업을 만들지 못해 정리를 중단했습니다. 데이터는 변경되지 않았습니다.\n'+((snap&&snap.error)||''));
    }
    const old=JSON.stringify(db.problems);
    db.problems=db.problems.filter(p=>!removeIds.has(String(p.id)));
    if(!save()){db.problems=JSON.parse(old);return;}
    for(const id of removeIds)pmAssignSelectedIds.delete(id);
    if(typeof refresh==='function')refresh();pmRender();
    pmDupScan(`중복 문제 ${removeIds.size}개를 삭제했습니다.`);
  }
  $pm('pmFindDuplicates')?.addEventListener('click',()=>pmDupScan(''));
  $pm('pmDupPanel')?.addEventListener('click',e=>{
    const id=e.target&&e.target.id;
    if(id==='pmDupClose')$pm('pmDupPanel').style.display='none';
    else if(id==='pmDupAll'){$pm('pmDupPanel').querySelectorAll('[data-dup-index]').forEach(cb=>cb.checked=true);pmDupUpdateButton()}
    else if(id==='pmDupNone'){$pm('pmDupPanel').querySelectorAll('[data-dup-index]').forEach(cb=>cb.checked=false);pmDupUpdateButton()}
    else if(id==='pmDupRun')pmDupRun();
  });
  $pm('pmDupPanel')?.addEventListener('change',e=>{if(e.target&&e.target.dataset&&e.target.dataset.dupIndex!==undefined)pmDupUpdateButton()});
  $pm('pmAssignRegisterBtn')?.addEventListener('click',()=>{
    const studentId=$pm('pmAssignStudent').value,student=db.students.find(st=>String(st.id)===String(studentId));
    if(!student)return alert('학생을 먼저 선택해 주세요.');
    const chosen=[...pmAssignSelectedIds].map(id=>db.problems.find(p=>String(p.id)===id)).filter(Boolean);
    if(!chosen.length)return alert('등록할 문제를 체크해 주세요.');
    const backup=JSON.stringify(db.wrongs);let added=0,incremented=0;
    for(const p of chosen){
      const existing=(db.wrongs||[]).find(w=>String(w.studentId)===String(studentId)&&(String(w.problemId??'')===String(p.id??'')|| (!!(p.bookName&&(p.page||p.sourceNumber||p.number))&&String(w.subject||'')===String(p.subject||'')&&String(w.bookName||'')===String(p.bookName||'')&&String(w.page||'')===String(p.page||'')&&String(w.number||w.sourceNumber||'')===String(p.sourceNumber||p.number||''))));
      if(existing){existing.count=Math.max(1,Number(existing.count)||1)+1;existing.lastWrongAt=Date.now();incremented++;continue;}
      const book=(db.books||[]).find(b=>b.id===p.bookId)|| (db.books||[]).find(b=>b.subject===p.subject&&b.name===p.bookName);
      if(book&&p.unit&&typeof addUnitToBook==='function')addUnitToBook(book,p.unit);
      db.wrongs.push({id:uidSafe(),studentId,bookId:book?.id||p.bookId||'',subject:p.subject||'',bookName:p.bookName||'',unit:p.unit||'',page:p.page||'',number:p.sourceNumber||p.number||'',sourceNumber:p.sourceNumber||p.number||'',reason:'학생별 오답 등록',memo:'등록 문제 관리에서 학생에게 연결',image:p.image||(p.images||[])[0]||'',images:p.images||[],questionText:p.questionText||'',questionType:p.questionType||'',choices:p.choices||[],answer:p.answer||'',explanation:p.explanation||'',sourceType:p.sourceType||'workbook',count:1,created:Date.now(),assignedDate:todayISO(),problemId:p.id});added++;
    }
    if(!save()){db.wrongs=JSON.parse(backup);return;}
    if(typeof refresh==='function')refresh();pmRender();
    $pm('pmAssignStatus').textContent=`${student.name}: 신규 ${added}개 등록, 기존 문제 오답 횟수 ${incremented}회 추가`;
  });
  // 학생 목록을 현재 DB에서 채웁니다.
  const studentSelect=$pm('pmAssignStudent');if(studentSelect){studentSelect.innerHTML='<option value="">학생 선택</option>'+db.students.map(st=>`<option value="${pmEsc(st.id)}">${pmEsc(st.name)}${st.grade?' · '+pmEsc(st.grade):''}</option>`).join('');}
  // 메뉴 클릭 시 필터와 문제 목록을 최신 DB 기준으로 갱신합니다.
  const menu=document.querySelector('nav button[data-tab="problemManagement"]');menu?.addEventListener('click',()=>pmRender());
  // 문제 등록 화면에서 새 문항을 저장한 뒤 관리 화면에서도 즉시 보이도록 갱신합니다.
  const saveProblem=$pm('saveProblem'),saveCustom=$pm('saveCustomProblem');
  saveProblem?.addEventListener('click',()=>setTimeout(pmRender,250));saveCustom?.addEventListener('click',()=>setTimeout(pmRender,250));
  pmRender();
})();