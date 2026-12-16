

const $=id=>document.getElementById(id);
const todayISO=()=>{const d=new Date();return `${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}-${String(d.getDate()).padStart(2,'0')}`};
let storageLoadFailed=false;const load=()=>{try{const raw=window.desktopStore?window.desktopStore.getItem('wrongNoteData'):localStorage.getItem('wrongNoteData');if(window.desktopStore&&raw===null)throw new Error('저장 데이터가 비어 있거나 읽기에 실패했습니다. 보호를 위해 저장을 차단합니다.');return JSON.parse(raw||'{"students":[],"books":[],"wrongs":[]}')}catch(e){storageLoadFailed=true;console.error('데이터 읽기 오류:',e);if(window.desktopStore){alert('저장 데이터를 읽지 못했습니다. 빈 데이터로 작업을 시작하지만 기존 데이터 보호를 위해 저장은 차단됩니다. 데이터 폴더와 백업을 확인해 주세요.')}return {students:[],books:[],wrongs:[]}}};
let db=load(),pdfDoc=null,pdfPage=1,crop=null,dragStart=null,selected=new Set(),uploadedImage=null,appliedSearch='',selectedBankProblemIds=new Set();
db.problems=Array.isArray(db.problems)?db.problems:[];
for(const problem of db.problems){if(!problem.sourceType&&problem.bookName)problem.sourceType='workbook';if(problem.sourceType==='workbook'&&!problem.sourceNumber)problem.sourceNumber=problem.number||'';if(!Array.isArray(problem.images)&&problem.image)problem.images=[problem.image];}
db.planners=Array.isArray(db.planners)?db.planners:[];
db.plannerTemplates=Array.isArray(db.plannerTemplates)?db.plannerTemplates:[];
db.assessments=Array.isArray(db.assessments)?db.assessments:[];
function problemKey(subject,bookName,page,number,grade=''){return [grade,subject,bookName,page,number].map(v=>String(v??'').trim().toLocaleLowerCase('ko')).join('||')}
function uidSafe(){return Date.now().toString(36)+Math.random().toString(36).slice(2,8)}
// 기존 오답 기록을 공통 문제은행 문제와 연결해 학생별 오답노트에서 이어서 관리합니다.
function linkLegacyWrongRecords(){
 for(const w of db.wrongs){
  const st=db.students.find(x=>x.id===w.studentId),grade=st?.grade||db.books.find(b=>b.id===w.bookId)?.grade||'';let problem=db.problems.find(p=>problemKey(p.subject,p.bookName,p.page,p.sourceNumber||p.number,p.grade||db.books.find(b=>b.name===p.bookName&&b.subject===p.subject)?.grade||'')===problemKey(w.subject,w.bookName,w.page,w.number,grade));
  if(!problem&&w.bookName){problem={id:uidSafe(),sourceType:'workbook',sourceLabel:'문제집 추출',subject:w.subject||'',bookName:w.bookName||'',unit:w.unit||'',page:w.page,number:w.number,sourceNumber:w.number,questionType:'image',image:w.image||'',images:w.image?[w.image]:[],created:w.created||Date.now()};db.problems.push(problem)}
  if(problem&&!w.problemId)w.problemId=problem.id;
  if(problem&&w.image&&!problem.image){problem.image=w.image;problem.images=Array.isArray(problem.images)?problem.images:[w.image]}
 }
}
// v1.15.21 stabilization: do not auto-link or mutate student wrong records on startup.
let storageWarningShown=false;
let htmlStorageMode='local',htmlIdbQueue=Promise.resolve();
function openHtmlLearningDb(){return new Promise((resolve,reject)=>{if(!window.indexedDB)return reject(new Error('이 브라우저에서 IndexedDB를 사용할 수 없습니다.'));const req=indexedDB.open('NayunLearningManager',1);req.onupgradeneeded=()=>{const d=req.result;if(!d.objectStoreNames.contains('records'))d.createObjectStore('records',{keyPath:'id'})};req.onsuccess=()=>resolve(req.result);req.onerror=()=>reject(req.error||new Error('IndexedDB 열기 실패'))})}
function writeHtmlLearningDb(payload){htmlIdbQueue=htmlIdbQueue.catch(()=>{}).then(async()=>{const d=await openHtmlLearningDb();await new Promise((resolve,reject)=>{const tx=d.transaction('records','readwrite');tx.objectStore('records').put({id:'wrongNoteData',payload,updatedAt:Date.now()});tx.oncomplete=resolve;tx.onerror=()=>reject(tx.error||new Error('IndexedDB 저장 실패'));tx.onabort=()=>reject(tx.error||new Error('IndexedDB 저장 중단'))});d.close()});return htmlIdbQueue}
function readHtmlLearningDb(){return openHtmlLearningDb().then(d=>new Promise((resolve,reject)=>{const tx=d.transaction('records','readonly'),req=tx.objectStore('records').get('wrongNoteData');req.onsuccess=()=>{const result=req.result;d.close();resolve(result||null)};req.onerror=()=>{d.close();reject(req.error||new Error('IndexedDB 읽기 실패'))}}))}
// v1.15.17: avoid storing a single identical image twice in image/images.
// Keep the legacy image field intact; readers already fall back to it when images is empty.
function compactDuplicateImageFields(root){
  const seen=new Set();
  function walk(value){
    if(!value||typeof value!=='object'||seen.has(value))return;
    seen.add(value);
    if(!Array.isArray(value)&&typeof value.image==='string'&&value.image&&Array.isArray(value.images)&&value.images.length===1&&value.images[0]===value.image){
      value.images=[];
    }
    for(const child of Object.values(value))walk(child);
  }
  walk(root);
}
// 이미지(data URL)를 파일로 옮기고 그 자리에 짧은 참조를 넣습니다. (데스크톱 앱에서만 / 새로 추가된 이미지만 처리됨)
function externalizeImages(root){
  if(!(window.desktopStore&&typeof window.desktopStore.putImage==='function'))return 0;
  const seen=new Set(),cache=new Map();let n=0;
  (function walk(v){
    if(!v||typeof v!=='object'||seen.has(v))return;
    seen.add(v);
    for(const k of Object.keys(v)){
      const x=v[k];
      if(typeof x==='string'){
        if(x.length>64&&x.startsWith('data:image/')){
          let ref=cache.get(x);
          if(ref===undefined){ref=window.desktopStore.putImage(x);cache.set(x,ref)}
          if(ref){v[k]=ref;n++}
        }
      }else if(x&&typeof x==='object')walk(x);
    }
  })(root);
  return n;
}
const save=()=>{if(storageLoadFailed){const status=$('saveStatus');if(status)status.textContent='저장 차단 · 기존 데이터 읽기 오류';alert('기존 저장 데이터를 읽지 못한 상태에서는 데이터 덮어쓰기를 방지하기 위해 저장할 수 없습니다. 백업을 복구한 뒤 다시 실행해 주세요.');return false}try{externalizeImages(db);compactDuplicateImageFields(db);const payload=JSON.stringify(db);if(window.desktopStore){const result=window.desktopStore.setItem('wrongNoteData',payload);if(!result||!result.ok)throw new Error(result?.error||'파일 저장 실패')}else if(htmlStorageMode==='idb'){writeHtmlLearningDb(payload).then(()=>{const s=$('saveStatus');if(s)s.textContent='자동 저장됨 · 브라우저 저장소'}).catch(err=>{console.error('IndexedDB 저장 오류:',err);const s=$('saveStatus');if(s)s.textContent='브라우저 저장 실패 · 백업 파일로 저장해 주세요';if(!storageWarningShown){storageWarningShown=true;alert('이 브라우저에서 자동 저장소를 사용할 수 없습니다. 계속 작업하기 전에 ‘백업 저장’을 눌러 데이터를 보관해 주세요.')}})}else{try{localStorage.setItem('wrongNoteData',payload)}catch(storageError){htmlStorageMode='idb';writeHtmlLearningDb(payload).then(()=>{const s=$('saveStatus');if(s)s.textContent='자동 저장됨 · 브라우저 저장소'}).catch(err=>{console.error('브라우저 저장 오류:',storageError,err);const s=$('saveStatus');if(s)s.textContent='저장 실패 · 백업 파일로 저장해 주세요';if(!storageWarningShown){storageWarningShown=true;alert('브라우저의 기본 저장 공간이 부족해 별도 저장소로 전환했어요. 저장이 완료되지 않으면 백업 파일로 보관해 주세요.')}})}}const status=$('saveStatus');if(status)status.textContent=htmlStorageMode==='idb'?'브라우저 저장소에 저장 중':'자동 저장됨 · '+new Date().toLocaleTimeString('ko-KR',{hour:'2-digit',minute:'2-digit'});return true}catch(err){console.error('자동 저장 오류:',err);const status=$('saveStatus');if(status)status.textContent='저장 오류 · 백업을 확인해 주세요';return false}};
function migrateSharedBooks(){
 // 예전 학생별 교재를 과목+교재명 기준의 공통 교재로 통합합니다.
 const canonical=new Map(),idMap=new Map(),merged=[];
 for(const book of db.books){
  const key=problemKey(book.subject,book.name,'','',book.grade||'');
  const existing=canonical.get(key);
  if(!existing){canonical.set(key,book);merged.push(book);idMap.set(book.id,book.id);delete book.studentId;continue;}
  idMap.set(book.id,existing.id);
  const units=[...(Array.isArray(existing.units)?existing.units:[]),...(Array.isArray(book.units)?book.units:[])];existing.units=[...new Map(units.map(v=>[String(v).trim().toLocaleLowerCase('ko'),String(v).trim()])).values()].filter(Boolean);
  if(!existing.pdfPath&&book.pdfPath){existing.pdfPath=book.pdfPath;existing.pdfName=book.pdfName;existing.pdfPageCount=book.pdfPageCount;}
 }
 db.books=merged;
 db.wrongs.forEach(w=>{if(w.bookId&&idMap.has(w.bookId))w.bookId=idMap.get(w.bookId);if(!w.bookId){const b=canonical.get(problemKey(w.subject,w.bookName,'','',''));if(b)w.bookId=b.id;}});
 db.planners.forEach(p=>(p.rows||[]).forEach(r=>{if(r.bookId&&idMap.has(r.bookId))r.bookId=idMap.get(r.bookId)}));
}
migrateSharedBooks();
normalizeBookUnits();
save();
const uid=()=>Date.now().toString(36)+Math.random().toString(36).slice(2,7);
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
function tab(name){document.querySelectorAll('.panel').forEach(x=>x.classList.toggle('active',x.id===name));document.querySelectorAll('nav button').forEach(x=>x.classList.toggle('active',x.dataset.tab===name));refresh();if(name==='planner')loadPlanner();if(name==='assessment')loadAssessmentPage();if(name==='wrongNotebookBuilder')renderWrongNotebookBuilder();if(name==='assessmentBuilder')renderAssessmentBuilder()}
document.querySelectorAll('nav button').forEach(b=>b.onclick=()=>tab(b.dataset.tab));
function refresh(){
 const keepWrongStudent=$('wrongStudent')?.value||'',keepWrongSubject=$('wrongSubject')?.value||'',keepWrongBook=$('wrongBook')?.value||'',keepFilterStudent=$('filterStudent')?.value||'',keepWnStudent=$('wnStudent')?.value||'';
 $('studentCount').textContent=db.students.length;$('bookCount').textContent=db.books.length;$('wrongCount').textContent=db.wrongs.length;
 const opts=(arr,placeholder)=>`<option value="">${placeholder}</option>`+arr.map(x=>`<option value="${x.id}">${esc(x.name)}</option>`).join('');
 ['wrongStudent','filterStudent'].forEach(id=>$(id).innerHTML=opts(db.students,id==='filterStudent'?'전체 학생':'학생 선택'));
 if($('wnStudent'))$('wnStudent').innerHTML=opts(db.students,'학생 선택');
 if(db.students.some(x=>x.id===keepWrongStudent))$('wrongStudent').value=keepWrongStudent;
 if(db.students.some(x=>x.id===keepFilterStudent))$('filterStudent').value=keepFilterStudent;
 if(db.students.some(x=>x.id===keepWnStudent))$('wnStudent').value=keepWnStudent;
 const subjectGroups=[...new Set(db.books.map(b=>String(b.subject||'기타').trim()||'기타'))].sort((a,b)=>a.localeCompare(b,'ko',{numeric:true})); $('bookList').innerHTML=subjectGroups.map(subject=>{const books=db.books.filter(b=>(String(b.subject||'기타').trim()||'기타')===subject).sort((a,b)=>a.name.localeCompare(b.name,'ko',{numeric:true}));return `<details class="book-subject-group"><summary>${esc(subject)} <span class="hint">${books.length}권</span></summary><div class="book-subject-items">${books.map(b=>`<div class="item"><div class="grow"><b>${esc(b.name)}</b>${b.grade?`<br><small>${esc(b.grade)}</small>`:'' }${b.pdfName?`<br><small>PDF: ${esc(b.pdfName)}</small>`:''}</div><button class="smallbtn" onclick="renameBook('${b.id}')">이름 수정</button><button class="smallbtn danger" onclick="removeBook('${b.id}')">삭제</button></div>`).join('')}</div></details>`}).join('')||'<p class="hint">등록된 교재가 없습니다.</p>';
 updateBookSuggestions();
 updateWrongSubjectOptions(keepWrongSubject,keepWrongBook);updateUnitSuggestions();updateBankSubjectOptions(keepBankBookSubject());updateBankBookOptions(keepBankBookSubject(),keepBankBookKey());renderBankProblems();renderWrongs();if(typeof renderExistingProblemResults==='function')renderExistingProblemResults();
}
function updateWrongSubjectOptions(selectedSubject='',selectedBookId=''){const subjects=[...new Set(db.books.map(b=>String(b.subject||'').trim()).filter(Boolean))].sort((a,b)=>a.localeCompare(b,'ko',{numeric:true}));$('wrongSubject').innerHTML='<option value="">과목 선택</option>'+subjects.map(x=>`<option value="${esc(x)}">${esc(x)}</option>`).join('');if(subjects.includes(selectedSubject))$('wrongSubject').value=selectedSubject;else{const book=db.books.find(b=>b.id===selectedBookId);if(book)$('wrongSubject').value=book.subject}updateWrongBookOptions(selectedBookId)}
function updateWrongBookOptions(selectedBookId=''){const subject=$('wrongSubject').value,student=db.students.find(st=>st.id===$('wrongStudent').value),books=subject?db.books.filter(b=>b.subject===subject&&(!student?.grade||!b.grade||String(b.grade).trim()===String(student.grade).trim())).sort((a,b)=>a.name.localeCompare(b.name,'ko',{numeric:true})):[];$('wrongBook').innerHTML=(subject?'<option value="">교재 선택</option>':'<option value="">먼저 과목을 선택하세요</option>')+books.map(b=>`<option value="${b.id}">${esc(b.name)}${b.grade?` · ${esc(b.grade)}`:''}</option>`).join('');$('wrongBook').disabled=!subject;if(books.some(b=>b.id===selectedBookId))$('wrongBook').value=selectedBookId}
function normalizeBookUnits(){
 // 기존 오답 기록의 단원을 해당 교재 ID에 귀속시켜 새 구조로 옮깁니다.
 db.books.forEach(book=>{
  const saved=Array.isArray(book.units)?book.units:[];
  const fromWrongs=db.wrongs.filter(w=>w.bookId===book.id).map(w=>String(w.unit||'').trim()).filter(Boolean);
  book.units=[...new Map([...saved,...fromWrongs].map(v=>[v.trim().toLocaleLowerCase('ko'),v.trim()])).values()];
 });
}
function addUnitToBook(book,unit){
 const value=String(unit||'').trim();if(!book||!value)return;
 if(!Array.isArray(book.units))book.units=[];
 if(!book.units.some(v=>String(v).trim().toLocaleLowerCase('ko')===value.toLocaleLowerCase('ko')))book.units.push(value);
 book.units.sort((a,b)=>a.localeCompare(b,'ko',{numeric:true}));
}
function updateUnitSuggestions(){}
function uniqueBookGroups(){return db.books.map(b=>({key:problemKey(b.subject,b.name,'','',b.grade||''),subject:b.subject,name:b.name,grade:b.grade||'',id:b.id})).sort((a,b)=>(a.subject+' '+a.name+' '+a.grade).localeCompare(b.subject+' '+b.name+' '+b.grade,'ko',{numeric:true}))}
function keepBankBookSubject(){return $('bankSubject')?.value||''}
function keepBankBookKey(){return $('bankBook')?.value||''}
function updateBankSubjectOptions(selected=''){const subjects=[...new Set(db.books.map(b=>String(b.subject||'').trim()).filter(Boolean))].sort((a,b)=>a.localeCompare(b,'ko',{numeric:true}));$('bankSubject').innerHTML='<option value="">과목 선택</option>'+subjects.map(x=>`<option value="${esc(x)}">${esc(x)}</option>`).join('');if(subjects.includes(selected))$('bankSubject').value=selected}
function updateBankBookOptions(subject=keepBankBookSubject(),keep=keepBankBookKey()){const groups=subject?uniqueBookGroups().filter(b=>b.subject===subject):[];$('bankBook').innerHTML=(subject?'<option value="">문제집 선택</option>':'<option value="">먼저 과목을 선택하세요</option>')+groups.map(b=>`<option value="${esc(b.key)}">${esc(b.name)}${b.grade?` · ${esc(b.grade)}`:''}</option>`).join('');$('bankBook').disabled=!subject;if(groups.some(b=>b.key===keep))$('bankBook').value=keep;updateBankUnitSuggestions()}
function selectedBankBook(){return uniqueBookGroups().find(b=>b.key===$('bankBook').value)}
function updateBankUnitSuggestions(){const b=selectedBankBook();const units=[...new Set(db.problems.filter(p=>b&&p.subject===b.subject&&p.bookName===b.name&&String(p.grade||'')===String(b.grade||'')).map(p=>String(p.unit||'').trim()).filter(Boolean))];$('bankUnitSuggestions').innerHTML=units.map(v=>`<option value="${esc(v)}"></option>`).join('')}
function renderBankProblems(){const b=selectedBankBook(),q=($('bankSearch').value||'').trim().toLowerCase();const rows=db.problems.filter(p=>b&&p.subject===b.subject&&p.bookName===b.name&&String(p.grade||'')===String(b.grade||'')&&(!q||[p.unit,p.page,p.number].join(' ').toLowerCase().includes(q))).sort((a,b)=>Number(a.page)-Number(b.page)||String(a.number).localeCompare(String(b.number),'ko',{numeric:true}));$('bankProblemList').innerHTML=rows.map(p=>`<div class="item"><div class="grow"><b>${esc(p.page)}쪽 · ${esc(p.number)}</b><br><small>${esc(p.unit||'단원 미입력')} · ${p.image?'이미지 있음':'이미지 없음'} · ${p.answer?'정답 등록됨':'정답 미입력'}</small></div></div>`).join('')||'<p class="hint">등록된 문제가 없습니다.</p>'}

function updateBookSuggestions(){
 const subjects=[...new Set(db.books.map(b=>String(b.subject||'').trim()).filter(Boolean))].sort((a,b)=>a.localeCompare(b,'ko',{numeric:true}));
 $('subjectSuggestions').innerHTML=subjects.map(v=>`<option value="${esc(v)}"></option>`).join('');
 const typedSubject=$('bookSubject').value.trim();
 const relevant=typedSubject?db.books.filter(b=>String(b.subject||'').trim()===typedSubject):db.books;
 const names=[...new Set(relevant.map(b=>String(b.name||'').trim()).filter(Boolean))].sort((a,b)=>a.localeCompare(b,'ko',{numeric:true}));
 $('bookSuggestions').innerHTML=names.map(v=>`<option value="${esc(v)}"></option>`).join('');
}
$('bookSubject').addEventListener('input',updateBookSuggestions);
$('wrongStudent').onchange=()=>{selectedBankProblemIds.clear();renderExistingProblemResults()};
$('wrongSubject').addEventListener('change',()=>{selectedBankProblemIds.clear();updateWrongBookOptions();renderExistingProblemResults()});
$('wrongBook').addEventListener('change',()=>{selectedBankProblemIds.clear();renderExistingProblemResults()});
$('existingProblemSearch').addEventListener('input',renderExistingProblemResults);$('searchExistingProblems').onclick=renderExistingProblemResults;
$('bankSubject').addEventListener('change',()=>{updateBankBookOptions($('bankSubject').value,'');renderBankProblems()});$('bankBook').addEventListener('change',()=>{updateBankUnitSuggestions();renderBankProblems()});$('bankSearch').addEventListener('input',renderBankProblems);$('bankSearchBtn').onclick=renderBankProblems;
function renderExistingProblemResults(){const studentId=$('wrongStudent').value,bookId=$('wrongBook').value,book=db.books.find(b=>b.id===bookId),q=($('existingProblemSearch').value||'').trim().toLowerCase(),host=$('existingProblemResults');if(!studentId||!book){host.innerHTML='<p class="hint">먼저 학생과 교재를 선택해 주세요.</p>';selectedBankProblemIds.clear();renderSelectedBankProblem();return}const rows=db.problems.filter(p=>p.subject===book.subject&&p.bookName===book.name&&String(p.grade||'')===String(book.grade||'')&&(!q||[p.page,p.number,p.unit].join(' ').toLowerCase().includes(q))).sort((a,b)=>Number(a.page)-Number(b.page)||String(a.number).localeCompare(String(b.number),'ko',{numeric:true}));const availableIds=new Set(db.problems.filter(p=>p.subject===book.subject&&p.bookName===book.name&&String(p.grade||'')===String(book.grade||'')).map(p=>p.id));selectedBankProblemIds=new Set([...selectedBankProblemIds].filter(id=>availableIds.has(id)));host.innerHTML=rows.map(p=>{const already=db.wrongs.find(w=>w.studentId===studentId&&w.bookId===bookId&&String(w.page)===String(p.page)&&String(w.number)===String(p.number)),isSelected=selectedBankProblemIds.has(p.id);return `<div class="item ${isSelected?'is-selected':''}"><input class="problem-select-check" type="checkbox" aria-label="${esc(p.page)}쪽 ${esc(p.number)} 선택" ${isSelected?'checked':''} ${already?'disabled':''} onchange="toggleBankProblemForStudent('${p.id}',this.checked)"><div class="grow"><b>${esc(p.page)}쪽 · ${esc(p.number)}</b><br><small>${esc(p.unit||'단원 미입력')} · ${p.image?'문제 이미지 있음':'문제 이미지 없음'}${already?' · 현재 학생에게 이미 등록됨':''}</small></div><span class="hint">${already?'등록됨':isSelected?'선택됨':''}</span></div>`}).join('')||'<p class="hint">이 문제집에 등록된 문제가 없습니다. 먼저 ‘문제 등록’에서 문제를 등록해 주세요.</p>';renderSelectedBankProblem()}
window.toggleBankProblemForStudent=(id,checked)=>{const p=db.problems.find(x=>x.id===id),studentId=$('wrongStudent').value,bookId=$('wrongBook').value;if(!p||!studentId||!bookId)return;const exists=db.wrongs.find(w=>w.studentId===studentId&&w.bookId===bookId&&String(w.page)===String(p.page)&&String(w.number)===String(p.number));if(exists){selectedBankProblemIds.delete(id);renderExistingProblemResults();return}if(checked)selectedBankProblemIds.add(id);else selectedBankProblemIds.delete(id);$('wrongSaveMessage').textContent='';renderExistingProblemResults()};
function renderSelectedBankProblem(){const preview=$('selectedProblemPreview'),label=$('selectedProblemLabel'),saveBtn=$('saveStudentWrong'),ids=[...selectedBankProblemIds],problems=ids.map(id=>db.problems.find(x=>x.id===id)).filter(Boolean);if(!problems.length){preview.innerHTML='왼쪽 목록에서 문제를 여러 개 선택해 주세요.';label.textContent='선택된 문제 없음';saveBtn.disabled=true;return}const book=db.books.find(b=>b.id===$('wrongBook').value);label.textContent=`${problems.length}개 문제 선택됨 · ${book?.subject||problems[0].subject} · ${book?.name||problems[0].bookName}${book?.grade?` · ${book.grade}`:''}`;preview.innerHTML=problems.map(p=>`<div class="selected-problem-card"><b>${esc(p.page)}쪽 · ${esc(p.number)}</b><br><span class="hint">${esc(p.unit||'단원 미입력')}</span>${p.image?`<img src="${p.image}" alt="${esc(p.page)}쪽 ${esc(p.number)} 문제 이미지">`:'<p class="hint">등록된 문제 이미지가 없습니다.</p>'}</div>`).join('');saveBtn.disabled=false;saveBtn.textContent=`선택한 ${problems.length}개 문제 등록`}
$('saveStudentWrong').onclick=()=>{const studentId=$('wrongStudent').value,bookId=$('wrongBook').value,book=db.books.find(b=>b.id===bookId),problems=[...selectedBankProblemIds].map(id=>db.problems.find(x=>x.id===id)).filter(Boolean);if(!problems.length||!studentId||!book)return alert('학생, 교재, 문제를 먼저 선택해 주세요.');let added=0,skipped=0;for(const p of problems){const exists=db.wrongs.find(w=>w.studentId===studentId&&w.bookId===bookId&&String(w.page)===String(p.page)&&String(w.number)===String(p.number));if(exists){skipped++;continue}addUnitToBook(book,p.unit);db.wrongs.push({id:uid(),studentId,bookId,subject:book.subject,bookName:book.name,grade:book.grade||'',unit:p.unit||'',page:p.page,number:p.number,reason:$('wrongReason').value,memo:$('wrongMemo').value.trim(),image:p.image||'',count:1,created:Date.now(),problemId:p.id});added++}if(!added)return alert('선택한 문제는 모두 이미 이 학생의 오답으로 등록되어 있습니다.');save();$('wrongMemo').value='';selectedBankProblemIds.clear();$('wrongSaveMessage').textContent=`${added}개 문제를 오답으로 등록했어요.${skipped?` 이미 등록된 ${skipped}개는 제외했어요.`:''}`;refresh()};

$('addStudent').onclick=()=>{let name=$('studentName').value.trim();if(!name)return alert('학생 이름을 입력하세요.');db.students.push({id:uid(),name,grade:$('studentGrade').value.trim()});$('studentName').value='';$('studentGrade').value='';save();refresh()};
window.removeStudent=id=>{if(!confirm('이 학생의 등록 정보와 오답·일일 플래너 기록을 삭제할까요? 공통 교재는 삭제되지 않습니다.'))return;db.students=db.students.filter(x=>x.id!==id);db.wrongs=db.wrongs.filter(x=>x.studentId!==id);db.planners=db.planners.filter(x=>x.studentId!==id);db.assessments.forEach(a=>a.results=(a.results||[]).filter(r=>r.studentId!==id));save();refresh()};
window.renameBook=id=>{const book=db.books.find(x=>x.id===id);if(!book)return;const oldName=book.name,oldGrade=String(book.grade||'').trim();const overlay=document.createElement('div');overlay.style.cssText='position:fixed;inset:0;z-index:99999;background:rgba(0,0,0,.45);display:flex;align-items:center;justify-content:center;padding:20px';overlay.innerHTML=`<div style="background:var(--card,#fff);color:var(--text,#222);padding:22px;border-radius:14px;max-width:420px;width:100%;box-shadow:0 10px 35px rgba(0,0,0,.25)"><h3 style="margin:0 0 12px">교재 정보 수정</h3><label style="display:block;margin-bottom:6px">교재 이름</label><input id="renameBookInput" style="width:100%;box-sizing:border-box;margin-bottom:12px" value="${esc(oldName)}"><label style="display:block;margin-bottom:6px">학년</label><input id="renameBookGrade" style="width:100%;box-sizing:border-box;margin-bottom:16px" placeholder="예: 초등 3학년" value="${esc(oldGrade)}"><div style="display:flex;justify-content:flex-end;gap:8px"><button id="renameBookCancel" class="btn">취소</button><button id="renameBookSave" class="btn primary">저장</button></div></div>`;document.body.appendChild(overlay);const input=overlay.querySelector('#renameBookInput'),gradeInput=overlay.querySelector('#renameBookGrade');input.focus();input.select();const close=()=>overlay.remove();overlay.querySelector('#renameBookCancel').onclick=close;overlay.addEventListener('click',e=>{if(e.target===overlay)close()});overlay.querySelector('#renameBookSave').onclick=()=>{const name=input.value.trim(),grade=gradeInput.value.trim();if(!name)return alert('교재 이름을 입력해 주세요.');if(db.books.some(x=>x.id!==id&&String(x.subject||'').trim()===String(book.subject||'').trim()&&String(x.grade||'').trim()===grade&&x.name.trim().toLowerCase()===name.toLowerCase()))return alert('같은 학년·과목에 동일한 이름의 교재가 이미 있습니다.');book.name=name;book.grade=grade;db.problems.forEach(p=>{if(p.subject===book.subject&&p.bookName===oldName&&String(p.grade||'').trim()===oldGrade){p.bookName=name;p.grade=grade}});db.wrongs.forEach(w=>{if(w.bookId===id){w.bookName=name;w.subject=book.subject;w.grade=grade}});save();close();refresh();renderStudents();alert('교재 이름과 학년을 수정했습니다. 연결된 문제와 오답 기록에도 반영했어요.');};input.addEventListener('keydown',e=>{if(e.key==='Enter')overlay.querySelector('#renameBookSave').click();if(e.key==='Escape')close()});gradeInput.addEventListener('keydown',e=>{if(e.key==='Enter')overlay.querySelector('#renameBookSave').click();if(e.key==='Escape')close()});};
window.removeBook=id=>{if(!confirm('이 교재와 연결된 오답도 삭제할까요?'))return;db.books=db.books.filter(x=>x.id!==id);db.wrongs=db.wrongs.filter(x=>x.bookId!==id);save();refresh()};
function renderStudents(){$('studentList').innerHTML=db.students.map(s=>`<div class="item"><div class="grow"><b>${esc(s.name)}</b><br><small>${esc(s.grade||'학년 미입력')}</small></div><button class="smallbtn danger" onclick="removeStudent('${s.id}')">삭제</button></div>`).join('')||'<p class="hint">등록된 학생이 없습니다.</p>'}
$('addBook').onclick=()=>{let subject=$('bookSubject').value.trim(),name=$('bookName').value.trim(),grade=$('bookGrade').value.trim();if(!subject||!name)return alert('과목과 교재명을 모두 입력하세요.');if(db.books.some(b=>String(b.subject).trim()===subject&&String(b.name).trim()===name&&String(b.grade||'').trim()===grade))return alert('같은 학년·과목·교재가 이미 등록되어 있어요. 기존 교재를 사용해 주세요.');db.books.push({id:uid(),subject,name,grade,units:[]});$('bookSubject').value='';$('bookName').value='';$('bookGrade').value='';save();refresh()};
/* PDF.js worker is embedded in this standalone HTML; keep its Blob URL. */
$('pdfFile').onchange=async e=>{let f=e.target.files[0];if(!f)return;if(!window.pdfjsLib)return alert('PDF 모듈을 불러오지 못했습니다. 프로그램 설치 파일이 정상적으로 설치되었는지 확인해 주세요.');try{let bytes=await f.arrayBuffer();pdfDoc=await pdfjsLib.getDocument({data:bytes}).promise;pdfPage=1;$('jumpPage').disabled=false;$('goPage').disabled=false;$('jumpPage').max=pdfDoc.numPages;$('jumpPage').value=1;$('pdfPageCount').textContent=`/ ${pdfDoc.numPages}`;await renderPdfPage()}catch(err){console.error(err);alert('PDF를 여는 중 문제가 생겼어요. 파일을 확인해주세요.')}};
async function renderPdfPage(){if(!pdfDoc)return;let p=await pdfDoc.getPage(pdfPage),base=p.getViewport({scale:1}),area=$('pdfViewport'),maxW=Math.max(220,area.clientWidth-20),maxH=Math.max(200,area.clientHeight-20),scale=Math.min(0.9,maxW/base.width,maxH/base.height),viewport=p.getViewport({scale}),canvas=$('pdfCanvas'),ctx=canvas.getContext('2d');canvas.width=Math.max(1,Math.round(viewport.width));canvas.height=Math.max(1,Math.round(viewport.height));canvas.style.width=viewport.width+'px';canvas.style.height=viewport.height+'px';await p.render({canvasContext:ctx,viewport}).promise;$('pageLabel').textContent=`${pdfPage} / ${pdfDoc.numPages} 페이지`;$('jumpPage').value=pdfPage;clearCrop()}
async function goToPdfPage(){if(!pdfDoc)return alert('먼저 PDF를 열어주세요.');let n=Number($('jumpPage').value);if(!Number.isInteger(n)||n<1||n>pdfDoc.numPages){alert(`1쪽부터 ${pdfDoc.numPages}쪽 사이의 번호를 입력해주세요.`);$('jumpPage').value=pdfPage;return}pdfPage=n;await renderPdfPage()}
$('goPage').onclick=goToPdfPage;$('jumpPage').addEventListener('focus',e=>e.target.select());$('jumpPage').addEventListener('keydown',e=>{if(e.key==='Enter'){e.preventDefault();goToPdfPage()}});
$('prevPage').onclick=()=>{if(pdfDoc&&pdfPage>1){pdfPage--;renderPdfPage()}};$('nextPage').onclick=()=>{if(pdfDoc&&pdfPage<pdfDoc.numPages){pdfPage++;renderPdfPage()}};
const canvas=$('pdfCanvas'),sel=$('selection');
canvas.addEventListener('pointerdown',e=>{let r=canvas.getBoundingClientRect();dragStart={x:e.clientX-r.left,y:e.clientY-r.top};sel.style.display='block';sel.style.left=dragStart.x+'px';sel.style.top=dragStart.y+'px';sel.style.width='0';sel.style.height='0';canvas.setPointerCapture(e.pointerId)});
canvas.addEventListener('pointermove',e=>{if(!dragStart)return;let r=canvas.getBoundingClientRect(),x=e.clientX-r.left,y=e.clientY-r.top;let sx=canvas.width/r.width,sy=canvas.height/r.height;let left=Math.min(dragStart.x,x),top=Math.min(dragStart.y,y),w=Math.abs(x-dragStart.x),h=Math.abs(y-dragStart.y);sel.style.left=left+'px';sel.style.top=top+'px';sel.style.width=w+'px';sel.style.height=h+'px';crop={x:left*sx,y:top*sy,w:w*sx,h:h*sy}});
canvas.addEventListener('pointerup',()=>dragStart=null);
function clearCrop(){crop=null;sel.style.display='none'}
$('saveCrop').onclick=async()=>{if(!crop||crop.w<8||crop.h<8)return alert('PDF에서 문제 영역을 먼저 드래그해 선택하세요.');if(!pdfDoc)return alert('PDF를 먼저 열어주세요.');try{const page=await pdfDoc.getPage(pdfPage),hiScale=3.5,hiViewport=page.getViewport({scale:hiScale}),hiCanvas=document.createElement('canvas');hiCanvas.width=Math.ceil(hiViewport.width);hiCanvas.height=Math.ceil(hiViewport.height);const hiCtx=hiCanvas.getContext('2d',{willReadFrequently:true});await page.render({canvasContext:hiCtx,viewport:hiViewport}).promise;const sx=hiCanvas.width/canvas.width,sy=hiCanvas.height/canvas.height;const sx0=Math.max(0,Math.floor(crop.x*sx)),sy0=Math.max(0,Math.floor(crop.y*sy)),sw=Math.min(hiCanvas.width-sx0,Math.ceil(crop.w*sx)),sh=Math.min(hiCanvas.height-sy0,Math.ceil(crop.h*sy));let c=document.createElement('canvas');c.width=Math.max(1,sw);c.height=Math.max(1,sh);c.getContext('2d').drawImage(hiCanvas,sx0,sy0,sw,sh,0,0,c.width,c.height);uploadedImage=c.toDataURL('image/png');$('workbookCropPreview').innerHTML=`<img id="workbookImagePreview" src="${uploadedImage}" alt="PDF에서 추출한 문제 이미지">`;clearCrop()}catch(err){console.error(err);alert('원본 PDF에서 문제 이미지를 추출하지 못했어요. 다시 시도해주세요.')}};
['filterStudent','filterSubject','filterBook'].forEach(id=>$(id).addEventListener('change',renderWrongs));
const applyWrongSearch=()=>{appliedSearch=$('filterSearch').value.trim().toLowerCase();renderWrongs()};
$('runFilterSearch').onclick=applyWrongSearch;
$('filterSearch').addEventListener('keydown',e=>{if(e.key==='Enter'){e.preventDefault();applyWrongSearch()}});
$('wrongSort').addEventListener('change',renderWrongs);
function wrongBookKey(w){return JSON.stringify([String(w.subject||''),String(w.bookName||'')]);}
function renderWrongs(){
 let sid=$('filterStudent').value||'',q=appliedSearch;
 let curSub=$('filterSubject').value||'',curBook=$('filterBook').value||'';
 const studentRows=db.wrongs.filter(w=>!sid||w.studentId===sid);
 const subjects=[...new Set(studentRows.map(w=>String(w.subject||'').trim()).filter(Boolean))].sort((a,b)=>a.localeCompare(b,'ko',{numeric:true}));
 $('filterSubject').innerHTML='<option value="">전체 과목</option>'+subjects.map(x=>`<option value="${esc(x)}">${esc(x)}</option>`).join('');
 $('filterSubject').value=subjects.includes(curSub)?curSub:'';
 const activeSub=$('filterSubject').value;
 const bookRows=studentRows.filter(w=>!activeSub||w.subject===activeSub);
 const bookMap=new Map();
 bookRows.forEach(w=>{const key=wrongBookKey(w);if(!bookMap.has(key))bookMap.set(key,{key,subject:String(w.subject||''),name:String(w.bookName||'')})});
 const books=[...bookMap.values()].sort((a,b)=>a.subject.localeCompare(b.subject,'ko',{numeric:true})||a.name.localeCompare(b.name,'ko',{numeric:true}));
 $('filterBook').innerHTML='<option value="">전체 문제집</option>'+books.map(b=>`<option value="${esc(b.key)}">${esc(b.subject)} · ${esc(b.name)}</option>`).join('');
 $('filterBook').value=books.some(b=>b.key===curBook)?curBook:'';
 const activeBook=$('filterBook').value;
 let arr=studentRows.filter(w=>(!activeSub||w.subject===activeSub)&&(!activeBook||wrongBookKey(w)===activeBook)&&(!q||[w.subject,w.bookName,w.unit,w.number,w.page].join(' ').toLowerCase().includes(q)));
 // 기본은 페이지·문제번호 순이며, 오답 횟수 기준 정렬도 선택할 수 있어요.
 const firstNum=v=>{const m=String(v??'').match(/\d+(?:\.\d+)?/);return m?Number(m[0]):Number.POSITIVE_INFINITY};
 const cmpText=(a,b)=>String(a??'').localeCompare(String(b??''),'ko',{numeric:true,sensitivity:'base'});
 const pageOrder=(a,b)=>cmpText(db.students.find(x=>x.id===a.studentId)?.name,db.students.find(x=>x.id===b.studentId)?.name)||cmpText(a.bookName,b.bookName)||firstNum(a.page)-firstNum(b.page)||cmpText(a.page,b.page)||firstNum(a.number)-firstNum(b.number)||cmpText(a.number,b.number);
 const sortMode=$('wrongSort')?.value||'page';
 arr.sort((a,b)=>sortMode==='countDesc'?((Number(b.count)||1)-(Number(a.count)||1)||pageOrder(a,b)):sortMode==='countAsc'?((Number(a.count)||1)-(Number(b.count)||1)||pageOrder(a,b)):pageOrder(a,b));
 $('wrongList').innerHTML=arr.map(w=>{
  let st=db.students.find(x=>x.id===w.studentId);
  return `<div class="item"><input type="checkbox" style="width:auto;margin-top:4px" ${selected.has(w.id)?'checked':''} onchange="toggleSelect('${w.id}',this.checked)"><div class="grow"><b>${esc(st?.name||'학생')}</b><div class="wrong-details"><div><strong>${esc(w.subject)}</strong> / ${esc(w.bookName)}</div><div>${esc(w.unit||'단원 미입력')} / ${esc(w.page)}쪽 / ${esc(w.number)}번</div><div>오답 <strong>${Number(w.count)||1}회</strong> / ${esc(w.reason||'미입력')}</div></div>${w.memo?`<p class="hint">${esc(w.memo)}</p>`:''}${w.image?'<span class="hint">문제 이미지 첨부됨</span>':'<span class="hint">문제 이미지 없음</span>'}</div><div style="display:flex;gap:5px;flex-wrap:wrap"><button class="smallbtn" onclick="editWrongInfo('${w.id}')">정보 수정</button><button class="smallbtn" onclick="editWrongCount('${w.id}')">횟수 수정</button><button class="smallbtn danger" onclick="deleteWrong('${w.id}')">삭제</button></div></div>`;
 }).join('')||'<p class="hint">조건에 맞는 오답이 없습니다.</p>';
 $('selectedLabel').textContent=`${selected.size}개 선택`;
 renderLivePreview();
}
window.toggleSelect=(id,on)=>{on?selected.add(id):selected.delete(id);$('selectedLabel').textContent=`${selected.size}개 선택`;renderLivePreview()};
window.moveSelectedOrder=(id,delta)=>{const ids=[...selected],i=ids.indexOf(id),j=i+delta;if(i<0||j<0||j>=ids.length)return;[ids[i],ids[j]]=[ids[j],ids[i]];selected.clear();ids.forEach(x=>selected.add(x));renderLivePreview()};
window.deleteWrong=id=>{if(!confirm('이 오답을 삭제할까요?'))return;db.wrongs=db.wrongs.filter(w=>w.id!==id);selected.delete(id);save();refresh()};
let editingWrongId=null;
function updateEditBookOptions(selectedBookId=''){
 const books=db.books;
 $('editBook').innerHTML='<option value="">교재 선택</option>'+books.map(b=>`<option value="${b.id}">${esc(b.subject)} · ${esc(b.name)}</option>`).join('');
 if(books.some(b=>b.id===selectedBookId))$('editBook').value=selectedBookId;
 updateEditUnitOptions();
}
function updateEditUnitOptions(){
 const book=db.books.find(b=>b.id===$('editBook').value);
 const units=book&&Array.isArray(book.units)?book.units:[];
 $('editUnitSuggestions').innerHTML=units.map(v=>`<option value="${esc(v)}"></option>`).join('');
}
window.editWrongInfo=id=>{
 const item=db.wrongs.find(w=>w.id===id);if(!item)return;
 if(!db.students.some(st=>st.id===item.studentId))return alert('연결된 학생을 찾을 수 없어 수정할 수 없습니다.');
 editingWrongId=id;
 $('editStudent').innerHTML=db.students.map(st=>`<option value="${st.id}">${esc(st.name)}</option>`).join('');
 $('editStudent').value=item.studentId;
 $('editWrongCount').value=Math.max(1,Number(item.count)||1);
 const reasons=['개념 미이해','선수 개념 부족','유형 적용 어려움','계산 실수','문제 해석 오류','기타'];
 const reason=item.reason||'기타';
 $('editReason').innerHTML=reasons.map(v=>`<option>${v}</option>`).join('');
 if(!reasons.includes(reason))$('editReason').insertAdjacentHTML('beforeend',`<option>${esc(reason)}</option>`);
 $('editReason').value=reason;
 $('editMemo').value=item.memo||'';
 const problem=(db.problems||[]).find(p=>String(p.id)===String(item.problemId??''))||{};
 const question=item.questionText||problem.questionText||'';
 const images=(Array.isArray(item.images)&&item.images.length?item.images:(item.image?[item.image]:(Array.isArray(problem.images)&&problem.images.length?problem.images:(problem.image?[problem.image]:[]))));
 const choices=(Array.isArray(item.choices)&&item.choices.length?item.choices:(Array.isArray(problem.choices)?problem.choices:[]));
 const meta=[item.subject||problem.subject,item.bookName||problem.bookName,item.unit||problem.unit,item.page?`${item.page}쪽`:problem.page?`${problem.page}쪽`:'',(item.number||item.sourceNumber||problem.sourceNumber||problem.number)?`${item.number||item.sourceNumber||problem.sourceNumber||problem.number}번`:'' ].filter(Boolean).join(' · ');
 $('editWrongPreview').innerHTML=`${meta?`<div class="wrong-edit-meta">${esc(meta)}</div>`:''}${question?`<div class="wrong-edit-question">${esc(question)}</div>`:''}${images.length?`<div class="wrong-edit-images">${images.map((src,i)=>`<img src="${src}" alt="문제 이미지 ${i+1}">`).join('')}</div>`:''}${choices.length?`<div class="wrong-edit-choices">${choices.map((v,i)=>`<div>${['①','②','③','④','⑤'][i]||`${i+1}.`} ${esc(v)}</div>`).join('')}</div>`:''}${!meta&&!question&&!images.length&&!choices.length?'<div class="hint">미리보기로 표시할 문제 내용이나 이미지가 없습니다.</div>':''}`;
 $('editWrongDialog').showModal();
};
$('cancelEditWrong').onclick=()=>{$('editWrongDialog').close();editingWrongId=null};
$('editWrongForm').addEventListener('submit',e=>{
 e.preventDefault();const item=db.wrongs.find(w=>w.id===editingWrongId);if(!item)return;
 const studentId=$('editStudent').value,count=Number($('editWrongCount').value);
 if(!db.students.some(st=>st.id===studentId))return alert('학생을 선택해 주세요.');
 if(!Number.isInteger(count)||count<1)return alert('오답 횟수는 1 이상의 정수로 입력해 주세요.');
 item.studentId=studentId;item.count=count;item.reason=$('editReason').value;item.memo=$('editMemo').value.trim();
 save();$('editWrongDialog').close();editingWrongId=null;refresh();
});
$('selectVisible').onclick=()=>{let sid=$('filterStudent').value||'',sub=$('filterSubject').value||'',book=$('filterBook').value||'',q=appliedSearch;db.wrongs.filter(w=>(!sid||w.studentId===sid)&&(!sub||w.subject===sub)&&(!book||wrongBookKey(w)===book)&&(!q||[w.subject,w.bookName,w.unit,w.number,w.page].join(' ').toLowerCase().includes(q))).forEach(w=>selected.add(w.id));renderWrongs()};
$('clearSelected').onclick=()=>{selected.clear();renderWrongs()};
$('deleteSelected').onclick=()=>{
 const ids=[...selected].filter(id=>db.wrongs.some(w=>w.id===id));
 if(!ids.length)return alert('삭제할 오답을 먼저 선택해주세요.');
 if(!confirm(`선택한 오답 ${ids.length}개를 삭제할까요? 삭제한 내용은 복구할 수 없습니다.`))return;
 const removeSet=new Set(ids);db.wrongs=db.wrongs.filter(w=>!removeSet.has(w.id));
 ids.forEach(id=>selected.delete(id));save();refresh();
};
function imageRatio(w){
 return new Promise(resolve=>{
  if(!w.image){resolve(1.7);return}
  let im=new Image();
  im.onload=()=>resolve(im.naturalWidth&&im.naturalHeight?im.naturalWidth/im.naturalHeight:1.7);
  im.onerror=()=>resolve(1.7);
  im.src=w.image;
 });
}
async function makeAdaptivePages(items){
 const ratios=await Promise.all(items.map(imageRatio));
 const pageHeight=261, colWidth=87.5, gap=2.2, metaHeight=5.5, padding=0.8, maxProblemHeight=pageHeight-2;
 let pages=[],page={left:[],right:[]},col='left',used={left:0,right:0};
 function newPage(){if(page.left.length||page.right.length)pages.push(page);page={left:[],right:[]};col='left';used={left:0,right:0}}
 for(let i=0;i<items.length;i++){
  const w=items[i],ratio=ratios[i];
  let imageH=Math.min(maxProblemHeight-metaHeight-padding, colWidth/Math.max(.12,ratio));
  let totalH=Math.max(17,imageH+metaHeight+padding);
  if(used[col]>0 && used[col]+gap+totalH>pageHeight-4){
   if(col==='left')col='right';
   if(used[col]>0 && used[col]+gap+totalH>pageHeight-4)newPage();
  }
  if(totalH>pageHeight-4)totalH=pageHeight-4;
  page[col].push({item:w,height:totalH,ratio});
  used[col]+= (used[col]>0?gap:0)+totalH;
 }
 if(page.left.length||page.right.length)pages.push(page);
 return pages;
}
function createPrintPage(pageData){
 let page=document.createElement('div');page.className='print-page';
 let grid=document.createElement('div');grid.className='print-grid';
 ['left','right'].forEach(side=>{
  let column=document.createElement('div');column.className='print-col';
  pageData[side].forEach(entry=>{
   let w=entry.item,box=document.createElement('div');box.className='print-problem';
   box.style.height=entry.height+'mm';
   let meta=document.createElement('div');meta.className='meta';
   let st=db.students.find(x=>x.id===w.studentId);
   meta.textContent=`${st?.name||''} · ${w.subject} · ${w.bookName} · ${w.page}쪽 ${w.number}`;
   box.appendChild(meta);
   if(w.image){let img=document.createElement('img');img.src=w.image;box.appendChild(img)}
   else{let t=document.createElement('div');t.className='textbody';t.textContent='문제 이미지가 등록되지 않았습니다.';box.appendChild(t)}
   if(w.memo){let n=document.createElement('div');n.className='notes';n.textContent='메모: '+w.memo;box.appendChild(n)}
   column.appendChild(box);
  });
  grid.appendChild(column);
 });
 page.appendChild(grid);
 let divider=document.createElement('div');divider.className='print-divider';page.appendChild(divider);
 return page;
}
function renderPrintOrderControls(items){
 const host=$('printOrderList');if(!host)return;
 if(!items.length){host.innerHTML='<span class="hint">문제를 선택하면 여기에 순서가 표시됩니다.</span>';return}
 host.innerHTML=items.map((w,i)=>`<div class="print-order-row"><span class="print-order-number">${i+1}.</span><span class="print-order-label">${esc(db.students.find(st=>st.id===w.studentId)?.name||'학생')} · ${esc(w.page)}쪽 ${esc(w.number)}번</span><button class="smallbtn" type="button" ${i===0?'disabled':''} onclick="moveSelectedOrder('${w.id}',-1)" aria-label="${esc(w.page)}쪽 ${esc(w.number)}번 위로 이동">↑</button><button class="smallbtn" type="button" ${i===items.length-1?'disabled':''} onclick="moveSelectedOrder('${w.id}',1)" aria-label="${esc(w.page)}쪽 ${esc(w.number)}번 아래로 이동">↓</button></div>`).join('');
}
async function renderLivePreview(){
 let host=$('livePreview');if(!host)return;
 let items=[...selected].map(id=>db.wrongs.find(w=>w.id===id)).filter(Boolean);
 renderPrintOrderControls(items);
 if(!items.length){host.innerHTML='<div class="live-preview-empty">문제를 체크하면<br>여기에 A4 출력 모양이 바로 표시됩니다.</div>';return}
 host.innerHTML='<div class="live-preview-title">A4 실시간 미리보기</div><div class="hint" style="margin-bottom:8px">왼쪽에서 정한 순서가 그대로 반영됩니다. 문제 이미지 크기에 맞춰 자동 배치됩니다.</div><div class="live-preview-pages" id="livePreviewPages"><span class="hint">배치 계산 중…</span></div>';
 let pages=await makeAdaptivePages(items);
 let target=$('livePreviewPages');if(!target)return;
 target.innerHTML='';
 pages.forEach((pd,i)=>{let wrap=document.createElement('div');let label=document.createElement('div');label.className='hint';label.style.margin='0 0 5px';label.textContent=`${i+1}페이지`;wrap.append(label,createPrintPage(pd));target.appendChild(wrap)});
 const pagePx=192*96/25.4, available=Math.max(180,host.clientWidth-22);target.style.zoom=String(Math.min(1,available/pagePx));
}
function buildPrint(){
 const preview=$('livePreview');
 const sourcePages=preview?preview.querySelectorAll('.print-page'):[];
 if(!selected.size)return alert('출력할 문제를 선택하세요.');
 if(!sourcePages.length)return alert('미리보기가 아직 준비되지 않았습니다. 잠시 후 다시 눌러주세요.');
 const root=$('printRoot');
 root.innerHTML='';
 root.classList.add('printing');
 sourcePages.forEach(page=>root.appendChild(page.cloneNode(true)));
 // 이미지가 이미 미리보기에서 로드된 DOM을 그대로 복제하고, 클릭 이벤트 안에서 인쇄를 호출합니다.
 window.print();
}
$('printSelected').onclick=buildPrint;
async function exportData(){try{const payload=JSON.stringify(db,null,2);if(window.desktopStore&&typeof window.desktopStore.saveBackup==='function'){const result=await window.desktopStore.saveBackup(payload);if(result&&result.ok){alert(result.missing?('백업 파일을 저장했지만 이미지 '+result.missing+'개를 찾지 못해 빠졌습니다. 데이터 폴더의 images 폴더를 확인해 주세요.'):'백업 파일을 저장했습니다.');return;}if(result&&result.canceled)return;throw new Error(result?.error||'백업 저장 실패')}const blob=new Blob([payload],{type:'application/json'}),url=URL.createObjectURL(blob),a=document.createElement('a');a.href=url;a.download='나유니_학습관리_백업.json';a.style.display='none';document.body.appendChild(a);a.click();setTimeout(()=>{URL.revokeObjectURL(url);a.remove()},1500)}catch(err){console.error('백업 저장 오류:',err);alert('백업 저장에 실패했습니다.\n'+(err.message||err))}}
function restoreBackup(){let f=document.createElement('input');f.type='file';f.accept='.json,application/json';f.onchange=()=>{if(!f.files||!f.files[0])return;let r=new FileReader();r.onload=()=>{try{let x=JSON.parse(r.result);if(!x||!Array.isArray(x.students)||!Array.isArray(x.books)||!Array.isArray(x.wrongs))throw new Error('백업 구조가 올바르지 않습니다.');db=x;db.students=Array.isArray(db.students)?db.students:[];db.books=Array.isArray(db.books)?db.books:[];db.wrongs=Array.isArray(db.wrongs)?db.wrongs:[];db.problems=Array.isArray(db.problems)?db.problems:[];db.planners=Array.isArray(db.planners)?db.planners:[];db.plannerTemplates=Array.isArray(db.plannerTemplates)?db.plannerTemplates:[];
db.assessments=Array.isArray(db.assessments)?db.assessments:[];migrateSharedBooks();normalizeBookUnits();save();refresh();renderStudents();alert('백업을 불러왔습니다. 기존 학생·교재·오답 기록과 문제 이미지도 복원했습니다.')}catch(e){console.error(e);alert('백업을 불러오지 못했습니다. 파일이 올바른 JSON 백업인지 확인해 주세요.')}};r.readAsText(f.files[0])};f.click()}
$('backupSaveButton').addEventListener('click',exportData);$('backupLoadButton').addEventListener('click',restoreBackup);
// ===== 일일 공부 플래너 =====
let activePlannerId=null;

const weekdayKo=date=>{if(!date)return '';const d=new Date(`${date}T12:00:00`);return ['일요일','월요일','화요일','수요일','목요일','금요일','토요일'][d.getDay()]};
function plannerCurrent(){return db.planners.find(p=>p.id===activePlannerId)}
function plannerBookOptions(subject,selectedId=''){return db.books.filter(b=>!subject||b.subject===subject).sort((a,b)=>a.name.localeCompare(b.name,'ko',{numeric:true})).map(b=>`<option value="${b.id}" ${b.id===selectedId?'selected':''}>${esc(b.name)}</option>`).join('')}
function plannerSubjects(selected=''){const subjects=[...new Set(db.books.map(b=>String(b.subject||'').trim()).filter(Boolean))].sort((a,b)=>a.localeCompare(b,'ko',{numeric:true}));return '<option value="">과목 선택</option>'+subjects.map(x=>`<option value="${esc(x)}" ${x===selected?'selected':''}>${esc(x)}</option>`).join('')}
function ensurePinnedRows(plan){
 if(!plan||!Array.isArray(plan.rows))return;
 db.plannerTemplates=Array.isArray(db.plannerTemplates)?db.plannerTemplates:[];
 const templates=db.plannerTemplates.filter(t=>t.studentId===plan.studentId);
 for(const t of templates){
  if(plan.rows.some(r=>r.templateId===t.id))continue;
  plan.rows.push({id:uid(),templateId:t.id,subject:t.subject||'',bookId:t.bookId||'',studyAmount:t.studyAmount||'',done:false});
 }
}
function ensurePlanner(){
 const studentId=$('plannerStudent').value,date=$('plannerDate').value;if(!studentId||!date)return null;
 db.plannerTemplates=Array.isArray(db.plannerTemplates)?db.plannerTemplates:[];
 let plan=db.planners.find(p=>p.studentId===studentId&&p.date===date);
 if(!plan){plan={id:uid(),studentId,date,weekday:weekdayKo(date),startTime:'',endTime:'',totalTime:'',rows:[],created:Date.now(),updated:Date.now()};db.planners.push(plan)}
 if(!Array.isArray(plan.rows))plan.rows=[];
 ensurePinnedRows(plan);
 activePlannerId=plan.id;return plan;
}
function plannerMarkSaved(){const p=plannerCurrent();if(!p)return;p.weekday=weekdayKo(p.date);p.startTime=$('plannerStart')?.value||p.startTime||'';p.endTime=$('plannerEnd')?.value||p.endTime||'';p.totalTime=$('plannerDuration')?.value.trim()||p.totalTime||'';p.updated=Date.now();save();$('plannerSaveStatus').textContent='저장됨 · '+new Date().toLocaleTimeString('ko-KR',{hour:'2-digit',minute:'2-digit'})}
function renderPlannerRows(){
 const p=plannerCurrent(),host=$('plannerRows');if(!host)return;
 if(!p){host.innerHTML='<tr><td colspan="5" style="text-align:center;color:#667085">학생을 등록하고 선택해 주세요.</td></tr>';return}
 db.plannerTemplates=Array.isArray(db.plannerTemplates)?db.plannerTemplates:[];
 host.innerHTML=p.rows.map((r,i)=>{const book=db.books.find(b=>b.id===r.bookId),subject=r.subject||book?.subject||'',pinned=db.plannerTemplates.some(t=>t.id===r.templateId);return `<tr data-row-id="${r.id}">
 <td><select class="planner-subject" onchange="plannerChangeSubject('${r.id}',this.value)">${plannerSubjects(subject)}</select><div class="planner-row-actions"><button class="smallbtn move-btn" type="button" onclick="plannerMoveRow('${r.id}',-1)" ${i===0?'disabled':''} aria-label="${i+1}번째 행 위로 이동" title="위로">↑</button><button class="smallbtn move-btn" type="button" onclick="plannerMoveRow('${r.id}',1)" ${i===p.rows.length-1?'disabled':''} aria-label="${i+1}번째 행 아래로 이동" title="아래로">↓</button><button class="smallbtn danger" type="button" onclick="plannerRemoveRow('${r.id}')">행 삭제</button><button class="smallbtn pin-btn" type="button" onclick="plannerTogglePin('${r.id}')" title="반복 학습계획 고정">${pinned?'고정됨':'고정'}</button></div></td>
 <td><select class="planner-book" onchange="plannerChangeBook('${r.id}',this.value)"><option value="">문제집 선택</option>${plannerBookOptions(subject,r.bookId||'')}</select>
 <div class="planner-row-actions"><button class="smallbtn" type="button" onclick="plannerAttachPdf('${r.id}')">${book?.pdfName?'PDF 변경':'PDF 등록'}</button>${book?.pdfName?`<span class="hint">${esc(book.pdfName)}${book.pdfPageCount?` · ${book.pdfPageCount}쪽`:''}</span>`:''}</div>
 </td>
 <td><input class="planner-amount" value="${esc(r.studyAmount||'')}" placeholder="예: 3장 1~2쪽, 35~40번" onchange="plannerUpdateRow('${r.id}','studyAmount',this.value)">
 ${book?.pdfPath?`<div class="planner-pdf-box"><div><label>PDF 시작 쪽</label><input type="number" min="1" max="${Number(book.pdfPageCount)||''}" id="pdfStart_${r.id}" placeholder="시작"></div><div><label>끝 쪽</label><input type="number" min="1" max="${Number(book.pdfPageCount)||''}" id="pdfEnd_${r.id}" placeholder="끝"></div><button class="smallbtn" type="button" style="grid-column:1/-1" onclick="plannerApplyPdfRange('${r.id}')">PDF 페이지 범위 적용</button></div>`:`<span class="hint">교재 PDF를 등록하면 페이지 범위를 선택할 수 있어요.</span>`}
 </td>
 <td style="text-align:center"><input type="checkbox" style="width:20px;height:20px" ${r.done?'checked':''} aria-label="완료 체크" onchange="plannerUpdateRow('${r.id}','done',this.checked)"></td>
 <td><div class="planner-unknown-space" aria-label="출력 후 직접 작성"></div><span class="hint">출력 후 직접 작성</span></td>
 </tr>`}).join('')||'<tr><td colspan="5" style="text-align:center;color:#667085;padding:24px">아직 학습 계획이 없습니다. ‘학습 행 추가’를 눌러 시작하세요.</td></tr>';
}
function loadPlanner(){
 const keepStudent=$('plannerStudent').value; $('plannerStudent').innerHTML='<option value="">학생 선택</option>'+db.students.map(st=>`<option value="${st.id}">${esc(st.name)}${st.grade?' · '+esc(st.grade):''}</option>`).join('');
 if(db.students.some(st=>st.id===keepStudent))$('plannerStudent').value=keepStudent;
 if(!$('plannerDate').value)$('plannerDate').value=todayISO();
 $('plannerWeekday').value=weekdayKo($('plannerDate').value);
 const p=ensurePlanner();if(!p){activePlannerId=null;renderPlannerRows();return}
 if($('plannerStart'))$('plannerStart').value=p.startTime||'';if($('plannerEnd'))$('plannerEnd').value=p.endTime||'';if($('plannerDuration'))$('plannerDuration').value=p.totalTime||'';renderPlannerRows();
}
function syncPinnedTemplate(r,p){if(!r?.templateId)return;const t=(db.plannerTemplates||[]).find(x=>x.id===r.templateId);if(t){t.subject=r.subject||db.books.find(b=>b.id===r.bookId)?.subject||'';t.bookId=r.bookId||'';t.studyAmount=r.studyAmount||'';t.updated=Date.now()}}
window.plannerChangeSubject=(rowId,subject)=>{const p=plannerCurrent(),r=p?.rows.find(x=>x.id===rowId);if(!r)return;r.subject=subject;r.bookId='';syncPinnedTemplate(r,p);plannerMarkSaved();renderPlannerRows()};
window.plannerChangeBook=(rowId,bookId)=>{const p=plannerCurrent(),r=p?.rows.find(x=>x.id===rowId),b=db.books.find(x=>x.id===bookId);if(!r)return;r.bookId=bookId;r.subject=b?.subject||r.subject;syncPinnedTemplate(r,p);plannerMarkSaved();renderPlannerRows()};
window.plannerUpdateRow=(rowId,key,value)=>{const p=plannerCurrent(),r=p?.rows.find(x=>x.id===rowId);if(!r)return;r[key]=value;if(key==='studyAmount')syncPinnedTemplate(r,p);plannerMarkSaved()};
window.plannerMoveRow=(rowId,direction)=>{const p=plannerCurrent();if(!p||!Array.isArray(p.rows))return;const from=p.rows.findIndex(r=>r.id===rowId),to=from+Number(direction);if(from<0||to<0||to>=p.rows.length)return;[p.rows[from],p.rows[to]]=[p.rows[to],p.rows[from]];plannerMarkSaved();renderPlannerRows()};
window.plannerRemoveRow=rowId=>{const p=plannerCurrent();if(!p)return;const target=p.rows.find(r=>r.id===rowId);if(target?.templateId){db.plannerTemplates=(db.plannerTemplates||[]).filter(t=>t.id!==target.templateId);for(const day of db.planners||[])for(const row of day.rows||[])if(row.templateId===target.templateId)delete row.templateId;}p.rows=p.rows.filter(r=>r.id!==rowId);plannerMarkSaved();renderPlannerRows()};
window.plannerTogglePin=rowId=>{const p=plannerCurrent(),r=p?.rows.find(x=>x.id===rowId);if(!p||!r)return;db.plannerTemplates=Array.isArray(db.plannerTemplates)?db.plannerTemplates:[];const existing=db.plannerTemplates.find(t=>t.id===r.templateId);if(existing){db.plannerTemplates=db.plannerTemplates.filter(t=>t.id!==existing.id);for(const day of db.planners||[])for(const row of day.rows||[])if(row.templateId===existing.id)delete row.templateId;}else{if(!r.subject&&!r.bookId&&!r.studyAmount)return alert('고정하기 전에 과목, 문제집 또는 공부량을 입력해 주세요.');const t={id:uid(),studentId:p.studentId,subject:r.subject||db.books.find(b=>b.id===r.bookId)?.subject||'',bookId:r.bookId||'',studyAmount:r.studyAmount||'',created:Date.now()};db.plannerTemplates.push(t);r.templateId=t.id;}plannerMarkSaved();renderPlannerRows()};
$('plannerAddRow').onclick=()=>{const p=ensurePlanner();if(!p)return alert('먼저 학생과 날짜를 선택해 주세요.');p.rows.push({id:uid(),subject:'',bookId:'',studyAmount:'',done:false});plannerMarkSaved();renderPlannerRows()};
$('plannerSave').onclick=()=>{const p=ensurePlanner();if(!p)return alert('학생과 날짜를 선택해 주세요.');plannerMarkSaved();alert('오늘의 플래너를 저장했어요.')};
['plannerStart','plannerEnd','plannerDuration'].forEach(id=>{const el=$(id);if(el)el.addEventListener('change',plannerMarkSaved)});
$('plannerStudent').addEventListener('change',()=>{activePlannerId=null;loadPlanner()});
$('plannerDate').addEventListener('change',()=>{activePlannerId=null;$('plannerWeekday').value=weekdayKo($('plannerDate').value);loadPlanner()});
window.plannerAttachPdf=async rowId=>{const p=plannerCurrent(),r=p?.rows.find(x=>x.id===rowId),book=db.books.find(b=>b.id===r?.bookId);if(!book)return alert('먼저 문제집을 선택해 주세요.');if(!window.desktopStore?.chooseBookPdf)return alert('PDF 저장 기능을 사용할 수 없는 실행 환경입니다. 설치된 PC 프로그램에서 이용해 주세요.');try{const result=await window.desktopStore.chooseBookPdf(book.id);if(!result||result.canceled)return;if(!result.ok)throw new Error(result.error||'PDF 등록 실패');book.pdfPath=result.relativePath;book.pdfName=result.name;const bytes=await window.desktopStore.readBookPdf(book.pdfPath);if(window.pdfjsLib&&bytes){const task=pdfjsLib.getDocument({data:new Uint8Array(bytes)});const doc=await task.promise;book.pdfPageCount=doc.numPages;doc.destroy()}plannerMarkSaved();renderPlannerRows()}catch(e){console.error(e);alert('교재 PDF를 등록하지 못했습니다. '+e.message)}};
window.plannerApplyPdfRange=(rowId)=>{const p=plannerCurrent(),r=p?.rows.find(x=>x.id===rowId),b=db.books.find(x=>x.id===r?.bookId);if(!r||!b?.pdfPath)return;const start=Number($(`pdfStart_${rowId}`).value),end=Number($(`pdfEnd_${rowId}`).value||start),max=Number(b.pdfPageCount)||999999;if(!Number.isInteger(start)||!Number.isInteger(end)||start<1||end<start||end>max)return alert(`PDF 쪽수는 1~${max} 사이에서 시작 쪽보다 같거나 큰 끝 쪽을 입력해 주세요.`);r.studyAmount=`PDF ${start}${end!==start?`~${end}`:''}쪽`;plannerMarkSaved();renderPlannerRows()};
function plannerSheetMarkup(p){
 const st=db.students.find(x=>x.id===p.studentId);
 const rows=p.rows.map(r=>{const b=db.books.find(x=>x.id===r.bookId);return `<tr><td>${esc(r.subject||b?.subject||'')}</td><td>${esc(b?.name||'')}</td><td>${esc(r.studyAmount||'')}</td><td class="check-cell">□</td><td class="blank-cell">&nbsp;</td></tr>`}).join('');
 const rowHeight=Math.max(17,Math.min(32,Math.floor(205/Math.max(1,p.rows.length))));
 return `<div class="planner-sheet" style="--planner-row-height:${rowHeight}mm"><h2>오늘의 공부 플래너</h2><div class="planner-headline"><span>이름: ${esc(st?.name||'')}</span><span>날짜: ${esc(p.date||'')}</span><span>요일: ${esc(weekdayKo(p.date))}</span><span>시작: ${esc(p.startTime||'')}</span><span>종료: ${esc(p.endTime||'')}</span><span>총 시간: ${esc(p.totalTime||'')}</span></div><table><thead><tr><th>과목</th><th>문제집</th><th>해야 할 공부량</th><th>완료</th><th>모르는 문제</th></tr></thead><tbody>${rows}</tbody></table><div class="planner-foot">완료 체크와 모르는 문제는 공부한 뒤 직접 표시하고 작성하세요.</div></div>`;
}
function closePlannerPreview(){const root=$('printRoot');root.classList.remove('previewing','planner-printing','printing');root.innerHTML=''}
function openPlannerPreview(){
 const p=plannerCurrent();if(!p)return alert('학생과 날짜를 선택해 주세요.');if(!p.rows.length)return alert('미리 볼 학습 계획을 한 줄 이상 추가해 주세요.');
 plannerMarkSaved();const root=$('printRoot');
 root.innerHTML=`<div class="planner-preview-actions no-print"><span class="hint">A4 출력 미리보기 · 빈 체크칸과 모르는 문제 작성 공간을 확인하세요.</span><button class="btn primary" id="plannerPrintNow" type="button">이대로 인쇄하기</button><button class="btn" id="plannerPreviewClose" type="button">닫기</button></div>${plannerSheetMarkup(p)}`;
 root.classList.remove('printing');root.classList.add('previewing','planner-printing');
 const sheet=root.querySelector('.planner-sheet');const pagePx=192*96/25.4;sheet.style.zoom=String(Math.min(1,Math.max(.35,(window.innerWidth-56)/pagePx)));
 $('plannerPrintNow').onclick=()=>{sheet.dataset.previewZoom=sheet.style.zoom;sheet.style.zoom='1';root.classList.remove('previewing');root.classList.add('printing','planner-printing');window.print()};
 $('plannerPreviewClose').onclick=closePlannerPreview;
}
window.addEventListener('afterprint',()=>{const root=$('printRoot');if(root.classList.contains('planner-printing')){const sheet=root.querySelector('.planner-sheet');if(sheet&&sheet.dataset.previewZoom)sheet.style.zoom=sheet.dataset.previewZoom;root.classList.remove('printing');root.classList.add('previewing')}});
$('plannerPreview').onclick=openPlannerPreview;
function openPlannerTab(){loadPlanner()}

// ===== 학습 계획·날짜별 학습 이력: 플래너와 동일한 db.planners 레코드를 사용 =====
const historyStages={
 '수학':['개념 이해','개념 확인 문제','유형별 문제','응용 문제','심화 문제','최상위 문제'],
 '국어':['개념 이해','어휘 학습','지문 이해','문제 풀이','서술형·쓰기','종합 확인'],
 '영어':['파닉스','어휘 학습','문장 이해','문법 이해','듣기·읽기','말하기·쓰기','종합 확인'],
 '사회':['개념 이해','용어 학습','자료 이해','문제 풀이','탐구·적용','종합 확인'],
 '과학':['개념 이해','용어 학습','자료 이해','문제 풀이','탐구·적용','종합 확인']
};
function historyStageOptions(subject,selected=''){const stages=historyStages[subject]||['개념 이해','개념 확인','문제 풀이','응용·적용','종합 확인'];return '<option value="">진행 단계 선택</option>'+stages.map(v=>`<option ${v===selected?'selected':''}>${esc(v)}</option>`).join('')}
// ===== 단원평가·학생별 성적관리 =====
let activeAssessmentId=null;
function loadAssessmentPage(){renderAssessmentList();if(activeAssessmentId&&db.assessments.some(a=>a.id===activeAssessmentId))openAssessment(activeAssessmentId)}
function renderAssessmentList(){const host=$('assessmentList');host.innerHTML=db.assessments.slice().sort((a,b)=>(b.date||'').localeCompare(a.date||'')).map(a=>`<div class="item"><div class="grow"><b>${esc(a.title||a.unit||'단원평가')}</b><br><small>${esc(a.date||'날짜 미입력')} · ${esc(a.subject)} · ${esc(a.grade||'학년 미입력')} · ${esc(a.unit)} · ${(a.questions||[]).length}문항</small></div><button class="smallbtn" onclick="openAssessment('${a.id}')">학생별 채점</button></div>`).join('')||'<p class="hint">아직 등록된 평가가 없습니다. ‘문제 등록’에서 단원평가 문항을 등록해 주세요.</p>'}
function openAssessment(id){const a=db.assessments.find(x=>x.id===id);if(!a)return;activeAssessmentId=id;a.questions=Array.isArray(a.questions)?a.questions:[];$('assessmentScoring').style.display='block';$('assessmentResults').style.display=(a.results||[]).length?'block':'none';$('assessmentMetaLabel').textContent=`${a.title} · ${a.subject} · ${a.grade||''} · ${a.unit||''} · ${a.questions.length}문항`;renderAssessmentScoring(a);if((a.results||[]).length)renderAssessmentResults(a);$('assessmentSaveStatus').textContent=''}
window.openAssessment=openAssessment;
function assessmentResult(a,studentId){return (a.results||[]).find(r=>r.studentId===studentId)}
function assessmentScore(a,result){return a.questions.reduce((sum,q,i)=>sum+(result?.marks?.[i]?Number(q.points)||0:0),0)}
function renderAssessmentScoring(a){const head=$('assessmentScoreHead'),body=$('assessmentScoreRows');head.innerHTML=`<tr><th>학생</th>${a.questions.map(q=>`<th>${esc(q.number)}<br><small>${Number(q.points)||0}점</small></th>`).join('')}<th>총점</th></tr>`;body.innerHTML=db.students.map(st=>{const result=assessmentResult(a,st.id)||{marks:[]};return `<tr><td class="student-name">${esc(st.name)}</td>${a.questions.map((q,i)=>`<td><input type="checkbox" aria-label="${esc(st.name)} ${esc(q.number)} 정답" ${result.marks?.[i]?'checked':''} onchange="assessmentMark('${st.id}',${i},this.checked)"></td>`).join('')}<td class="score-cell" id="assessmentScore_${st.id}">${assessmentScore(a,result)}점</td></tr>`}).join('')||'<tr><td colspan="99" class="hint">등록된 학생이 없습니다.</td></tr>'}
window.assessmentMark=(studentId,index,checked)=>{const a=db.assessments.find(x=>x.id===activeAssessmentId);if(!a)return;let r=assessmentResult(a,studentId);if(!r){r={studentId,marks:[],updated:Date.now()};a.results.push(r)}r.marks[index]=!!checked;r.updated=Date.now();const st=$(`assessmentScore_${studentId}`);if(st)st.textContent=assessmentScore(a,r)+'점'};
$('assessmentSaveScores').onclick=()=>{const a=db.assessments.find(x=>x.id===activeAssessmentId);if(!a)return;db.students.forEach(st=>{if(!assessmentResult(a,st.id))a.results.push({studentId:st.id,marks:[],updated:Date.now()})});a.updated=Date.now();if(!save())return;$('assessmentSaveStatus').textContent='채점 결과 저장 완료';renderAssessmentResults(a);$('assessmentResults').style.display='block'};
function renderAssessmentResults(a){$('assessmentResultList').innerHTML=(a.results||[]).map(r=>{const st=db.students.find(x=>x.id===r.studentId);if(!st)return '';const wrong=a.questions.filter((q,i)=>!r.marks?.[i]);return `<div class="assessment-result-row"><div class="grow"><b>${esc(st.name)} · ${assessmentScore(a,r)}점</b><br><small>평가일 ${esc(r.assessmentDate||'미입력')} · 오답 ${wrong.length}문항</small></div><button class="btn" ${wrong.length?'':'disabled'} onclick="previewAssessmentOutput('${a.id}','${st.id}','wrong')">오답 문제지 미리보기</button><button class="btn primary" ${wrong.length?'':'disabled'} onclick="previewAssessmentOutput('${a.id}','${st.id}','answer')">정답지 미리보기</button></div>`}).join('')||'<p class="hint">아직 채점 결과가 저장되지 않았습니다.</p>'}
window.previewAssessmentOutput=(assessmentId,studentId,kind)=>{const a=db.assessments.find(x=>x.id===assessmentId),r=a&&assessmentResult(a,studentId),st=db.students.find(x=>x.id===studentId);if(!a||!r||!st)return;const wrong=a.questions.filter((q,i)=>!r.marks?.[i]);if(!wrong.length)return alert('이 학생은 오답이 없습니다.');const qs=wrong.map(q=>({...q,images:q.images?.length?q.images:(q.image?[q.image]:[])}));const info=`<span>이름: ${esc(st.name)}</span><span>평가: ${esc(a.title)}</span><span>날짜: ${esc(r.assessmentDate||'')}</span><span>점수: ${assessmentScore(a,r)}점</span>`;const html=qs.map((q,i)=>kind==='answer'?buildQuestionHtml(q,i+1,true):buildQuestionHtml(q,i+1,false)).join('');const root=$('printRoot');root.innerHTML=`<div class="builder-preview-actions no-print"><button class="btn primary" onclick="window.print()">인쇄하기</button><button class="btn" onclick="document.getElementById('printRoot').classList.remove('builder-previewing');document.getElementById('printRoot').innerHTML=''">닫기</button></div><div class="builder-preview-page"><div class="builder-preview-head">${a.logo?`<img class="builder-preview-logo" src="${a.logo}">`:'<div class="builder-preview-logo">로고</div>'}<div><div class="builder-preview-title">${esc(a.title)} ${kind==='answer'?'정답지':'오답 문제지'}</div><div style="text-align:center">${esc(a.orgName||'')}</div></div></div><div class="builder-preview-info">${info}</div>${html}</div>`;root.classList.add('builder-previewing')};
window.printAssessmentStudent=(assessmentId,studentId)=>{const a=db.assessments.find(x=>x.id===assessmentId),r=a&&assessmentResult(a,studentId),st=db.students.find(x=>x.id===studentId);if(!a||!r||!st)return;const wrong=a.questions.filter((q,i)=>!r.marks?.[i]);if(!wrong.length)return alert('이 학생은 오답이 없습니다.');const questionHtml=wrong.map(q=>{const p=db.problems.find(x=>x.id===q.problemId),img=q.image||p?.image;return `<section class="assessment-print-question"><h3>${q.number}번</h3>${img?`<img src="${img}" alt="${q.number}번 문제">`:`<div class="assessment-no-image">문제 이미지가 등록되지 않았습니다. (문항 ${q.number}번)</div>`}</section>`}).join('');const answerHtml=wrong.map(q=>{const p=db.problems.find(x=>x.id===q.problemId);const answer=q.answer||p?.answer||'',explanation=q.explanation||p?.explanation||'';return `<div class="assessment-answer-row"><b>${q.number}번</b><span>정답: ${esc(answer||'미입력')}</span>${explanation?`<p>${esc(explanation)}</p>`:''}</div>`}).join('');const root=$('printRoot');root.innerHTML=`<div class="assessment-print-sheet"><h2>단원평가 오답 문제지</h2><p>${esc(st.name)} · ${esc(a.title)} · ${esc(a.date)}</p>${questionHtml}</div><div class="assessment-print-sheet"><h2>맞춤 정답지</h2><p>${esc(st.name)} · ${esc(a.title)} · ${esc(a.date)}</p>${answerHtml}</div>`;root.classList.add('printing');window.print();setTimeout(()=>{root.classList.remove('printing');root.innerHTML=''},800)};
const assessmentPrintCss=`@media print{#printRoot.printing .assessment-print-sheet{display:block!important;width:192mm;min-height:270mm;padding:5mm;page-break-after:always;break-after:page;color:#111}#printRoot.printing .assessment-print-sheet:last-child{page-break-after:auto;break-after:auto}.assessment-print-question{margin:10mm 0;page-break-inside:avoid}.assessment-print-question img{display:block;max-width:100%;max-height:180mm;object-fit:contain;margin:4mm auto}.assessment-no-image{border:1px dashed #999;padding:15mm;text-align:center;color:#555}.assessment-answer-row{border-bottom:1px solid #bbb;padding:8mm 2mm}.assessment-answer-row p{margin:3mm 0 0}}`;
const assessmentStyle=document.createElement('style');assessmentStyle.textContent=assessmentPrintCss;document.head.appendChild(assessmentStyle);

refresh();renderStudents();$('plannerDate').value=todayISO();loadPlanner();loadAssessmentPage();
const oldRefresh=refresh;refresh=function(){oldRefresh();renderStudents()};
