/* v1.17.3: 저장된 오답노트·평가지 수정/삭제 관리 */
(function(){
  'use strict';
  const $ = id => document.getElementById(id);
  const esc = value => String(value ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  const array = value => Array.isArray(value) ? value : [];
  if (typeof db === 'undefined' || typeof save !== 'function') return;

  const style = document.createElement('style');
  style.id = 'saved-record-management-style-v1173';
  style.textContent = `
    #nayuniSavedEditor{position:fixed;inset:0;z-index:10050;background:rgba(15,23,42,.56);display:flex;align-items:center;justify-content:center;padding:18px;box-sizing:border-box}
    #nayuniSavedEditor[hidden]{display:none!important}
    #nayuniSavedEditor .nre-dialog{width:min(900px,100%);max-height:92vh;display:flex;flex-direction:column;background:#fff;color:#1f2937;border-radius:14px;box-shadow:0 18px 60px rgba(0,0,0,.28);overflow:hidden}
    #nayuniSavedEditor .nre-head{padding:16px 20px;border-bottom:1px solid #e5e7eb;display:flex;align-items:center;justify-content:space-between;gap:12px}
    #nayuniSavedEditor .nre-head h2{font-size:20px;margin:0}
    #nayuniSavedEditor .nre-body{padding:18px 20px;overflow:auto}
    #nayuniSavedEditor .nre-footer{padding:14px 20px;border-top:1px solid #e5e7eb;display:flex;justify-content:flex-end;gap:8px}
    #nayuniSavedEditor .nre-meta{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:12px;margin-bottom:16px}
    #nayuniSavedEditor label{display:block;font-weight:700;font-size:13px;margin-bottom:5px}
    #nayuniSavedEditor input,#nayuniSavedEditor textarea,#nayuniSavedEditor select{width:100%;box-sizing:border-box;border:1px solid #cbd5e1;border-radius:8px;padding:9px 10px;font:inherit;background:#fff;color:inherit}
    #nayuniSavedEditor textarea{min-height:66px;resize:vertical;line-height:1.45}
    #nayuniSavedEditor .nre-q-list{display:flex;flex-direction:column;gap:10px}
    #nayuniSavedEditor .nre-q-card{border:1px solid #dbe2ea;border-radius:10px;padding:12px;background:#f8fafc}
    #nayuniSavedEditor .nre-q-head{display:flex;align-items:center;justify-content:space-between;gap:8px;margin-bottom:10px}
    #nayuniSavedEditor .nre-q-head strong{font-size:14px}
    #nayuniSavedEditor .nre-q-tools{display:flex;gap:5px;flex-wrap:wrap}
    #nayuniSavedEditor .nre-field-grid{display:grid;grid-template-columns:1fr 1fr;gap:10px;margin-top:9px}
    #nayuniSavedEditor .nre-image-note{font-size:12px;color:#64748b;margin-top:7px}
    #nayuniSavedEditor .nre-hint{font-size:13px;color:#64748b;margin:0 0 14px}
    #nayuniSavedEditor .nre-btn{border:1px solid #cbd5e1;background:#fff;color:#1f2937;border-radius:7px;padding:7px 10px;font-size:13px;cursor:pointer}
    #nayuniSavedEditor .nre-btn.primary{background:#2458a6;border-color:#2458a6;color:#fff}
    #nayuniSavedEditor .nre-btn.danger{border-color:#e7b8b8;color:#b42318}
    #nayuniSavedEditor .nre-actions{display:flex;gap:6px;align-items:center;flex-wrap:wrap}
    #wnSavedList .nre-list-actions,#abSavedList .nre-list-actions{display:flex;gap:6px;flex-wrap:wrap;margin-left:8px}
    #wnSavedList .nre-list-actions button,#abSavedList .nre-list-actions button{white-space:nowrap}
    @media(max-width:640px){
      #nayuniSavedEditor{padding:7px}
      #nayuniSavedEditor .nre-dialog{max-height:96vh}
      #nayuniSavedEditor .nre-meta,#nayuniSavedEditor .nre-field-grid{grid-template-columns:1fr}
      #nayuniSavedEditor .nre-body{padding:14px}
      #nayuniSavedEditor .nre-head,#nayuniSavedEditor .nre-footer{padding:12px 14px}
      #wnSavedList .item,#abSavedList .item{flex-wrap:wrap}
      #wnSavedList .nre-list-actions,#abSavedList .nre-list-actions{margin-left:0}
    }`;
  document.head.appendChild(style);

  const overlay = document.createElement('div');
  overlay.id = 'nayuniSavedEditor';
  overlay.hidden = true;
  overlay.innerHTML = `
    <section class="nre-dialog" role="dialog" aria-modal="true" aria-labelledby="nreTitle">
      <div class="nre-head"><h2 id="nreTitle">저장 자료 수정</h2><button class="nre-btn" type="button" data-nre-close aria-label="닫기">닫기</button></div>
      <div class="nre-body" id="nreBody"></div>
      <div class="nre-footer"><button class="nre-btn" type="button" data-nre-close>취소</button><button class="nre-btn primary" type="button" data-nre-save>변경 내용 저장</button></div>
    </section>`;
  document.body.appendChild(overlay);

  let editorState = null;
  function openEditor(title, type, id, bodyHtml){
    editorState = {type,id};
    $('nreTitle').textContent = title;
    $('nreBody').innerHTML = bodyHtml;
    overlay.hidden = false;
    document.body.style.overflow = 'hidden';
    const first = $('nreBody').querySelector('input,textarea,select');
    first?.focus();
  }
  function closeEditor(){
    overlay.hidden = true;
    document.body.style.overflow = '';
    editorState = null;
  }
  function metaField(label, name, value, type='text'){
    return `<div><label>${esc(label)}</label><input type="${type}" data-meta="${esc(name)}" value="${esc(value)}"></div>`;
  }
  function qCard(q, index, mode){
    q = q && typeof q === 'object' ? q : {};
    const choices = Array.isArray(q.choices) ? q.choices : (typeof q.choices === 'string' ? q.choices.split(/\r?\n/) : []);
    const images = Array.isArray(q.images) ? q.images : (q.image ? [q.image] : []);
    return `<article class="nre-q-card" data-qrow data-source-index="${index}">
      <div class="nre-q-head"><strong>${index+1}번 문항</strong><div class="nre-q-tools">
        <button class="nre-btn" type="button" data-qmove="-1" title="위로 이동">↑</button>
        <button class="nre-btn" type="button" data-qmove="1" title="아래로 이동">↓</button>
        <button class="nre-btn danger" type="button" data-qremove>문항 제외</button>
      </div></div>
      ${mode==='assessment' ? `<div style="max-width:130px"><label>배점</label><input type="number" min="0.5" step="0.5" data-qfield="points" value="${esc(Number(q.points)||5)}"></div>` : ''}
      <div style="margin-top:9px"><label>문제 내용</label><textarea data-qfield="questionText" placeholder="문제 내용을 입력하세요.">${esc(q.questionText||'')}</textarea></div>
      <div class="nre-field-grid">
        <div><label>보기 (한 줄에 하나씩)</label><textarea data-qfield="choices" placeholder="보기 1&#10;보기 2">${esc(choices.join('\n'))}</textarea></div>
        <div><label>정답</label><textarea data-qfield="answer" placeholder="정답">${esc(q.answer||'')}</textarea></div>
      </div>
      <div style="margin-top:9px"><label>해설</label><textarea data-qfield="explanation" placeholder="해설">${esc(q.explanation||'')}</textarea></div>
      ${images.length ? `<div class="nre-image-note">기존 첨부 이미지 ${images.length}개는 수정 중에도 그대로 보존됩니다.</div>` : ''}
    </article>`;
  }

  function renderWrongNotesList(){
    const host = $('wnSavedList');
    if(!host) return;
    host.innerHTML = array(db.wrongNotes).slice().reverse().map(n=>`
      <div class="item"><span class="grow"><b>${esc(n.studentName||'학생')} · ${esc(n.date||'')}</b><br><small>${array(n.questions).length}문항</small></span>
        <button class="smallbtn" type="button" data-open-note="${esc(n.id)}">미리보기·인쇄·PDF</button>
        <span class="nre-list-actions"><button class="smallbtn" type="button" data-edit-note="${esc(n.id)}">수정</button><button class="smallbtn danger" type="button" data-delete-note="${esc(n.id)}">삭제</button></span>
      </div>`).join('') || '<p class="hint">저장된 오답노트가 없습니다.</p>';
  }
  function renderAssessmentsList(){
    const host = $('abSavedList');
    if(!host) return;
    host.innerHTML = array(db.assessments).map(a=>`
      <div class="item"><span class="grow"><b>${esc(a.title||'평가지')}</b><br><small>${esc(a.subject||'')} · ${esc(a.grade||'')} · ${array(a.questions).length}문항</small></span>
        <button class="smallbtn" type="button" data-preview-assessment="${esc(a.id)}">미리보기·인쇄·PDF</button>
        <button class="smallbtn" type="button" data-score-assessment="${esc(a.id)}">채점하기</button>
        <span class="nre-list-actions"><button class="smallbtn" type="button" data-edit-assessment="${esc(a.id)}">수정</button><button class="smallbtn danger" type="button" data-delete-assessment="${esc(a.id)}">삭제</button></span>
      </div>`).join('') || '<p class="hint">저장된 평가지가 없습니다.</p>';
  }

  function editWrongNote(id){
    const note = array(db.wrongNotes).find(x=>String(x.id)===String(id));
    if(!note) return;
    const qs = array(note.questions);
    const body = `<p class="nre-hint">학생 이름·날짜·문제 내용·보기·정답·해설을 고칠 수 있어요. 문항을 제외해도 원본 문제은행의 문제는 삭제되지 않습니다.</p>
      <div class="nre-meta">
        ${metaField('학생 이름','studentName',note.studentName||'')}
        ${metaField('작성 날짜','date',note.date||'','date')}
        ${metaField('교재·출처 메모','bookLabel',note.bookLabel||'')}
      </div>
      <div class="nre-q-list">${qs.map((q,i)=>qCard(q,i,'wrong')).join('') || '<p class="nre-hint">저장된 문항이 없습니다.</p>'}</div>`;
    openEditor('저장된 오답노트 수정','wrongNote',id,body);
  }

  function editAssessment(id){
    const a = array(db.assessments).find(x=>String(x.id)===String(id));
    if(!a) return;
    const qs = array(a.questions);
    const body = `<p class="nre-hint">평가지 정보와 문항 내용을 수정할 수 있어요. 문항 순서를 바꾸거나 제외할 수도 있습니다. 기존 채점 기록은 문항 ID를 기준으로 유지하고, 제외한 문항의 채점 항목만 함께 제거합니다.</p>
      <div class="nre-meta">
        ${metaField('평가지 이름','title',a.title||'')}
        ${metaField('과목','subject',a.subject||'')}
        <div><label>학년</label><select data-meta="grade"><option value="">선택</option>${Array.from({length:6},(_,i)=>`${i+1}학년`).map(g=>`<option value="${g}" ${a.grade===g?'selected':''}>${g}</option>`).join('')}</select></div>
        <div><label>학기</label><select data-meta="term"><option value="">선택</option><option value="1학기" ${a.term==='1학기'?'selected':''}>1학기</option><option value="2학기" ${a.term==='2학기'?'selected':''}>2학기</option></select></div>
        ${metaField('단원','unit',a.unit||'')}
      </div>
      <div class="nre-q-list">${qs.map((q,i)=>qCard(q,i,'assessment')).join('') || '<p class="nre-hint">저장된 문항이 없습니다.</p>'}</div>`;
    openEditor('저장된 평가지 수정','assessment',id,body);
  }

  function removeRecord(type,id){
    if(type==='wrongNote'){
      const index = array(db.wrongNotes).findIndex(x=>String(x.id)===String(id));
      if(index<0) return;
      const note = db.wrongNotes[index];
      if(!confirm(`${note.studentName||'학생'}의 ${note.date||''} 오답노트를 삭제할까요?\n삭제한 오답노트는 복구할 수 없습니다.`)) return;
      db.wrongNotes.splice(index,1);
      if(!save()){db.wrongNotes.splice(index,0,note);return;}
      renderWrongNotesList();
      return;
    }
    const index = array(db.assessments).findIndex(x=>String(x.id)===String(id));
    if(index<0) return;
    const item = db.assessments[index];
    const resultCount = array(item.results).length;
    if(!confirm(`'${item.title||'평가지'}'를 삭제할까요?\n연결된 학생별 채점 결과 ${resultCount}건도 함께 삭제됩니다.\n삭제한 자료는 복구할 수 없습니다.`)) return;
    db.assessments.splice(index,1);
    if(!save()){db.assessments.splice(index,0,item);return;}
    renderAssessmentsList();
    if(typeof renderAssessmentList==='function') renderAssessmentList();
    const scoring=$('assessmentScoring'), results=$('assessmentResults');
    if(typeof activeAssessmentId!=='undefined'&&String(activeAssessmentId)===String(id)){
      activeAssessmentId=null;
      if(scoring)scoring.style.display='none';
      if(results)results.style.display='none';
    }
  }

  function collectQuestionRows(sourceQuestions, mode){
    const rows = Array.from($('nreBody').querySelectorAll('[data-qrow]'));
    const questions=[], sourceIndices=[];
    rows.forEach((row, i)=>{
      const oldIndex=Number(row.dataset.sourceIndex);
      const original=sourceQuestions[oldIndex];
      if(!original) return;
      const q={...original};
      row.querySelectorAll('[data-qfield]').forEach(field=>{
        const key=field.dataset.qfield;
        if(key==='choices') q.choices=field.value.split(/\r?\n/).map(x=>x.trim()).filter(Boolean);
        else if(key==='points') q.points=Math.max(0.5,Number(field.value)||5);
        else q[key]=field.value;
      });
      if(mode==='assessment') q.number=i+1;
      questions.push(q);
      sourceIndices.push(oldIndex);
    });
    return {questions,sourceIndices};
  }

  function saveWrongNoteEdit(id){
    const note = array(db.wrongNotes).find(x=>String(x.id)===String(id));
    if(!note) return;
    const original = {...note, questions:note.questions, updated:note.updated};
    const name=$('nreBody').querySelector('[data-meta="studentName"]')?.value.trim()||'';
    const date=$('nreBody').querySelector('[data-meta="date"]')?.value||'';
    if(!name){alert('학생 이름을 입력해 주세요.');return;}
    const collected=collectQuestionRows(array(note.questions),'wrong');
    if(!collected.questions.length){alert('오답노트에는 최소 한 문항이 필요합니다. 문항이 없다면 오답노트 자체를 삭제해 주세요.');return;}
    const bookLabel=$('nreBody').querySelector('[data-meta="bookLabel"]')?.value.trim()||'';
    Object.assign(note,{studentName:name,date,bookLabel,questions:collected.questions,updated:Date.now()});
    if(!save()){Object.assign(note,original);return;}
    closeEditor();
    renderWrongNotesList();
  }

  function saveAssessmentEdit(id){
    const a = array(db.assessments).find(x=>String(x.id)===String(id));
    if(!a) return;
    const original={...a,questions:a.questions,results:a.results,updated:a.updated,questionCount:a.questionCount};
    const body=$('nreBody');
    const title=body.querySelector('[data-meta="title"]')?.value.trim()||'';
    if(!title){alert('평가지 이름을 입력해 주세요.');return;}
    const collected=collectQuestionRows(array(a.questions),'assessment');
    if(!collected.questions.length){alert('평가지에는 최소 한 문항이 필요합니다. 문항이 없다면 평가지 자체를 삭제해 주세요.');return;}
    const oldQuestions=array(a.questions);
    // 채점 결과는 기존 문항의 원래 인덱스를 따라 새 순서로 재배열합니다.
    const nextResults=array(a.results).map(result=>({
      ...result,
      marks:collected.sourceIndices.map(oldIndex=>!!array(result.marks)[oldIndex]),
      updated:Date.now()
    }));
    Object.assign(a,{
      title,
      subject:body.querySelector('[data-meta="subject"]')?.value.trim()||'',
      grade:body.querySelector('[data-meta="grade"]')?.value||'',
      term:body.querySelector('[data-meta="term"]')?.value||'',
      unit:body.querySelector('[data-meta="unit"]')?.value.trim()||'',
      questions:collected.questions,
      questionCount:collected.questions.length,
      results:nextResults,
      updated:Date.now()
    });
    if(!save()){Object.assign(a,original);return;}
    closeEditor();
    renderAssessmentsList();
    if(typeof renderAssessmentList==='function') renderAssessmentList();
  }

  overlay.addEventListener('click',e=>{
    if(e.target===overlay || e.target.closest('[data-nre-close]')){closeEditor();return;}
    const remove=e.target.closest('[data-qremove]');
    if(remove){remove.closest('[data-qrow]')?.remove();return;}
    const move=e.target.closest('[data-qmove]');
    if(move){
      const row=move.closest('[data-qrow]'), delta=Number(move.dataset.qmove), sibling=delta<0?row?.previousElementSibling:row?.nextElementSibling;
      if(row&&sibling){const list=row.parentElement;if(delta<0)list.insertBefore(row,sibling);else list.insertBefore(sibling,row);}
      return;
    }
    if(e.target.closest('[data-nre-save]')){
      if(!editorState)return;
      if(editorState.type==='wrongNote')saveWrongNoteEdit(editorState.id);
      else saveAssessmentEdit(editorState.id);
    }
  });
  document.addEventListener('keydown',e=>{if(e.key==='Escape'&&!overlay.hidden)closeEditor();});

  $('wnSavedList')?.addEventListener('click',e=>{
    const edit=e.target.closest('[data-edit-note]');
    if(edit){e.preventDefault();editWrongNote(edit.dataset.editNote);return;}
    const del=e.target.closest('[data-delete-note]');
    if(del){e.preventDefault();removeRecord('wrongNote',del.dataset.deleteNote);}
  });
  $('abSavedList')?.addEventListener('click',e=>{
    const edit=e.target.closest('[data-edit-assessment]');
    if(edit){e.preventDefault();editAssessment(edit.dataset.editAssessment);return;}
    const del=e.target.closest('[data-delete-assessment]');
    if(del){e.preventDefault();removeRecord('assessment',del.dataset.deleteAssessment);return;}
    const preview=e.target.closest('[data-preview-assessment]');
    if(preview){e.preventDefault();window.openSavedAssessmentPreview?.(preview.dataset.previewAssessment);return;}
    const score=e.target.closest('[data-score-assessment]');
    if(score){e.preventDefault();if(typeof window.tab==='function')window.tab('assessment');window.openAssessment?.(score.dataset.scoreAssessment);}
  });

  // Later builder refreshes use this renderer, so edit/delete controls remain visible.
  window.renderSavedAssessments=renderAssessmentsList;
  renderWrongNotesList();
  renderAssessmentsList();
})();