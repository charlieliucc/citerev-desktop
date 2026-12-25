(function () {
  'use strict';
  const $ = id => document.getElementById(id), storage = window.CitationRuleStorage;
  let busy=false;
  const status = (text,error=false) => { $('settingsStatus').textContent=text; $('settingsStatus').dataset.error=String(error); };
  function confirmAction(title,text,accept) {
    return new Promise(resolve => {
      const dialog=$('ruleConfirm'); $('confirmTitle').textContent=title; $('confirmText').textContent=text; $('confirmAccept').textContent=accept;
      const finish=value=>{dialog.close();$('confirmAccept').onclick=null;$('confirmCancel').onclick=null;dialog.oncancel=null;resolve(value);};
      $('confirmAccept').onclick=()=>finish(true);$('confirmCancel').onclick=()=>finish(false);dialog.oncancel=e=>{e.preventDefault();finish(false);};dialog.showModal();
    });
  }
  async function refresh() {
    const bundle=await storage.getBundle(),select=$('activeRule');
    select.replaceChildren(...bundle.profiles.map(profile=>{const option=document.createElement('option');option.value=profile.id;option.textContent=profile.name;if(profile.id!=='apa7')option.setAttribute('translate','no');return option;}));select.value=bundle.activeID;
    const expanded=new Set([...$('ruleList').querySelectorAll('details[open]')].map(card=>card.dataset.ruleID));
    $('ruleList').replaceChildren(...bundle.profiles.map(profile=>{
      const card=document.createElement('details');card.className='rule-card'+(profile.id===bundle.activeID?' active':'');card.dataset.ruleID=profile.id;card.open=expanded.has(profile.id);
      const head=document.createElement('summary');head.className='rule-card-head';
      const title=document.createElement('h3');title.textContent=profile.name;if(profile.id!=='apa7')title.setAttribute('translate','no');
      const badge=document.createElement('span');badge.className='rule-badge';badge.textContent=profile.id===bundle.activeID?'当前使用':profile.id==='apa7'?'内置规则':'';head.append(title,badge);
      const meta=document.createElement('small');meta.textContent=profile.id+' · 版本 '+(profile.version||'未标注');
      const description=document.createElement('p');if(profile.description&&profile.id!=='apa7')description.setAttribute('translate','no');description.textContent=profile.description||(profile.id==='apa7'?'内置 APA 7 格式检查，不能覆盖或删除。':'未提供说明。');
      const actions=document.createElement('div');actions.className='settings-actions';
      const button=(label,handler)=>{const node=document.createElement('button');node.type='button';node.textContent=label;node.disabled=busy;node.onclick=()=>perform(handler);actions.appendChild(node);return node;};
      if(profile.id!==bundle.activeID)button('启用',async()=>{await storage.setActive(profile.id);status('已启用：'+profile.name);});
      if(profile.id!=='apa7'){
        button('导出',async()=>{const result=await storage.exportProfile(profile.id);if(result.ok)status((result.downloadStarted?'已开始下载：':'已导出：')+profile.name);else if(!result.canceled)throw new Error(result.message||'导出失败。');});
        button('删除',async()=>{if(!await confirmAction('删除规则','删除“'+profile.name+'”？如正在使用，将恢复内置 APA 7。','删除'))return;await storage.remove(profile.id);status('已删除：'+profile.name);});
      }
      const detail=document.createElement('div');detail.className='rule-card-detail';detail.append(meta,description);if(actions.childElementCount)detail.append(actions);card.append(head,detail);return card;
    }));
    select.disabled=busy;$('importRule').disabled=busy;
  }
  async function perform(action) {
    if(busy)return;busy=true;
    $('activeRule').disabled=true;$('importRule').disabled=true;$('ruleList').querySelectorAll('button').forEach(b=>b.disabled=true);
    try{await action();}catch(error){status(error.message||String(error),true);}
    finally{busy=false;await refresh().catch(error=>status(error.message,true));}
  }
  $('activeRule').onchange=()=>{const id=$('activeRule').value;perform(async()=>{await storage.setActive(id);status('已切换检查规则。');});};
  $('importRule').onclick=()=>$('ruleFile').click();
  $('ruleFile').onchange=()=>perform(async()=>{
    const file=$('ruleFile').files[0];$('ruleFile').value='';if(!file)return;
    if(file.size>262144)throw new Error('规则大小不得超过 256 KB。');
    const profile=JSON.parse(await file.text()),checked=window.CitationRuleProfile.validate(profile);
    if(!checked.ok)throw new Error(checked.errors.join(' '));
    const bundle=await storage.getBundle();
    if(bundle.profiles.some(p=>p.id===profile.id)&&!await confirmAction('更新已有规则','同 ID 的规则将被替换并启用，请确认已保留需要的旧规则。','更新并启用'))return;
    await storage.importProfile(profile);status('已导入并启用：'+profile.name+'。检查范围由下方模式控制。');
  });
  const apa={schemaVersion:1,id:'example-apa',name:'APA 参数规则模板',version:'1.0.0',description:'示例：调整已有 APA 参数，其他 APA 检查继续保留。',baseStyle:'apa7',config:{etAlThreshold:4}};
  const independent={schemaVersion:1,id:'example-independent',name:'独立规则模板（部分检查）',version:'1.0.0',description:'仅提示 doi: 前缀，不要求每条参考文献都有 DOI。',ruleType:'independent',config:{referenceOrder:'appearance'},rules:{reference:[{id:'doi-prefix',pattern:'\\bdoi\\s*:',flags:'i',condition:'mustNotMatch',severity:'warn',label:'DOI',message:'请核对 doi: 前缀，按投稿要求改为 DOI 链接。'}],inTextStructural:[],inTextStyle:[]}};
  function localizedTemplate(profile){const copy=JSON.parse(JSON.stringify(profile));const t=window.CitationI18n.text;copy.name=t(copy.name);copy.description=t(copy.description);for(const rules of Object.values(copy.rules||{}))for(const rule of rules){if(rule.label)rule.label=t(rule.label);if(rule.message)rule.message=t(rule.message);}return copy;}
  $('downloadApa').onclick=()=>storage.download('apa-parameter-template.json',JSON.stringify(localizedTemplate(apa),null,2)+'\n');
  $('downloadIndependent').onclick=()=>storage.download('independent-rule-template.json',JSON.stringify(localizedTemplate(independent),null,2)+'\n');
  $('settingsReturn').onclick=()=>{
    if(window.parent!==window)window.parent.postMessage({type:'cr:close-settings'},location.protocol==='file:'?'*':location.origin);
    else if(document.referrer&&new URL(document.referrer).origin===location.origin&&!new URL(document.referrer).pathname.endsWith('/settings.html'))history.back();
    else location.href='index.html';
  };
  if(window.CitationDesktop)$('ruleStorageDescription').textContent='规则保存在本机，文档检查在本地完成。';
  function updateGuide(){const link=document.querySelector('a[href^="JSON_RULE_GUIDE"]');if(link)link.href=window.CitationI18n.locale==='en-US'?'JSON_RULE_GUIDE.en-US.md':'JSON_RULE_GUIDE.md';}
  window.addEventListener('cr:locale-change',updateGuide);updateGuide();
  window.addEventListener('cr:rule-ready',()=>refresh().catch(error=>status(error.message,true)));
  window.CitationRuleRuntime.ready.then(refresh).catch(error=>status('规则加载失败：'+error.message,true));
})();
