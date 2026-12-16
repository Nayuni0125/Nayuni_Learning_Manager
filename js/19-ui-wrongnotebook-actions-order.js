
(()=>{
 const root=document.getElementById('wrongNotebookBuilder');
 if(!root)return;
 const preview=root.querySelector('#wnLivePreview');
 const content=preview?.querySelector('.builder-live-preview-content');
 const saved=root.querySelector('#wnSavedCard');
 const previewBtn=root.querySelector('#wnPreviewBtn');
 const saveBtn=root.querySelector('#wnSaveNotebookBtn');
 if(previewBtn&&saveBtn&&content){
   previewBtn.textContent='미리보기 인쇄';
   let actions=preview.querySelector('.wn-preview-actions');
   if(!actions){actions=document.createElement('div');actions.className='wn-preview-actions';content.insertAdjacentElement('afterend',actions);}
   actions.appendChild(previewBtn); actions.appendChild(saveBtn);
   const msg=root.querySelector('#wnAssignMessage'); if(msg)actions.appendChild(msg);
 }
 if(saved&&preview&&!saved.parentElement?.isSameNode(preview))preview.appendChild(saved);
})();