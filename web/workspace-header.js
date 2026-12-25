(function(){
  'use strict';
  const $=id=>document.getElementById(id),menu=$('workspaceDocumentMenu');
  if(!menu)return;
  const shortLabels={
    'zh-CN':{full:'引用',format:'格式',verify:'真伪',dist:'分布',report:'报告'},
    'en-US':{full:'Cite',format:'Style',verify:'Verify',dist:'Stats',report:'Report'}
  };
  function updateLabels(){
    const labels=shortLabels[window.CitationI18n?.locale]||shortLabels['zh-CN'];
    $('workspaceHomeBrand').textContent=window.CitationI18n?.locale==='en-US'?'CiteRev':'引用审查';
    document.querySelectorAll('.workspace-nav [data-workspace-tab]').forEach(button=>{button.querySelector('.workspace-tab-short').textContent=labels[button.dataset.workspaceTab];});
  }
  function closeMenus(){menu.open=false;}
  document.addEventListener('click',event=>{
    if(!menu.contains(event.target)||event.target.closest('.workspace-menu-content button'))closeMenus();
  });
  document.addEventListener('keydown',event=>{
    if(event.key!=='Escape'||!menu.open)return;
    closeMenus();menu.querySelector('summary').focus({preventScroll:true});event.stopPropagation();
  });
  // Pointer events in a same-origin document do not bubble out of its iframe.
  document.querySelectorAll('#workspaceFrame,#settingsFrame').forEach(frame=>frame.addEventListener('load',()=>{
    try{frame.contentDocument?.addEventListener('pointerdown',closeMenus);}catch(_){}
  }));
  window.addEventListener('cr:locale-change',updateLabels);
  updateLabels();
})();
