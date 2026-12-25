/* A persistent, explicit check action outside the document's scrolling settings. */
(function(global){
  'use strict';
  const button=document.getElementById('btnCheck'),bar=document.getElementById('reviewRunbar');
  if(!button||!bar)return;
  let state='ready',completed=false,dirty=false,generation=0;
  const text=value=>global.CitationI18n?.text(value)||value;
  const settingsHeader=document.querySelector?.('.review-detail-header');
  let settingsPreference=null,settingsToggle=null,settingsPanel=null,settingsSummary=null;
  if(settingsHeader){
    settingsPanel=document.createElement('div');settingsPanel.id='reviewSettingsPanel';settingsPanel.className='review-settings-panel';settingsPanel.append(...settingsHeader.childNodes);
    settingsToggle=document.createElement('button');settingsToggle.type='button';settingsToggle.className='review-settings-toggle';settingsToggle.setAttribute('aria-controls',settingsPanel.id);
    settingsToggle.innerHTML='<span class="review-settings-label"></span><span class="review-settings-summary" translate="no"></span><span class="review-settings-chevron" aria-hidden="true"></span>';
    settingsSummary=settingsToggle.querySelector('.review-settings-summary');
    settingsToggle.addEventListener('click',()=>{settingsPreference=settingsToggle.getAttribute('aria-expanded')!=='true';render();});
    settingsHeader.append(settingsToggle,settingsPanel);
  }
  function renderSettings(choice,profile){
    if(!settingsToggle)return;
    const expanded=settingsPreference??!completed;
    settingsToggle.setAttribute('aria-expanded',String(expanded));settingsPanel.hidden=!expanded;
    settingsToggle.querySelector('.review-settings-label').textContent=text('检查设置');
    const basic=global.CitationReview?.basicEnabled?.(choice),format=global.CitationReview?.formatEnabled?.(choice);
    const parts=[basic?text('一致性'):'',format?text('格式'):''].filter(Boolean);
    if(format&&profile?.name)parts.push(profile.id==='apa7'?text(profile.name):profile.name);
    settingsSummary.textContent=parts.join(' · ')||text('请选择至少一项检查');settingsSummary.title=settingsSummary.textContent;
  }
  function hasContent(){return Boolean(document.getElementById('editor')?.textContent.trim()||document.getElementById('txtBody')?.value.trim());}
  function render(){
    const choice=global.CitationReview?.snapshot(),profile=global.CitationRuleRuntime?.activeProfile;
    const scope=document.documentElement.dataset.reviewScope||'full';
    const mode=document.getElementById('reviewRunMode');
    mode.textContent=global.CitationI18n?.modeName(choice,profile?.id,profile?.name,scope)||choice?.name||text('当前检查');
    const label=state==='working'?'正在检查…':completed?'重新检查':'开始检查';
    const empty=global.CitationReview?.anyEnabled?.()===false;
    const status=empty?'请选择至少一项检查。':state==='working'?'正在按当前设置检查':state==='error'?'检查未完成，请重试':dirty?'设置已更改，请重新检查':state==='complete'?'检查完成':hasContent()?'按当前设置检查':'导入或粘贴文档后开始检查';
    if(button.textContent!==text(label))button.textContent=text(label);
    button.setAttribute('data-i18n-source','');button.setAttribute('aria-label',text(label));
    button.disabled=state==='working'||!hasContent()||empty;
    const summary=document.getElementById('reviewRunStatus');
    if(summary.textContent!==text(status))summary.textContent=text(status);
    summary.setAttribute('data-i18n-source','');bar.dataset.checkState=state;
    bar.setAttribute('aria-busy',String(state==='working'));
    renderSettings(choice,profile);
  }
  function changed(){generation++;state='ready';dirty=completed;render();}
  global.CitationReviewActions=Object.freeze({
    begin(){const token=++generation;state='working';dirty=false;render();return token;},
    finish(token,success){if(token!==generation)return;state=success?'complete':'error';if(success)completed=true;render();},
    changed,
    reset(){generation++;state='ready';completed=false;dirty=false;settingsPreference=null;render();},
    get dirty(){return dirty;},get state(){return state;}
  });
  global.addEventListener('cr:review-change',changed);
  global.addEventListener('cr:rule-ready',changed);
  global.addEventListener('cr:locale-change',render);
  for(const id of ['editor','txtBody'])document.getElementById(id)?.addEventListener('input',changed);
  render();
})(window);
