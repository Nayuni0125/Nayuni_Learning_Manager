
// v1.6.1: 통합 기능 코드는 기본 DB 초기화 이후 별도 실행합니다.

// ===== v1.6.1 통합 문제은행 / 오답노트 제작 / 평가지 제작 =====
db.wrongNotes=Array.isArray(db.wrongNotes)?db.wrongNotes:[];
db.assessments=Array.isArray(db.assessments)?db.assessments:[];
let bankExtraImages=[],wnSelectedIds=[],wnLogoData='',abSelectedIds=[],abLogoData='';
const readImageFile=file=>new Promise((resolve,reject)=>{const r=new FileReader();r.onload=()=>resolve(String(r.result||''));r.onerror=()=>reject(r.error);r.readAsDataURL(file)});
function bankSourceChanged(){const isBook=$('bankSourceType').value==='workbook';$('bankWorkbookFields').style.display=isBook?'grid':'none';$('bankManualFields').style.display=isBook?'none':'block';$('pdfViewport').style.display=isBook?'block':'none';$('bankSubjectSelectWrap').style.display=isBook?'block':'none';$('bankSubjectTextWrap').style.display=isBook?'none':'block';}
$('bankSourceType').addEventListener('change',bankSourceChanged);bankSourceChanged();$('bankBook').addEventListener('change',()=>{const b=selectedBankBook();if(b)$('bankSubject').value=b.subject});
$('bankQuestionType').addEventListener('change',()=>{const choice=$('bankQuestionType').value==='choice';$('bankChoiceCountWrap').style.display=choice?'block':'none';$('bankChoicesWrap').style.display=choice?'block':'none'});
$('problemFile').addEventListener('change',async e=>{bankExtraImages=[];try{for(const f of [...e.target.files])bankExtraImages.push(await readImageFile(f));$('imageHolder').innerHTML=bankExtraImages.map((x,i)=>`<img src="${x}" style="max-width:130px;max-height:100px;object-fit:contain;margin:4px" alt="첨부 이미지 ${i+1}">`).join('')}catch(err){alert('이미지를 읽지 못했습니다.')}});
// PDF crop image and uploaded image are retained as first image; file attachments may add multiple images.
const originalSaveProblem=$('saveProblem').onclick;
$('saveProblem').onclick=async()=>{
 const sourceType=$('bankSourceType').value,selectedBookKey=$('bankBook').value||'',subject=(sourceType==='workbook'?(selectedBankBook()?.subject||''):$('bankSubjectText').value.trim());
 const book=sourceType==='workbook'?selectedBankBook():null;
 if(!subject)return alert('과목을 입력하거나 선택해 주세요.');
 if(sourceType==='workbook'&&!book)return alert('문제집에서 추출한 문제는 문제집을 선택해 주세요.');
 const page=sourceType==='workbook'?$('bankPage').value.trim():'',sourceNumber=sourceType==='workbook'?$('bankNumber').value.trim():'';
 if(sourceType==='workbook'&&(!page||!sourceNumber))return alert('문제집 페이지와 원래 문제 번호를 입력해 주세요.');
 const text=sourceType==='custom'?$('bankQuestionText').value.trim():'';
 if(sourceType==='custom'&&!text&&!bankExtraImages.length&&!uploadedImage)return alert('문제 내용이나 이미지를 하나 이상 등록해 주세요.');
 const imageList=[...(uploadedImage?[uploadedImage]:[]),...bankExtraImages];if(sourceType==='custom'&&$('bankQuestionType').value==='choice'){const count=Number($('bankChoiceCount').value)||5,choices=$('bankChoices').value.split(/\r?\n/).map(x=>x.trim()).filter(Boolean);if(count<2||count>10)return alert('보기 개수는 2~10개로 입력해 주세요.');if(choices.length!==count)return alert(`보기 개수(${count}개)와 실제 입력한 보기(${choices.length}개)가 일치해야 합니다.`)}
 const record={id:uid(),sourceType,sourceLabel:sourceType==='workbook'?'문제집 추출':'직접 제작',subject,bookId:book?.id||'',bookName:book?.name||'',grade:book?.grade||'',unit:$('bankUnit').value.trim(),page,number:sourceNumber,sourceNumber,questionText:text,questionType:sourceType==='custom'?$('bankQuestionType').value:'image',choiceCount:sourceType==='custom'&&$('bankQuestionType').value==='choice'?Number($('bankChoiceCount').value)||5:0,choices:sourceType==='custom'&&$('bankQuestionType').value==='choice'?$('bankChoices').value.split(/\r?\n/).map(x=>x.trim()).filter(Boolean):[],answer:$('bankAnswer').value.trim(),explanation:$('bankExplanation').value.trim(),images:imageList,image:imageList[0]||'',created:Date.now()};
 const previousProblems=JSON.stringify(db.problems);const duplicate=sourceType==='workbook'?db.problems.find(p=>p.subject===subject&&p.bookName===book.name&&String(p.grade||'')===String(book.grade||'')&&String(p.page)===String(page)&&String(p.sourceNumber||p.number).trim()===String(sourceNumber).trim()):null;if(duplicate){if(!confirm('같은 문제집·페이지·문제 번호가 이미 등록되어 있어요. 기존 문제 정보를 업데이트할까요?'))return;Object.assign(duplicate,record,{id:duplicate.id,created:duplicate.created||record.created});duplicate.answer=answer;duplicate.explanation=explanation;const existing=duplicate;existing.answer=answer;existing.explanation=explanation;}else db.problems.push(record);const actualBook=book?db.books.find(b=>b.id===book.id):null;if(actualBook)addUnitToBook(actualBook,record.unit);if(!save()){db.problems=JSON.parse(previousProblems);return;}
 $('bankUnit').value='';$('bankPage').value='';$('bankNumber').value='';$('bankAnswer').value='';$('bankExplanation').value='';$('bankQuestionText').value='';$('bankChoices').value='';$('problemFile').value='';$('imageHolder').innerHTML='';$('workbookCropPreview').innerHTML='<span class="hint">PDF에서 문제 영역을 선택하면 여기에 이미지가 표시됩니다.</span>';bankExtraImages=[];uploadedImage=null;clearCrop();$('saveMessage').textContent='문제은행에 저장했습니다.';refresh();renderUnifiedBank();
 // 다음 문제를 바로 등록할 수 있도록 페이지 입력칸에 포커스를 돌려줍니다.
 if(sourceType==='workbook'){const pageInput=$('bankPage'),numberInput=$('bankNumber');[pageInput,numberInput].forEach(el=>{if(!el)return;el.disabled=false;el.readOnly=false;el.style.pointerEvents='auto';el.tabIndex=0});requestAnimationFrame(()=>{pageInput?.focus({preventScroll:true});pageInput?.select?.()})}
};
function renderUnifiedBank(){const host=$('bankProblemList');if(!host)return;const q=($('bankSearch').value||'').trim().toLowerCase();const rows=db.problems.filter(p=>!q||[p.subject,p.bookName,p.unit,p.page,p.number,p.questionText,p.answer,(p.choices||[]).join(' ')].join(' ').toLowerCase().includes(q)).sort((a,b)=>(a.subject||'').localeCompare(b.subject||'','ko')||String(a.bookName||'').localeCompare(String(b.bookName||''),'ko')||Number(a.page||0)-Number(b.page||0));host.innerHTML=rows.map(p=>`<div class="item"><div class="grow"><b>${esc(p.subject||'과목 미입력')} · ${esc(p.questionText||p.unit||'문제')}</b><br><small>${p.sourceType==='custom'?'<span class="bank-source-pill custom">직접 제작</span>':'<span class="bank-source-pill">문제집 추출</span>'} ${esc(p.unit||'단원 미입력')} · ${esc(p.questionType==='choice'?`객관식 ${p.choiceCount||p.choices?.length||0}지`:(p.questionType==='short'?'주관식':p.questionType==='essay'?'서술형':'이미지 문항'))} ${esc(p.bookName||'')} ${p.page?`· ${esc(p.page)}쪽`:''} ${p.sourceNumber?`· 원래 ${esc(p.sourceNumber)}`:''} ${p.images?.length||p.image?'· 이미지 있음':''}</small></div><button class="smallbtn danger" onclick="deleteBankProblem('${p.id}')">삭제</button></div>`).join('')||'<p class="hint">등록된 문제가 없습니다.</p>'}
window.deleteBankProblem=id=>{const p=db.problems.find(x=>x.id===id);if(!p||!confirm('문제은행에서 이 문제를 삭제할까요? 이미 오답이나 평가지에 연결된 기록은 별도로 보존됩니다.'))return;db.problems=db.problems.filter(x=>x.id!==id);save();renderUnifiedBank()};
$('bankSearchBtn').onclick=renderUnifiedBank;$('bankSearch').addEventListener('input',renderUnifiedBank);renderBankProblems=renderUnifiedBank;
function getProblemLabel(p){return `${p.subject||''} · ${p.bookName||'직접 제작'} ${p.unit||''} ${p.page?`${p.page}쪽`:''} ${p.sourceNumber||''} ${p.questionText||''} ${(p.choices||[]).join(' ')} ${p.answer||''}`.trim()}
function renderBuilderProblemList(hostId,searchId,selectedIds,onToggle){const host=$(hostId),q=($(searchId).value||'').trim().toLowerCase();const rows=db.problems.filter(p=>!q||getProblemLabel(p).toLowerCase().includes(q));host.innerHTML=rows.map(p=>`<div class="item"><input type="checkbox" ${selectedIds.some(id=>String(id)===String(p.id))?'checked':''} onchange="${onToggle}('${p.id}',this.checked)"><div class="grow"><b>${esc(p.questionText||p.unit||p.subject||'문제')}</b><br><small>${p.sourceType==='custom'?'<span class="bank-source-pill custom">직접 제작</span>':'<span class="bank-source-pill">문제집 추출</span>'} ${esc(p.subject)} · ${esc(p.bookName||'직접 제작')} ${p.page?`· ${esc(p.page)}쪽`:''} ${p.sourceNumber?`· 원래 ${esc(p.sourceNumber)}`:''}</small></div></div>`).join('')||'<p class="hint">검색 결과가 없습니다.</p>'}
window.wnToggle=(id,checked)=>{id=String(id);wnSelectedIds=checked?[...wnSelectedIds.filter(x=>String(x)!==id),id]:wnSelectedIds.filter(x=>String(x)!==id);renderWrongNotebookBuilder()};
function renderWrongNotebookBuilder(){renderBuilderProblemList('wnProblemList','wnSearch',wnSelectedIds,'wnToggle');$('wnSelectedCount').textContent=`${wnSelectedIds.length}개 선택`;const host=$('wnOrderList');host.innerHTML=wnSelectedIds.map((id,i)=>{const p=db.problems.find(x=>String(x.id)===String(id));return p?`<div class="builder-order-row"><b>${i+1}번</b><div class="grow"><b>${esc(p.questionText||p.unit||'문제')}</b><br><small>${esc(p.bookName||'직접 제작')} ${p.page?`· ${esc(p.page)}쪽`:''} ${p.sourceNumber?`· 원래 ${esc(p.sourceNumber)}`:''}</small></div><button class="smallbtn" onclick="wnMove(${i},-1)">↑</button><button class="smallbtn" onclick="wnMove(${i},1)">↓</button><button class="smallbtn danger" onclick="wnRemoveAssigned('${id}')">배정 해제</button></div>`:''}).join('')||'<p class="hint">문제은행에서 문제를 선택해 주세요.</p>'}
window.wnMove=(i,d)=>{const j=i+d;if(j<0||j>=wnSelectedIds.length)return;[wnSelectedIds[i],wnSelectedIds[j]]=[wnSelectedIds[j],wnSelectedIds[i]];renderWrongNotebookBuilder()};
window.wnRemoveAssigned=id=>{const sid=$('wnStudent').value;if(!sid)return alert('학생을 먼저 선택해 주세요.');const assigned=db.wrongs.filter(w=>w.studentId===sid&&w.problemId===id);if(assigned.length){if(!confirm('이 문제를 선택한 학생의 오답노트에서 제거할까요? 공통 문제은행의 원본 문제는 삭제되지 않습니다.'))return;const previousWrongs=JSON.stringify(db.wrongs);db.wrongs=db.wrongs.filter(w=>!(w.studentId===sid&&w.problemId===id));if(!save()){db.wrongs=JSON.parse(previousWrongs);return}refresh()}wnSelectedIds=wnSelectedIds.filter(x=>String(x)!==String(id));renderWrongNotebookBuilder()};
$('wnSearchBtn').onclick=renderWrongNotebookBuilder;
$('wnLogoFile').addEventListener('change',async e=>{wnLogoData=e.target.files[0]?await readImageFile(e.target.files[0]):''});
function builderAnswerSpace(type,sourceType){if(sourceType==='workbook')return '';if(type==='short')return '<div class="problem-answer-space"><div class="problem-answer-row"><span class="problem-answer-label">답 :</span><span class="problem-answer-blank"></span></div></div>';if(type==='essay')return '<div class="problem-answer-space problem-essay-space"><div class="problem-answer-row"><span class="problem-answer-label">풀이 :</span><span class="problem-answer-blank"></span></div><div class="problem-answer-blank problem-answer-full"></div><div class="problem-answer-blank problem-answer-full"></div><div class="problem-answer-blank problem-answer-full"></div><div class="problem-answer-row problem-final-answer"><span class="problem-answer-label">답 :</span><span class="problem-answer-blank"></span></div></div>';return ''} function buildQuestionHtml(p,n,answer=false){const imgs=p.images?.length?p.images:(p.image?[p.image]:[]);return `<div class="builder-preview-question"><div class="builder-question-row"><h3>${n}.</h3><div class="builder-question-content">${p.questionText?`<div class="qtext">${esc(p.questionText)}</div>`:''}${imgs.map(src=>`<img src="${src}" alt="문항 ${n} 이미지">`).join('')}${p.choices?.length?`<div class="qchoices">${esc(p.choices.join('\n'))}</div>`:''}${answer?`<p><b>정답:</b> ${esc(p.answer||'미입력')}</p>${p.explanation?`<p><b>해설:</b> ${esc(p.explanation)}</p>`:''}`:''}</div></div>${answer?'':builderAnswerSpace(p.questionType,p.sourceType)}</div>`}
function openBuilderPreview(title,subtitle,logo,info,questions,mode,answerMode=false){const root=$('printRoot');if(!root)throw new Error('출력 미리보기 영역(printRoot)을 찾을 수 없습니다.');if(!Array.isArray(questions)||!questions.length)throw new Error('미리 볼 문항이 없습니다.');const twoColumn=mode==='assessment';const estimate=q=>{const imgs=Array.isArray(q?.images)?q.images:[];const hasImage=imgs.length>0||!!q?.image;const textLen=String(q?.questionText||'').length;const choices=Array.isArray(q?.choices)?q.choices.length:0;return (hasImage?48:24)+Math.min(45,Math.ceil(textLen/90)*5)+choices*5;};let pages=[];if(twoColumn){let left=[],right=[],lh=0,rh=0,side=0,cap=190;const pushPage=()=>{if(left.length||right.length)pages.push({left,right});left=[];right=[];lh=0;rh=0;side=0;};questions.forEach(q=>{const h=estimate(q);if(side===0&&left.length&&lh+h>cap)side=1;if(side===0){left.push(q);lh+=h;return;}if(right.length&&rh+h>cap){pushPage();}if(side===0){left.push(q);lh+=h;}else{right.push(q);rh+=h;}});pushPage();}else{pages=[{left:questions,right:[]}];}
root.classList.remove('printing','previewing','planner-printing');root.innerHTML=`<div class="builder-preview-actions no-print"><span class="hint">A4 미리보기 · 출력 전 문항 순서와 배치를 확인하세요.</span>${mode==='assessment'?`<button class="btn" id="builderToggleAnswer">${answerMode?'문제지 보기':'정답지 보기'}</button>`:''}<button class="btn primary" id="builderPrintNow">${answerMode?'정답지 인쇄':'문제지 인쇄'}</button><button class="btn" id="builderPreviewClose">닫기</button></div>${pages.map((p,pi)=>`<div class="builder-preview-page ${twoColumn?'assessment-paper-layout':''}">${twoColumn?`<div class="assessment-paper-head"><div class="assessment-paper-brand">${logo?`<img class="builder-preview-logo" src="${logo}" alt="로고">`:''}<span>${esc(subtitle||'')}</span></div><div class="assessment-paper-title">${esc(title)}</div></div><div class="assessment-paper-info">${info||''}</div><div class="assessment-explicit-cols-v72"><div class="assessment-explicit-col-v72">${p.left.map(q=>buildQuestionHtml(q,questions.indexOf(q)+1,answerMode)).join('')}</div><div class="assessment-explicit-col-v72">${p.right.map(q=>buildQuestionHtml(q,questions.indexOf(q)+1,answerMode)).join('')}</div></div>`:`<div class="builder-preview-head">${logo?`<img class="builder-preview-logo" src="${logo}" alt="로고">`:'<div class="builder-preview-logo" style="border:1px dashed #aaa;display:flex;align-items:center;justify-content:center;font-size:9pt">로고</div>'}<div><div class="builder-preview-title">${esc(title)}</div><div style="text-align:center;font-size:10pt">${esc(subtitle||'')}</div></div></div><div class="builder-preview-info">${info||''}</div>${p.left.map(q=>buildQuestionHtml(q,questions.indexOf(q)+1,answerMode)).join('')}`}<div style="text-align:right;font-size:8pt">${pi+1} / ${pages.length}</div></div>`).join('')}`;root.classList.add('builder-previewing');const px=192*96/25.4;root.querySelectorAll('.builder-preview-page').forEach(el=>el.style.zoom=String(Math.min(1,Math.max(.35,(window.innerWidth-50)/px))));const toggle=$('builderToggleAnswer'),print=$('builderPrintNow'),close=$('builderPreviewClose');if(toggle)toggle.onclick=()=>openBuilderPreview(title,subtitle,logo,info,questions,mode,!answerMode);if(!print||!close)throw new Error('미리보기 버튼을 준비하지 못했습니다.');print.onclick=()=>{root.querySelectorAll('.builder-preview-page').forEach(el=>el.style.zoom='1');window.print()};close.onclick=()=>{root.classList.remove('builder-previewing','previewing','printing','planner-printing');root.innerHTML=''};}

window.openBuilderPreview=openBuilderPreview;
function selectedWrongNotebookQuestions(){return wnSelectedIds.map(id=>db.problems.find(p=>String(p.id)===String(id))).filter(Boolean)}
function wrongNotebookInfo(st,qs){const bookNames=[...new Set(qs.map(p=>p.bookName).filter(Boolean))];const label=$('wnBookLabel').value.trim()||bookNames.join(', ')||'직접 제작 문제';return `<span>이름: ${esc(st.name)}</span><span>날짜: ${esc($('wnDate').value||todayISO())}</span><span>문제집: ${esc(label)}</span><span>문항 수: ${qs.length}문항</span>`}
$('wnAssignBtn').onclick=()=>{const studentId=$('wnStudent').value,st=db.students.find(x=>x.id===studentId),qs=selectedWrongNotebookQuestions();if(!st)return alert('학생을 선택해 주세요.');if(!qs.length)return alert('문제은행에서 문제를 선택해 주세요.');const previousWrongs=JSON.stringify(db.wrongs),batchId=uid();let added=0,skipped=0;for(const q of qs){if(!q.id)continue;const exists=db.wrongs.find(w=>w.studentId===studentId&&(w.problemId===q.id||(q.sourceType==='workbook'&&w.bookName===q.bookName&&String(w.page)===String(q.page)&&String(w.number)===String(q.sourceNumber||q.number))));if(exists){skipped++;continue}const book=db.books.find(b=>b.id===q.bookId)||db.books.find(b=>b.subject===q.subject&&b.name===q.bookName);db.wrongs.push({id:uid(),studentId,bookId:book?.id||'',subject:q.subject||'',bookName:q.bookName||'',unit:q.unit||'',page:q.page||'',number:q.sourceNumber||q.number||'',reason:'오답노트 배정',memo:'공통 문제은행에서 오답노트로 배정',image:q.image||(q.images||[])[0]||'',images:q.images||[],count:1,created:Date.now(),problemId:q.id,notebookBatchId:batchId,assignedDate:$('wnDate').value||todayISO()});added++}if(added&&!save()){db.wrongs=JSON.parse(previousWrongs);return}refresh();$('wnAssignMessage').textContent=`${added}개 문제를 ${st.name} 학생의 오답노트에 등록했습니다.${skipped?` 중복 ${skipped}개는 제외했습니다.`:''}`;renderWrongNotebookBuilder()};
$('wnPreviewBtn').onclick=null;
// Assessment builder: saved tests keep question-bank IDs and snapshot data so source records remain reusable.
window.abToggle=(id,checked)=>{abSelectedIds=checked?[...new Set([...abSelectedIds,id])]:abSelectedIds.filter(x=>x!==id);renderAssessmentBuilder()};
function renderAssessmentBuilder(){renderBuilderProblemList('abProblemList','abSearch',abSelectedIds,'abToggle');$('abSelectedCount').textContent=`${abSelectedIds.length}문항`;$('abOrderList').innerHTML=abSelectedIds.map((id,i)=>{const p=db.problems.find(x=>x.id===id);return p?`<div class="builder-order-row"><b>${i+1}번</b><div class="grow"><b>${esc(p.questionText||p.unit||'문제')}</b><br><small>${esc(p.sourceLabel||'')} · ${esc(p.bookName||'직접 제작')}</small></div><label style="min-width:75px">배점<input type="number" min="0.5" step="0.5" value="${Number(p.defaultPoints)||5}" id="abPoints_${id}" style="width:65px"></label><button class="smallbtn" onclick="abMove(${i},-1)">↑</button><button class="smallbtn" onclick="abMove(${i},1)">↓</button><button class="smallbtn danger" onclick="abToggle('${id}',false)">삭제</button></div>`:''}).join('')||'<p class="hint">평가지에 넣을 문제를 선택해 주세요.</p>';renderSavedAssessments()}
window.abMove=(i,d)=>{const j=i+d;if(j<0||j>=abSelectedIds.length)return;[abSelectedIds[i],abSelectedIds[j]]=[abSelectedIds[j],abSelectedIds[i]];renderAssessmentBuilder()};
$('abSearchBtn').onclick=renderAssessmentBuilder;
$('abLogoFile').addEventListener('change',async e=>{abLogoData=e.target.files[0]?await readImageFile(e.target.files[0]):''});
function assessmentQuestionsFromSelection(){return abSelectedIds.map((id,i)=>{const p=db.problems.find(x=>x.id===id);if(!p)return null;return {...p,problemId:p.id,number:i+1,points:Number($(`abPoints_${id}`)?.value)||5,images:p.images|| (p.image?[p.image]:[])}}).filter(Boolean)}
$('abPreviewBtn').onclick=()=>{const title=$('abTitle').value.trim();if(!title)return alert('평가지 이름을 입력해 주세요.');const qs=assessmentQuestionsFromSelection();if(!qs.length)return alert('문항을 선택해 주세요.');const info=`<span>과목: ${esc($('abSubject').value||'________')}</span><span>학년: ${esc($('abGrade').value||'________')}</span><span>학기: ${esc($('abTerm').value||'________')}</span><span>단원: ${esc($('abUnit').value||'________')}</span><span>이름: __________________</span>`;openBuilderPreview(title,$('abOrgName').value,abLogoData,info,qs,'assessment')};
$('abSaveBtn').onclick=()=>{const title=$('abTitle').value.trim(),qs=assessmentQuestionsFromSelection();if(!title||!qs.length)return alert('평가지 이름과 문항을 입력해 주세요.');const a={id:uid(),title,subject:$('abSubject').value.trim(),grade:$('abGrade').value,term:$('abTerm').value,unit:$('abUnit').value.trim(),date:'',orgName:$('abOrgName').value.trim(),studentName:$('abStudentName').value.trim(),logo:abLogoData,questions:qs.map(q=>({id:uid(),problemId:q.id,number:q.number,points:q.points,answer:q.answer||'',explanation:q.explanation||'',image:q.image||'',images:q.images||[],questionText:q.questionText||'',questionType:q.questionType||'image',choices:q.choices||[]})),questionCount:qs.length,results:[],created:Date.now(),updated:Date.now()};db.assessments.push(a);if(!save()){db.assessments.pop();return}abSelectedIds=[];renderAssessmentBuilder();alert('평가지를 저장했어요. 단원평가·성적관리에서 학생별로 채점할 수 있습니다.')};
function renderSavedAssessments(){const host=$('abSavedList');if(!host)return;host.innerHTML=db.assessments.map(a=>`<div class="item"><div class="grow"><b>${esc(a.title)}</b><br><small>${esc(a.subject||'')} · ${esc(a.grade||'')} · ${(a.questions||[]).length}문항</small></div><button class="smallbtn" onclick="tab('assessment');openAssessment('${a.id}')">채점하기</button></div>`).join('')||'<p class="hint">저장된 평가지가 없습니다.</p>'}
// Wrong notebook builder stores student-specific links to existing question-bank records.
$('wnStudent').innerHTML='<option value="">학생 선택</option>'+db.students.map(st=>`<option value="${st.id}">${esc(st.name)}</option>`).join('');$('wnDate').value=todayISO();
$('wnStudent').addEventListener('change',()=>{const sid=$('wnStudent').value;wnSelectedIds=[...new Set(db.wrongs.filter(w=>w.studentId===sid&&w.problemId).map(w=>w.problemId))];renderWrongNotebookBuilder()});

// Integrated planner memo and date-based history; the original planner table and print sheet remain unchanged.
const oldEnsurePlanner=ensurePlanner;
ensurePlanner=function(){const p=oldEnsurePlanner();if(p&&!Array.isArray(p.rows))p.rows=[];return p};
const oldLoadPlanner=loadPlanner;
loadPlanner=function(){oldLoadPlanner();const p=plannerCurrent();if($('plannerTeacherMemo'))$('plannerTeacherMemo').value=p?.teacherMemo||'';renderIntegratedHistory()};
$('plannerTeacherMemo').addEventListener('change',()=>{const p=ensurePlanner();if(p){p.teacherMemo=$('plannerTeacherMemo').value;plannerMarkSaved();renderIntegratedHistory()}});
const oldPlannerSave=$('plannerSave').onclick;
$('plannerSave').onclick=()=>{const p=ensurePlanner();if(!p)return alert('학생과 날짜를 선택해 주세요.');p.teacherMemo=$('plannerTeacherMemo').value;plannerMarkSaved();renderIntegratedHistory();alert('학습계획과 학습이력을 저장했어요.')};
function renderIntegratedHistory(){const host=$('integratedHistoryLog');if(!host)return;const sid=$('plannerStudent').value;if(!sid){host.innerHTML='<p class="hint">학생을 선택하면 기록이 표시됩니다.</p>';return}const rows=db.planners.filter(p=>p.studentId===sid&&(p.rows?.length||p.teacherMemo)).sort((a,b)=>b.date.localeCompare(a.date));host.innerHTML=rows.map(p=>`<div class="item"><div class="grow"><b>${esc(p.date)} · ${esc(weekdayKo(p.date))}</b><br><small>${(p.rows||[]).map(r=>{const b=db.books.find(x=>x.id===r.bookId);return `${esc(r.subject||b?.subject||'')} ${esc(b?.name||'')} · ${esc(r.studyAmount||'')} · ${r.done?'완료':'미완료'}`}).join('<br>')}</small>${p.teacherMemo?`<p class="hint">${esc(p.teacherMemo)}</p>`:''}</div><button class="smallbtn" onclick="integratedOpenHistory('${p.date}')">열기</button></div>`).join('')||'<p class="hint">저장된 학습이력이 없습니다.</p>'}
window.integratedOpenHistory=date=>{$('plannerDate').value=date;loadPlanner()};
// Grading date is entered at the time of grading, not when the paper is authored.
$('assessmentGradeDate').value=todayISO();
const oldAssessmentSave=$('assessmentSaveScores').onclick;
$('assessmentSaveScores').onclick=()=>{const a=db.assessments.find(x=>x.id===activeAssessmentId);if(!a)return;const date=$('assessmentGradeDate').value||todayISO();db.students.forEach(st=>{let r=assessmentResult(a,st.id);if(!r){r={studentId:st.id,marks:[],updated:Date.now()};a.results.push(r)}r.assessmentDate=date;r.graded=true;r.updated=Date.now()});a.updated=Date.now();if(!save())return;$('assessmentSaveStatus').textContent='채점 결과 저장 완료';renderAssessmentResults(a);$('assessmentResults').style.display='block'};
// Updated assessment list metadata excludes registration date.
const oldRenderAssessmentList=renderAssessmentList;
renderAssessmentList=function(){const host=$('assessmentList');host.innerHTML=db.assessments.map(a=>`<div class="item"><div class="grow"><b>${esc(a.title||a.unit||'단원평가')}</b><br><small>${esc(a.subject||'')} · ${esc(a.grade||'')} · ${esc(a.unit||'')} · ${(a.questions||[]).length}문항</small></div><button class="smallbtn" onclick="openAssessment('${a.id}')">학생별 채점</button></div>`).join('')||'<p class="hint">저장된 평가지가 없습니다. ‘평가지 만들기’에서 먼저 구성해 주세요.</p>'};
// Assessment printing now includes both typed text and attached/cropped images.
window.previewAssessmentOutput=(assessmentId,studentId,kind)=>{const a=db.assessments.find(x=>x.id===assessmentId),r=a&&assessmentResult(a,studentId),st=db.students.find(x=>x.id===studentId);if(!a||!r||!st)return;const wrong=a.questions.filter((q,i)=>!r.marks?.[i]);if(!wrong.length)return alert('이 학생은 오답이 없습니다.');const qs=wrong.map(q=>({...q,images:q.images?.length?q.images:(q.image?[q.image]:[])}));const info=`<span>이름: ${esc(st.name)}</span><span>평가: ${esc(a.title)}</span><span>날짜: ${esc(r.assessmentDate||'')}</span><span>점수: ${assessmentScore(a,r)}점</span>`;const html=qs.map((q,i)=>kind==='answer'?buildQuestionHtml(q,i+1,true):buildQuestionHtml(q,i+1,false)).join('');const root=$('printRoot');root.innerHTML=`<div class="builder-preview-actions no-print"><button class="btn primary" onclick="window.print()">인쇄하기</button><button class="btn" onclick="document.getElementById('printRoot').classList.remove('builder-previewing');document.getElementById('printRoot').innerHTML=''">닫기</button></div><div class="builder-preview-page"><div class="builder-preview-head">${a.logo?`<img class="builder-preview-logo" src="${a.logo}">`:'<div class="builder-preview-logo">로고</div>'}<div><div class="builder-preview-title">${esc(a.title)} ${kind==='answer'?'정답지':'오답 문제지'}</div><div style="text-align:center">${esc(a.orgName||'')}</div></div></div><div class="builder-preview-info">${info}</div>${html}</div>`;root.classList.add('builder-previewing')};
window.printAssessmentStudent=(assessmentId,studentId)=>{const a=db.assessments.find(x=>x.id===assessmentId),r=a&&assessmentResult(a,studentId),st=db.students.find(x=>x.id===studentId);if(!a||!r||!st)return;const wrong=a.questions.filter((q,i)=>!r.marks?.[i]);if(!wrong.length)return alert('이 학생은 오답이 없습니다.');const makeQ=(q,i,withAnswer)=>{const p=db.problems.find(x=>x.id===q.problemId)||q,imgs=q.images?.length?q.images:(q.image?[q.image]:(p.images|| (p.image?[p.image]:[])));return `<div class="builder-preview-question"><h3>${i+1}.</h3>${q.questionText||p.questionText?`<div class="qtext">${esc(q.questionText||p.questionText)}</div>`:''}${imgs.map(src=>`<img src="${src}">`).join('')}${(q.choices||p.choices||[]).length?`<div class="qchoices">${esc((q.choices||p.choices).join('\n'))}</div>`:''}${withAnswer?`<p><b>정답:</b> ${esc(q.answer||p.answer||'미입력')}</p><p>${esc(q.explanation||p.explanation||'')}</p>`:builderAnswerSpace(q.questionType,q.sourceType)}</div>`};const meta=`<span>이름: ${esc(st.name)}</span><span>평가: ${esc(a.title)}</span><span>날짜: ${esc(r.assessmentDate||$('assessmentGradeDate').value||'')}</span><span>점수: ${assessmentScore(a,r)}점</span>`;const root=$('printRoot');root.innerHTML=`<div class="builder-preview-actions no-print"><button class="btn primary" onclick="window.print()">인쇄하기</button><button class="btn" onclick="document.getElementById('printRoot').classList.remove('builder-previewing');document.getElementById('printRoot').innerHTML=''">닫기</button></div><div class="builder-preview-page"><div class="builder-preview-head">${a.logo?`<img class="builder-preview-logo" src="${a.logo}">`:'<div class="builder-preview-logo">로고</div>'}<div><div class="builder-preview-title">${esc(a.title)}</div><div style="text-align:center">${esc(a.orgName||'')}</div></div></div><div class="builder-preview-info">${meta}</div>${wrong.map((q,i)=>makeQ(q,i,false)).join('')}</div>`;root.classList.add('builder-previewing');};
// Initial render for new panels and source-aware problem list.
renderUnifiedBank();renderWrongNotebookBuilder();renderAssessmentBuilder();



// ===== v1.6.2 기능 보완 =====
(function(){
  const byId=id=>document.getElementById(id);
  const modeSelect=byId('bankSourceType');
  // 등록 방식 선택 카드를 PDF/입력 영역보다 먼저 보여 줍니다.
  if(modeSelect){
    const modeCard=modeSelect.closest('.register-card');
    const layout=byId('regularProblemTab')?.querySelector('.register-layout');
    if(modeCard&&layout)layout.parentNode.insertBefore(modeCard,layout);
  }
  function updateChoiceFields(preserve=true){
    const countEl=byId('bankChoiceCount'),host=byId('bankChoicesFields'),legacy=byId('bankChoices');
    if(!countEl||!host||!legacy)return;
    const count=Math.max(2,Math.min(5,Number(countEl.value)||5));
    const old=legacy.value.split(/\r?\n/);
    const current=[...host.querySelectorAll('input[type="text"]')].map(x=>x.value);
    const vals=preserve?(current.length?current:old):[];
    host.innerHTML=Array.from({length:count},(_,i)=>`<div class="bank-choice-field"><label for="bankChoice_${i+1}">${i+1}.</label><input id="bankChoice_${i+1}" type="text" placeholder="${i+1}번 보기 내용을 입력하세요" value="${String(vals[i]||'').replace(/&/g,'&amp;').replace(/"/g,'&quot;').replace(/</g,'&lt;')}"></div>`).join('');
    host.querySelectorAll('input[type="text"]').forEach(input=>input.addEventListener('input',syncChoiceValues));
    syncChoiceValues();
  }
  function syncChoiceValues(){
    const host=byId('bankChoicesFields'),legacy=byId('bankChoices');
    if(host&&legacy)legacy.value=[...host.querySelectorAll('input[type="text"]')].map(x=>x.value.trim()).join('\n');
  }
  const originalBankSourceChanged=window.bankSourceChanged;
  window.bankSourceChanged=function(){
    const isBook=modeSelect?.value==='workbook';
    const pdfCard=byId('pdfViewport')?.closest('.register-card');
    if(pdfCard)pdfCard.style.display=isBook?'block':'none';
    const left=byId('regularProblemTab')?.querySelector('.register-left');
    if(left)left.style.display=isBook?'block':'none';
    const workbook=byId('bankWorkbookFields');
    if(workbook)workbook.style.display=isBook?'grid':'none';
    const manual=byId('bankManualFields');
    if(manual)manual.style.display=isBook?'none':'block';
    const subSelect=byId('bankSubjectSelectWrap'),subText=byId('bankSubjectTextWrap');
    if(subSelect)subSelect.style.display=isBook?'block':'none';
    if(subText)subText.style.display=isBook?'none':'block';
    const unit=byId('bankUnit')?.closest('.grid');
    if(unit)unit.style.display='grid';
    const infoCard=byId('bankUnit')?.closest('.register-card');
    if(infoCard)infoCard.style.display='block';
    const qType=byId('bankQuestionType')?.value==='choice';
    const countWrap=byId('bankChoiceCountWrap'),choicesWrap=byId('bankChoicesWrap');
    if(countWrap)countWrap.style.display=qType?'block':'none';
    if(choicesWrap)choicesWrap.style.display=qType?'block':'none';
    if(typeof originalBankSourceChanged==='function') {
      // 기존 모듈이 담당하는 표시 상태는 위에서 재설정한 상태를 덮지 않도록 호출하지 않습니다.
    }
  };
  modeSelect?.addEventListener('change',()=>window.bankSourceChanged());
  byId('bankQuestionType')?.addEventListener('change',()=>{
    const isChoice=byId('bankQuestionType').value==='choice';
    if(byId('bankChoiceCountWrap'))byId('bankChoiceCountWrap').style.display=isChoice?'block':'none';
    if(byId('bankChoicesWrap'))byId('bankChoicesWrap').style.display=isChoice?'block':'none';
    if(isChoice)updateChoiceFields(true);
  });
  byId('bankChoiceCount')?.addEventListener('change',()=>updateChoiceFields(true));
  if(byId('bankChoiceCount'))updateChoiceFields(false);
  window.bankSourceChanged();

  // 문제 등록 직전에 동적 보기 입력칸을 기존 저장 로직이 읽는 필드로 동기화합니다.
  const saveProblemButton=byId('saveProblem');
  if(saveProblemButton){
    const originalSave=saveProblemButton.onclick;
    saveProblemButton.onclick=async function(){
      syncChoiceValues();
      if(modeSelect?.value==='custom'&&byId('bankQuestionType')?.value==='choice'){
        const n=Number(byId('bankChoiceCount')?.value)||5;
        const choices=(byId('bankChoices')?.value||'').split(/\r?\n/).map(x=>x.trim()).filter(Boolean);
        if(choices.length!==n){alert(`보기 ${n}개를 모두 입력해 주세요.`);return;}
      }
      if(typeof originalSave==='function')return await originalSave.call(this);
    };
  }

  // 학습 행 추가: 선택된 학생/날짜를 기준으로 계획을 확실히 생성·저장합니다.
  const addRow=byId('plannerAddRow');
  if(addRow){
    addRow.onclick=function(){
      const studentId=byId('plannerStudent')?.value;
      const date=byId('plannerDate')?.value;
      if(!studentId){alert('먼저 학생을 선택해 주세요.');return;}
      if(!date){alert('학습 날짜를 선택해 주세요.');return;}
      let plan=(db.planners||[]).find(p=>p.studentId===studentId&&p.date===date);
      if(!plan){
        plan={id:typeof uid==='function'?uid():('p'+Date.now()),studentId,date,weekday:typeof weekdayKo==='function'?weekdayKo(date):'',startTime:'',endTime:'',totalTime:'',rows:[],created:Date.now(),updated:Date.now()};
        db.planners.push(plan);
      }
      if(!Array.isArray(plan.rows))plan.rows=[];
      plan.rows.push({id:typeof uid==='function'?uid():('r'+Date.now()),subject:'',bookId:'',stage:'',studyAmount:'',done:false});
      plan.updated=Date.now();window.activePlannerId=plan.id;
      if(typeof activePlannerId!=='undefined')activePlannerId=plan.id;
      const ok=save();
      if(ok){if(byId('plannerStart'))byId('plannerStart').value=plan.startTime||'';if(byId('plannerEnd'))byId('plannerEnd').value=plan.endTime||'';if(byId('plannerDuration'))byId('plannerDuration').value=plan.totalTime||'';renderPlannerRows();if(typeof renderIntegratedHistory==='function')renderIntegratedHistory();}
      else alert('학습 행을 저장하지 못했습니다. 백업과 저장 공간을 확인해 주세요.');
    };
  }

  // 문제 선택 목록의 체크박스 크기와 본문 정렬은 CSS에서 보정합니다.

  // 채점 결과: 오답 문제지는 오답만, 정답지는 전체 문항의 정답을 보여 줍니다.
  window.renderAssessmentResults=function(a){
    const host=byId('assessmentResultList');if(!host)return;
    host.innerHTML=(a.results||[]).map(r=>{
      const st=(db.students||[]).find(x=>x.id===r.studentId);if(!st)return '';
      const wrong=(a.questions||[]).filter((q,i)=>!r.marks?.[i]);
      return `<div class="assessment-result-row"><div class="grow"><b>${esc(st.name)} · ${assessmentScore(a,r)}점</b><br><small>평가일 ${esc(r.assessmentDate||'미입력')} · 오답 ${wrong.length}문항</small></div><button class="btn" ${wrong.length?'':'disabled'} onclick="previewAssessmentOutput('${a.id}','${st.id}','wrong')">오답 문제지 미리보기</button><button class="btn primary" onclick="previewAssessmentOutput('${a.id}','${st.id}','answer')">정답지 미리보기</button></div>`;
    }).join('')||'<p class="hint">아직 채점 결과가 저장되지 않았습니다.</p>';
  };
  window.previewAssessmentOutput=function(assessmentId,studentId,kind){
    const a=(db.assessments||[]).find(x=>x.id===assessmentId);
    const r=a&&assessmentResult(a,studentId);
    const st=(db.students||[]).find(x=>x.id===studentId);
    if(!a||!r||!st){alert('평가지 또는 채점 결과를 찾을 수 없습니다. 먼저 채점 결과를 저장해 주세요.');return;}
    const selected=kind==='answer'?(a.questions||[]):(a.questions||[]).filter((q,i)=>!r.marks?.[i]);
    if(!selected.length){alert('이 학생은 오답이 없습니다.');return;}
    const resolved=selected.map(q=>{
      const p=(db.problems||[]).find(x=>x.id===q.problemId)||{};
      const images=q.images?.length?q.images:(q.image?[q.image]:(p.images?.length?p.images:(p.image?[p.image]:[])));
      return {...p,...q,images,questionText:q.questionText||p.questionText||'',choices:q.choices?.length?q.choices:(p.choices||[]),answer:q.answer||p.answer||'',explanation:q.explanation||p.explanation||'',questionType:q.questionType||p.questionType||'image'};
    });
    const title=kind==='answer'?'정답지':'오답 문제지';
    const info=`<span>이름: ${esc(st.name)}</span><span>평가: ${esc(a.title)}</span><span>채점일: ${esc(r.assessmentDate||'미입력')}</span><span>점수: ${assessmentScore(a,r)}점</span>`;
    const pages=[];let page=[],height=0;
    resolved.forEach((q,i)=>{const estimate=(q.images?.length?90:42);if(height+estimate>220&&page.length){pages.push(page);page=[];height=0;}page.push({...q,_displayNumber:i+1});height+=estimate;});
    if(page.length)pages.push(page);
    const root=byId('printRoot');
    root.innerHTML=`<div class="builder-preview-actions no-print"><span class="hint">${title} · A4 미리보기</span><button class="btn primary" id="resultPreviewPrint">인쇄하기</button><button class="btn" id="resultPreviewClose">닫기</button></div>`+
      pages.map((items,pi)=>`<div class="builder-preview-page"><div class="builder-preview-head">${a.logo?`<img class="builder-preview-logo" src="${a.logo}">`:'<div class="builder-preview-logo">로고</div>'}<div><div class="builder-preview-title">${esc(a.title)} ${title}</div><div style="text-align:center">${esc(a.orgName||'')}</div></div></div><div class="builder-preview-info">${info}</div>${items.map(q=>buildQuestionHtml(q,q._displayNumber,kind==='answer')).join('')}<div style="text-align:right;font-size:8pt">${pi+1}/${pages.length}</div></div>`).join('');
    root.classList.remove('printing');root.classList.add('builder-previewing');
    byId('resultPreviewPrint').onclick=()=>window.print();
    byId('resultPreviewClose').onclick=()=>{root.classList.remove('builder-previewing');root.innerHTML='';};
  };
})();


// ===== v1.6.3: HTML 저장공간, 문제은행, 실시간 미리보기, 학생 통합관리 =====
(function(){
  const $id=id=>document.getElementById(id);

  // 1) HTML 단독 실행 시 localStorage 용량 제한을 넘으면 IndexedDB에 보관합니다.
  async function restoreHtmlLearningData(){
    if(window.desktopStore)return;
    try{
      const saved=await readHtmlLearningDb();
      if(!saved?.payload)return;
      const restored=JSON.parse(saved.payload);
      if(!restored||!Array.isArray(restored.students))return;
      // Restore older IndexedDB snapshots without discarding notes created in the current session.
      const currentWrongNotes=Array.isArray(db.wrongNotes)?db.wrongNotes:[];
      const restoredWrongNotes=Array.isArray(restored.wrongNotes)?restored.wrongNotes:[];
      const noteMap=new Map();
      [...restoredWrongNotes,...currentWrongNotes].forEach(n=>{if(n&&n.id!=null)noteMap.set(String(n.id),n);});
      db=restored;
      db.wrongNotes=[...noteMap.values()];
      db.students=Array.isArray(db.students)?db.students:[];
      db.books=Array.isArray(db.books)?db.books:[];
      db.wrongs=Array.isArray(db.wrongs)?db.wrongs:[];
      db.problems=Array.isArray(db.problems)?db.problems:[];
      db.planners=Array.isArray(db.planners)?db.planners:[];
      db.plannerTemplates=Array.isArray(db.plannerTemplates)?db.plannerTemplates:[];
      db.assessments=Array.isArray(db.assessments)?db.assessments:[];
      htmlStorageMode='idb';
      refresh();
      renderStudents();
      loadPlanner();
      renderWrongNotebookBuilder();
      renderAssessmentBuilder();
      if(typeof renderAssessmentList==='function')renderAssessmentList();
      if(typeof renderIntegratedHistory==='function')renderIntegratedHistory();
      renderStudentOverview($id('plannerStudent')?.value||'');
      const status=$id('saveStatus');if(status)status.textContent='기존 브라우저 저장 데이터 불러오기 완료';
    }catch(err){console.warn('IndexedDB 기존 데이터 복원 건너뜀:',err)}
  }

  // 2) 문제은행 등록 방식에 따라 PDF와 입력 폼을 분리합니다.
  function applyBankMode(){
    const isBook=$id('bankSourceType')?.value==='workbook';
    const layout=$id('problemBank')?.querySelector('.register-layout');
    const left=$id('problemBank')?.querySelector('.register-left');
    const right=$id('problemBank')?.querySelector('.register-right');
    if(layout)layout.style.gridTemplateColumns=isBook?'minmax(280px,.85fr) minmax(0,1.5fr)':'minmax(0,1fr)';
    if(left)left.style.display=isBook?'block':'none';
    if(right){right.style.gridColumn=isBook?'auto':'1';right.style.gridTemplateColumns='minmax(0,1fr) minmax(260px,.85fr)'}
    if($id('bankWorkbookFields'))$id('bankWorkbookFields').style.display=isBook?'grid':'none';
    if($id('bankSubjectSelectWrap'))$id('bankSubjectSelectWrap').style.display=isBook?'block':'none';
    if($id('bankSubjectTextWrap'))$id('bankSubjectTextWrap').style.display=isBook?'none':'block';
    if($id('bankManualFields'))$id('bankManualFields').style.display=isBook?'none':'block';
    const pdfCard=$id('pdfViewport')?.closest('.register-card');
    if(pdfCard)pdfCard.style.display=isBook?'block':'none';
    applyQuestionType();
  }
  function applyQuestionType(){
    const isChoice=$id('bankQuestionType')?.value==='choice';
    if($id('bankChoiceCountWrap'))$id('bankChoiceCountWrap').style.display=isChoice?'block':'none';
    if($id('bankChoicesWrap'))$id('bankChoicesWrap').style.display=isChoice?'block':'none';
    if($id('bankAnswerTextWrap'))$id('bankAnswerTextWrap').style.display=isChoice?'none':'block';
    if(isChoice)renderChoiceFields(true);
  }

  // 3) 객관식 보기 칸을 선택 개수만큼 생성하고 정답은 보기 옆 체크로 고릅니다.
  function currentChoiceValues(){
    return [...($id('bankChoicesFields')?.querySelectorAll('input[type="text"]')||[])].map(x=>x.value);
  }
  function renderChoiceFields(preserve=true){
    const host=$id('bankChoicesFields'),legacy=$id('bankChoices'),countEl=$id('bankChoiceCount');
    if(!host||!legacy||!countEl)return;
    const old=currentChoiceValues();
    const fromLegacy=(legacy.value||'').split(/\r?\n/);
    const values=preserve?(old.length?old:fromLegacy):[];
    const checked=host.querySelector('.bank-choice-correct input:checked')?.dataset.index||'';
    const count=Math.max(2,Math.min(5,Number(countEl.value)||5));
    host.innerHTML=Array.from({length:count},(_,i)=>`<div class="bank-choice-row"><input type="text" data-choice-index="${i}" placeholder="${i+1}번 보기 내용을 입력하세요" value="${escapeAttr(values[i]||'')}"><label class="bank-choice-correct"><input type="checkbox" class="bank-correct-check" data-index="${i}" ${String(i)===String(checked)?'checked':''}> 정답</label></div>`).join('');
    host.querySelectorAll('input[type="text"]').forEach(x=>x.addEventListener('input',syncChoiceFields));
    host.querySelectorAll('.bank-correct-check').forEach(x=>x.addEventListener('change',()=>{
      if(x.checked)host.querySelectorAll('.bank-correct-check').forEach(other=>{if(other!==x)other.checked=false});
      syncChoiceFields();
    }));
    syncChoiceFields();
  }
  function escapeAttr(value){return String(value).replace(/&/g,'&amp;').replace(/"/g,'&quot;').replace(/</g,'&lt;').replace(/>/g,'&gt;')}
  function syncChoiceFields(){
    const host=$id('bankChoicesFields'),legacy=$id('bankChoices');
    if(!host||!legacy)return;
    const values=[...host.querySelectorAll('input[type="text"]')].map(x=>x.value.trim());
    legacy.value=values.join('\n');
    const selected=host.querySelector('.bank-correct-check:checked');
    if(selected){
      const i=Number(selected.dataset.index),v=values[i]||'';
      $id('bankAnswerCustom').value=`${i+1}번${v?'. '+v:''}`;
    }else if($id('bankQuestionType')?.value==='choice')$id('bankAnswerCustom').value='';
  }
  $id('bankSourceType')?.addEventListener('change',applyBankMode);
  $id('bankQuestionType')?.addEventListener('change',applyQuestionType);
  $id('bankChoiceCount')?.addEventListener('change',()=>renderChoiceFields(true));
  applyBankMode();
  renderChoiceFields(false);

  // 객관식은 모든 보기 입력 및 정답 1개 체크가 필수입니다.
  const saveBankButton=$id('saveProblem');
  if(saveBankButton){
    const oldSaveHandler=saveBankButton.onclick;
    saveBankButton.onclick=async function(){
      if($id('bankSourceType').value==='custom'&&!$id('bankUnit').value.trim()){alert('직접 만든 문제는 과목과 단원을 반드시 입력해 주세요.');return}
      if($id('bankSourceType').value==='custom'&&$id('bankQuestionType').value==='choice'){
        syncChoiceFields();
        const vals=currentChoiceValues().map(x=>x.trim());
        const checked=$id('bankChoicesFields').querySelectorAll('.bank-correct-check:checked').length;
        if(vals.length!==Number($id('bankChoiceCount').value)||vals.some(x=>!x)){alert('선택한 개수만큼 모든 보기를 입력해 주세요.');return}
        if(checked!==1){alert('정답 보기를 하나만 체크해 주세요.');return}
      }
      const before=Number(db.problems.length);
      if(typeof oldSaveHandler==='function')await oldSaveHandler.call(this);
      if(Number(db.problems.length)>before){
        renderChoiceFields(false);
        applyQuestionType();
        renderUnifiedBank();
      }
    };
  }

  // 4) 오답노트와 평가지 문제 선택 시 오른쪽 미리보기를 즉시 갱신합니다.
  function renderLiveQuestionPreview(hostId,ids,title,subTitle){
    const host=$id(hostId);if(!host)return;
    const content=host.querySelector('.builder-live-preview-content');if(!content)return;
    const qs=(ids||[]).map(id=>db.problems.find(p=>String(p.id)===String(id))).filter(Boolean);
    if(!qs.length){content.innerHTML='<p class="hint">문제를 선택하면 여기에 바로 표시됩니다.</p>';return}
    content.innerHTML=`<div class="builder-live-preview-heading"><b>${escapeHtml(title)}</b><div class="hint">${escapeHtml(subTitle||'')} · ${qs.length}문항</div></div>`+
      qs.map((q,i)=>buildQuestionHtml(q,i+1,false)).join('');
  }
  function escapeHtml(value){return String(value??'').replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;').replace(/'/g,'&#39;')}
  const oldRenderWrong=renderWrongNotebookBuilder;
  renderWrongNotebookBuilder=function(){
    oldRenderWrong();
    // 학생별 오답노트는 문제은행 선택 배열(wnSelectedIds)이 아니라
    // 오답 목록에서 선택·정렬한 selectedWrongRows를 기준으로 미리보기를 갱신합니다.
    if(typeof renderWrongLivePreview==='function') renderWrongLivePreview();
  };
  const oldRenderAssessment=renderAssessmentBuilder;
  renderAssessmentBuilder=function(){
    oldRenderAssessment();
    const title=$id('abTitle')?.value.trim()||'새 평가지';
    renderLiveQuestionPreview('abLivePreview',abSelectedIds,title,$id('abSubject')?.value||'');
  };
  ['abTitle','abSubject','abGrade','abTerm','abUnit','abOrgName','abStudentName'].forEach(id=>$id(id)?.addEventListener('input',()=>renderLiveQuestionPreview('abLivePreview',abSelectedIds,$id('abTitle').value.trim()||'새 평가지',$id('abSubject').value)));
  renderWrongNotebookBuilder();
  renderAssessmentBuilder();

  // 5) 학생관리: 평가 기록 한 곳에서 자동 채점 결과와 직접 입력 점수를 함께 관리합니다.
  db.studentEvaluationRecords=Array.isArray(db.studentEvaluationRecords)?db.studentEvaluationRecords:[];
  let activeStudentEvalEditId='';
  let activeEvalSubjectFilter='';
  let activeEvalUnitFilter='';
  window.renderStudentOverview=function(studentId){
    const host=$id('studentOverviewDashboard');if(!host)return;
    // IndexedDB 복원 과정에서 db 객체가 교체될 수 있으므로 항상 배열을 보장합니다.
    db.studentEvaluationRecords=Array.isArray(db.studentEvaluationRecords)?db.studentEvaluationRecords:[];
    const st=db.students.find(x=>x.id===studentId);
    if(!st){host.innerHTML='<div class="student-overview-empty">학생을 선택하면 과목·단원별 평가 기록을 확인하고 점수를 직접 입력할 수 있습니다.</div>';return}
    const manual=db.studentEvaluationRecords.filter(x=>x.studentId===studentId).map(x=>({
      id:x.id,manual:true,title:x.title||'직접 입력',date:x.date||'',subject:x.subject||'과목 미지정',
      unit:x.unit||'단원 미지정',score:Number(x.score)||0,max:Number(x.max)||100,
      pct:Number(x.max)>0?Math.max(0,Math.min(100,Math.round((Number(x.score)||0)/Number(x.max)*100))):0
    }));
    const automatic=(db.assessments||[]).map(a=>{
      const r=assessmentResult(a,studentId);
      if(!r||!(r.graded||(Array.isArray(r.marks)&&r.marks.length>0)))return null;
      const questions=Array.isArray(a.questions)?a.questions:[];
      const max=questions.reduce((sum,q)=>sum+(Number(q.points)||0),0);
      const score=assessmentScore(a,r);
      const subject=a.subject||questions.find(q=>q.subject)?.subject||'과목 미지정';
      const unit=a.unit||questions.find(q=>q.unit)?.unit||'단원 미지정';
      const date=r.assessmentDate||a.date||'';
      return {id:a.id,manual:false,title:a.title||unit,date,subject,unit,score,max,pct:max?Math.max(0,Math.min(100,Math.round(score/max*100))):0};
    }).filter(Boolean);
    const scores=[...manual,...automatic].sort((a,b)=>String(b.date||'').localeCompare(String(a.date||'')));
    const subjectNames=[...new Set(scores.map(x=>x.subject))].sort((a,b)=>a.localeCompare(b,'ko'));
    if(activeEvalSubjectFilter&&!subjectNames.includes(activeEvalSubjectFilter))activeEvalSubjectFilter='';
    const availableUnits=[...new Set(scores.filter(x=>!activeEvalSubjectFilter||x.subject===activeEvalSubjectFilter).map(x=>x.unit))].sort((a,b)=>a.localeCompare(b,'ko',{numeric:true}));
    if(activeEvalUnitFilter&&!availableUnits.includes(activeEvalUnitFilter))activeEvalUnitFilter='';
    const filteredScores=scores.filter(x=>(!activeEvalSubjectFilter||x.subject===activeEvalSubjectFilter)&&(!activeEvalUnitFilter||x.unit===activeEvalUnitFilter));
    const grouped=new Map();
    filteredScores.forEach(x=>{
      if(!grouped.has(x.subject))grouped.set(x.subject,new Map());
      const units=grouped.get(x.subject);
      if(!units.has(x.unit))units.set(x.unit,[]);
      units.get(x.unit).push(x);
    });
    const subjectFilterOptions=['<option value="">전체 과목</option>',...subjectNames.map(v=>`<option value="${escapeHtml(v)}" ${v===activeEvalSubjectFilter?'selected':''}>${escapeHtml(v)}</option>`) ].join('');
    const unitFilterOptions=['<option value="">전체 단원</option>',...availableUnits.map(v=>`<option value="${escapeHtml(v)}" ${v===activeEvalUnitFilter?'selected':''}>${escapeHtml(v)}</option>`) ].join('');
    const subjectHtml=[...grouped.entries()].sort((a,b)=>a[0].localeCompare(b[0],'ko')).map(([subject,units])=>{
      const count=[...units.values()].reduce((n,arr)=>n+arr.length,0);
      const unitHtml=[...units.entries()].sort((a,b)=>a[0].localeCompare(b[0],'ko',{numeric:true})).map(([unit,items])=>
        `<div class="assessment-unit-group"><div class="assessment-unit-title">${escapeHtml(unit)}</div>${items.map(x=>
          `<div class="assessment-chart-row"><div class="assessment-chart-meta"><span class="assessment-chart-name">${escapeHtml(x.title)}<small>${escapeHtml(x.date||'평가일 미입력')}${x.manual?' · 직접 입력':' · 평가지 채점'}</small></span><b>${x.score}점 / ${x.max}점 <em>${x.pct}%</em>${x.manual?` <button type="button" class="smallbtn" data-eval-edit="${escapeHtml(x.id)}">수정</button> <button type="button" class="smallbtn" data-eval-delete="${escapeHtml(x.id)}">삭제</button>`:''}</b></div><div class="assessment-chart-track" role="img" aria-label="${escapeHtml(x.subject)} ${escapeHtml(x.unit)} ${x.pct}%"><span style="width:${x.pct}%"></span></div></div>`
        ).join('')}</div>`
      ).join('');
      return `<section class="assessment-subject-group"><div class="assessment-subject-title"><b>${escapeHtml(subject)}</b><span>${count}회 기록</span></div>${unitHtml}</section>`;
    }).join('');
    // 학생별 과목 현재 수준은 평가 점수와 별도로 관리합니다.
    db.studentSubjectLevels=Array.isArray(db.studentSubjectLevels)?db.studentSubjectLevels:[];
    let currentLevelRows=db.studentSubjectLevels.filter(x=>x.studentId===studentId);
    if(!currentLevelRows.length){
      const firstRow={id:uidSafe(),studentId,subject:'',level:'',createdAt:Date.now(),updatedAt:Date.now()};
      db.studentSubjectLevels.push(firstRow);currentLevelRows=[firstRow];
    }
    const currentLevelRowsHtml=currentLevelRows.map((row,index)=>`<div class="student-current-level-row">
      <label>과목<input type="text" data-current-subject="${escapeHtml(row.id)}" placeholder="예: 수학" value="${escapeHtml(row.subject||'')}"></label>
      <label>현재 수준<textarea rows="3" data-current-level="${escapeHtml(row.id)}" placeholder="현재 학습 상태와 보완할 점을 자세히 적어 주세요.">${escapeHtml(row.level||'')}</textarea></label>
    </div>`).join('');
    const editId=activeStudentEvalEditId;
    const editRecord=editId?db.studentEvaluationRecords.find(x=>x.id===editId&&x.studentId===studentId):null;
    host.innerHTML=`<section class="student-overview-card assessment-record-card">
      <div class="assessment-card-heading"><b>평가 기록</b><span>과목·단원별 점수 관리</span></div>
      <div class="student-eval-entry">
        <div class="student-eval-entry-title">${editId?'평가 기록 수정':'평가 점수 직접 입력'}</div>
        <div class="student-eval-form-grid">
          <div><label for="studentEvalDate">평가일</label><input id="studentEvalDate" type="date" value="${escapeHtml(editRecord?.date||todayISO())}"></div>
          <div><label for="studentEvalSubject">과목</label><input id="studentEvalSubject" list="studentEvalSubjects" placeholder="예: 수학" value="${escapeHtml(editRecord?.subject||'')}"><datalist id="studentEvalSubjects">${[...new Set(db.books.map(b=>b.subject).filter(Boolean))].map(v=>`<option value="${escapeHtml(v)}"></option>`).join('')}</datalist></div>
          <div><label for="studentEvalUnit">단원</label><input id="studentEvalUnit" list="studentEvalUnits" placeholder="예: 3단원 분수" value="${escapeHtml(editRecord?.unit||'')}"><datalist id="studentEvalUnits">${[...new Set(db.books.flatMap(b=>Array.isArray(b.units)?b.units:[]).filter(Boolean))].map(v=>`<option value="${escapeHtml(v)}"></option>`).join('')}</datalist></div>
          <div><label for="studentEvalTitle">평가지 제목</label><input id="studentEvalTitle" placeholder="예: 3단원 단원평가 / 수학 문제집 42쪽" value="${escapeHtml(editRecord?.title||'')}"></div>
          <div><label for="studentEvalScore">점수</label><input id="studentEvalScore" type="number" min="0" step="any" placeholder="예: 85" value="${escapeHtml(editRecord?editRecord.score:'')}"></div>
          <div><label for="studentEvalMax">만점</label><input id="studentEvalMax" type="number" min="0.01" step="any" value="${escapeHtml(editRecord?editRecord.max:100)}"></div>
          <div class="student-eval-actions"><button type="button" class="btn primary" id="studentEvalSave">${editId?'수정 저장':'평가 기록 추가'}</button>${editId?'<button type="button" class="btn" id="studentEvalCancel">취소</button>':''}</div>
        </div>
        <p id="studentEvalFeedback" class="hint" role="status">과목·단원·평가지 제목과 점수를 입력한 뒤 추가 버튼을 눌러 주세요. 제목을 비우면 과목과 단원 이름으로 자동 저장됩니다.</p>
        <p class="hint">평가지에서 채점한 결과도 이곳에 함께 표시됩니다.</p>
      </div>
      ${scores.length?`<div class="assessment-record-filters"><label>과목별 보기<select id="studentEvalSubjectFilter">${subjectFilterOptions}</select></label><label>단원별 보기<select id="studentEvalUnitFilter">${unitFilterOptions}</select></label><span class="assessment-filter-count">전체 ${scores.length}회 중 ${filteredScores.length}회 표시</span></div>${filteredScores.length?subjectHtml:'<p class="hint">선택한 과목·단원에 해당하는 평가 기록이 없습니다.</p>'}`:'<p class="hint">아직 평가 기록이 없습니다. 위에서 첫 평가 점수를 입력해 보세요.</p>'}
    </section>
    <section class="student-overview-card student-current-level-panel">
      <h4>과목별 현재 수준</h4>
      ${currentLevelRowsHtml}
      <button type="button" class="btn" id="studentCurrentLevelAdd">+ 행 추가</button>
    </section>`;
    // 과목·단원 필터는 조회 목록만 바꾸며, 입력 중인 내용은 유지합니다.
    const preserveEvalForm=()=>Object.fromEntries(['studentEvalDate','studentEvalSubject','studentEvalUnit','studentEvalTitle','studentEvalScore','studentEvalMax'].map(id=>[id,$id(id)?.value??'']));
    const restoreEvalForm=values=>Object.entries(values).forEach(([id,value])=>{const el=$id(id);if(el)el.value=value});
    $id('studentEvalSubjectFilter')?.addEventListener('change',e=>{const values=preserveEvalForm();activeEvalSubjectFilter=e.target.value;activeEvalUnitFilter='';window.renderStudentOverview(studentId);restoreEvalForm(values)});
    $id('studentEvalUnitFilter')?.addEventListener('change',e=>{const values=preserveEvalForm();activeEvalUnitFilter=e.target.value;window.renderStudentOverview(studentId);restoreEvalForm(values)});
    // 과목과 현재 수준은 행 단위로 저장합니다. 평가 점수 입력·조회 영역은 그대로 둡니다.
    host.querySelectorAll('[data-current-subject]').forEach(input=>input.addEventListener('change',()=>{
      const row=db.studentSubjectLevels.find(x=>x.id===input.dataset.currentSubject&&x.studentId===studentId);if(!row)return;
      row.subject=input.value.trim();row.updatedAt=Date.now();save();
    }));
    host.querySelectorAll('[data-current-level]').forEach(input=>{
      const resizeLevelField=()=>{input.style.height='38px';input.style.height=Math.max(38,input.scrollHeight)+'px'};
      resizeLevelField();
      input.addEventListener('input',resizeLevelField);
      input.addEventListener('change',()=>{
        const row=db.studentSubjectLevels.find(x=>x.id===input.dataset.currentLevel&&x.studentId===studentId);if(!row)return;
        row.level=input.value.trim();row.updatedAt=Date.now();save();
      });
    });
    $id('studentCurrentLevelAdd')?.addEventListener('click',()=>{
      db.studentSubjectLevels=Array.isArray(db.studentSubjectLevels)?db.studentSubjectLevels:[];
      db.studentSubjectLevels.push({id:uidSafe(),studentId,subject:'',level:'',createdAt:Date.now(),updatedAt:Date.now()});
      save();window.renderStudentOverview(studentId);
    });
    // Form save/cancel and record actions are rebound after each render.
    const evalSaveButton=$id('studentEvalSave');
    if(evalSaveButton)evalSaveButton.onclick=()=>{
      try{
        const date=$id('studentEvalDate')?.value||todayISO();
        const subject=($id('studentEvalSubject')?.value||'').trim();
        const unit=($id('studentEvalUnit')?.value||'').trim();
        const enteredTitle=($id('studentEvalTitle')?.value||'').trim();
        const title=enteredTitle||(subject&&unit?`${subject} ${unit}`:'');
        const score=$id('studentEvalScore')?.value??'';
        const max=$id('studentEvalMax')?.value??'100';
        const feedback=$id('studentEvalFeedback');
        if(!subject||!unit||score===''||max===''||!Number.isFinite(Number(score))||!Number.isFinite(Number(max))||Number(max)<=0||Number(score)<0||Number(score)>Number(max)){
          if(feedback)feedback.textContent='과목, 단원, 점수와 만점을 확인해 주세요. 점수는 만점을 넘을 수 없습니다.';
          return;
        }
        // 비동기 저장 데이터 복원 뒤 db 객체가 바뀌어도 추가 대상 배열을 보장합니다.
        db.studentEvaluationRecords=Array.isArray(db.studentEvaluationRecords)?db.studentEvaluationRecords:[];
        const id=activeStudentEvalEditId;
        if(id){
          const rec=db.studentEvaluationRecords.find(x=>x.id===id&&x.studentId===studentId);
          if(!rec){if(feedback)feedback.textContent='수정할 평가 기록을 찾지 못했어요. 새 기록으로 다시 추가해 주세요.';return;}
          Object.assign(rec,{date,subject,unit,title,score:Number(score),max:Number(max)});
        }else{
          db.studentEvaluationRecords.push({id:uidSafe(),studentId,date,subject,unit,title,score:Number(score),max:Number(max),createdAt:Date.now()});
        }
        activeStudentEvalEditId='';
        const saved=save();
        window.renderStudentOverview(studentId);
        const status=$id('saveStatus');
        if(saved===false){
          const fb=$id('studentEvalFeedback');if(fb)fb.textContent='기록은 화면에 추가했지만 저장 과정에서 오류가 발생했어요. 백업 저장을 확인해 주세요.';
          if(status)status.textContent='저장 오류 · 백업을 확인해 주세요';
        }else{
          const fb=$id('studentEvalFeedback');if(fb)fb.textContent='평가 기록을 추가했어요.';
        }
      }catch(err){
        console.error('평가 기록 저장 오류:',err);
        const feedback=$id('studentEvalFeedback');
        if(feedback)feedback.textContent='평가 기록 저장 중 오류가 발생했어요: '+(err&&err.message?err.message:'알 수 없는 오류');
      }
    };
    $id('studentEvalCancel')?.addEventListener('click',()=>{
      activeStudentEvalEditId='';window.renderStudentOverview(studentId);
    });
    host.querySelectorAll('[data-eval-edit]').forEach(btn=>btn.addEventListener('click',()=>{
      const rec=db.studentEvaluationRecords.find(x=>x.id===btn.dataset.evalEdit&&x.studentId===studentId);if(!rec)return;
      activeStudentEvalEditId=rec.id;window.renderStudentOverview(studentId);
    }));
    host.querySelectorAll('[data-eval-delete]').forEach(btn=>btn.addEventListener('click',()=>{
      if(!confirm('이 평가 기록을 삭제할까요?'))return;
      db.studentEvaluationRecords=db.studentEvaluationRecords.filter(x=>!(x.id===btn.dataset.evalDelete&&x.studentId===studentId));save();window.renderStudentOverview(studentId);
    }));
  };
  $id('plannerStudent')?.addEventListener('change',()=>renderStudentOverview($id('plannerStudent').value));
  $id('addStudent')?.addEventListener('click',()=>setTimeout(()=>{
    loadPlanner();
    renderStudentOverview($id('plannerStudent').value||'');
  },0));
  const oldLoadPlannerForOverview=loadPlanner;
  loadPlanner=function(){oldLoadPlannerForOverview();renderStudentOverview($id('plannerStudent')?.value||'')};
  const oldAssessmentScoreSave=$id('assessmentSaveScores')?.onclick;
  if($id('assessmentSaveScores'))$id('assessmentSaveScores').onclick=function(){if(typeof oldAssessmentScoreSave==='function')oldAssessmentScoreSave.call(this);renderStudentOverview($id('plannerStudent')?.value||'')};
  // 처음 열 때는 학생을 자동 선택하지 않고 '학생 선택' 상태로 시작합니다.
  renderStudentOverview($id('plannerStudent')?.value||'');

  // 기존 데이터가 HTML 실행환경의 IndexedDB에 저장되어 있다면 localStorage보다 우선 복원합니다.
  restoreHtmlLearningData();
})();
