
(()=>{
 const wnPreview=document.getElementById('wnLivePreview');
 const wnSaved=document.getElementById('wnSavedCard');
 if(wnPreview&&wnSaved)wnPreview.appendChild(wnSaved);
 const abPreview=document.getElementById('abLivePreview');
 const abSaved=document.getElementById('abSavedCard');
 if(abPreview&&abSaved)abPreview.appendChild(abSaved);
})();