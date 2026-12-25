/* Persisted review choices shared by the workspace, reviewer, reports and Electron main process. */
(function(root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.CitationReview = factory();
})(typeof window === 'object' ? window : globalThis, function createReview(scope) {
  'use strict';
  const global = typeof window === 'object' ? window : globalThis;
  const defaultScope=typeof document!=='undefined'&&document.documentElement?.dataset.reviewScope==='format'?'format':'full';
  const formatOnly=(scope||defaultScope)==='format';
  const scopeName=formatOnly?'format':'full';
  const owns=container=>(container.dataset.reviewScope||defaultScope)===scopeName;
  const elements=selector=>[...document.querySelectorAll('[data-review-options]')].filter(owns).flatMap(container=>[...container.querySelectorAll(selector)]);
  const KEY=formatOnly?'cr_format_review_options_v1':'cr_review_options_v1';
  const modes=formatOnly?{apa:'APA 7th（内置）',custom:'自定义检查'}:{basic:'引用一致性检查',apa:'引用一致性检查 + 引用格式检查',custom:'自定义检查'};
  const initialMode=formatOnly?'apa':'basic';
  const checks=[
    {id:'missing',label:'引用缺失',group:'一致性检查'},
    {id:'unused',label:'未被引用',group:'一致性检查'},
    {id:'mismatch',label:'疑似作者或年份不一致',group:'一致性检查'},
    {id:'system',label:'引用体系可能不一致',group:'一致性检查'},
    {id:'figureTable',label:'图表引用待核对',group:'一致性检查'},
    {id:'inText',label:'文内引用格式（et al.、连接符、页码等）',group:'APA 格式检查'},
    {id:'authors',label:'参考文献作者写法',group:'APA 格式检查'},
    {id:'year',label:'参考文献年份写法',group:'APA 格式检查'},
    {id:'title',label:'题名大小写',group:'APA 格式检查'},
    {id:'italics',label:'斜体',group:'APA 格式检查'},
    {id:'pages',label:'卷期与页码',group:'APA 格式检查'},
    {id:'doi',label:'DOI / URL 写法',group:'APA 格式检查'},
    {id:'punctuation',label:'标点与其他格式',group:'APA 格式检查'},
    {id:'order',label:'参考文献排序',group:'APA 格式检查'}
  ];
  const availableChecks=formatOnly?checks.filter(x=>x.group!=='一致性检查'&&x.id!=='inText'):checks;
  const defaults=Object.fromEntries(availableChecks.map(x=>[x.id,formatOnly||x.group==='一致性检查']));
  const languageIDs=['zh','en','ja','ko','fr','de','es','ru'];
  const languageModes=['follow','skip-consistency','skip','skip-all','separate'];
  const normalizeLanguage=value=>({mode:languageModes.includes(value?.mode)?value.mode:'follow',language:languageIDs.includes(value?.language)?value.language:'zh',profileID:typeof value?.profileID==='string'?value.profileID:'',...(value?.profile&&typeof value.profile==='object'?{profile:JSON.parse(JSON.stringify(value.profile))}:{})});
  // Existing format-only custom selections must not acquire a new consistency
  // check merely because the application gained one.
  const savedDefault=(check,value)=>check.id==='figureTable'&&value.mode==='custom'&&['missing','unused','mismatch','system'].every(id=>value.checks?.[id]===false)?false:defaults[check.id];
  let revision=0;
  function load() {
    try {const x=JSON.parse(global.localStorage.getItem(KEY)||'{}');return {mode:Object.hasOwn(modes,x.mode)?x.mode:initialMode,checks:{...defaults,...Object.fromEntries(availableChecks.map(c=>[c.id,typeof x.checks?.[c.id]==='boolean'?x.checks[c.id]:savedDefault(c,x)]))},languagePolicy:normalizeLanguage(x.languagePolicy||x.chinese)};}catch(_){return {mode:initialMode,checks:{...defaults},languagePolicy:normalizeLanguage()};}
  }
  let state=load();
  function ruleName(){return global.CitationRuleRuntime?.activeProfile?.name || 'APA 7th（内置）';}
  function modeName(id){if(id==='custom'&&!formatOnly)return selectionName(state);if(formatOnly)return id==='apa'?ruleName():modes[id];return modes[id];}
  const basicIDs=['missing','unused','mismatch','system','figureTable'];
  const groupChecks=group=>availableChecks.filter(check=>group==='basic'?basicIDs.includes(check.id):!basicIDs.includes(check.id));
  function effectiveChecks(choice=state){return Object.fromEntries(availableChecks.map(check=>[check.id,enabled(check.id,choice)]));}
  function selectionName(choice){
    const selected=effectiveChecks(choice),basic=groupChecks('basic'),format=groupChecks('format');
    const all=items=>items.length>0&&items.every(check=>selected[check.id]);
    const any=items=>items.some(check=>selected[check.id]);
    if(all(basic)&&all(format))return '引用一致性检查 + 引用格式检查';
    if(all(basic)&&!any(format))return '引用一致性检查';
    if(all(format)&&!any(basic))return '引用格式检查';
    return any(availableChecks)?'自定义检查':'请选择至少一项检查';
  }
  function selectGroup(group,on){
    const selected=effectiveChecks();
    for(const check of groupChecks(group))selected[check.id]=on;
    change({...state,mode:'custom',checks:selected});
  }
  function anyEnabled(choice=snapshot()){return availableChecks.some(check=>enabled(check.id,choice));}
  function basicEnabled(choice=snapshot()){return basicIDs.some(id=>enabled(id,choice));}
  function formatEnabled(choice=snapshot()){return groupChecks('format').some(check=>enabled(check.id,choice));}
  function useLegacyFormat(){
    let old;try{old=JSON.parse(global.localStorage.getItem('cr_format_review_options_v1')||'{}');}catch(_){}
    const selected=Object.fromEntries(checks.map(check=>[check.id,!basicIDs.includes(check.id)&&(check.id==='inText'||old?.mode!=='custom'||old.checks?.[check.id]!==false)]));
    change({mode:'custom',checks:selected,languagePolicy:old?.mode==='custom'?old.languagePolicy||old.chinese:normalizeLanguage()});
  }
  function snapshot(){
    const languagePolicy=normalizeLanguage(state.languagePolicy);
    const selected=global.CitationRuleRuntime?.availableProfiles?.find(p=>p.id===languagePolicy.profileID);
    if(selected)languagePolicy.profile=selected;
    return {mode:state.mode,name:modeName(state.mode),checks:{...state.checks},languagePolicy,revision};
  }
  function enabled(id,choice=snapshot()) {
    if(formatOnly&&!availableChecks.some(check=>check.id===id))return false;
    if(id==='review')return !formatOnly&&basicIDs.some(id=>enabled(id,choice));
    if(choice.mode==='apa')return true;
    if(choice.mode==='basic')return ['missing','unused','mismatch','system','figureTable'].includes(id);
    return choice.checks[id]===true;
  }
  function change(value,persist=true) {
    if(!Object.hasOwn(modes,value?.mode))return;
    state={mode:value.mode,checks:{...defaults,...Object.fromEntries(availableChecks.map(c=>[c.id,typeof value.checks?.[c.id]==='boolean'?value.checks[c.id]:state.checks[c.id]]))},languagePolicy:normalizeLanguage(value.languagePolicy??value.chinese??state.languagePolicy)};
    revision++;
    if(persist)try{global.localStorage.setItem(KEY,JSON.stringify(state));}catch(_){}
    render();global.dispatchEvent(new Event('cr:review-change'));
    if(persist) {
      if(global.parent!==global)global.parent.postMessage({type:'cr:review-options',options:state,scope:formatOnly?'format':'full'},location.protocol==='file:'?'*':location.origin);
      for(const frame of document.querySelectorAll('iframe'))frame.contentWindow?.postMessage({type:'cr:review-options',options:state,scope:formatOnly?'format':'full'},location.protocol==='file:'?'*':location.origin);
    }
  }
  function formatCheck(item) {
    if(['authors','year','title','italics','pages','doi','punctuation','order'].includes(item.checkID))return item.checkID;
    const text=(item.meta||item.label||'')+' '+(item.message||'');
    if(/斜体/.test(text))return 'italics';
    if(/DOI|URL|网址|doi\.org/i.test(text))return 'doi';
    if(/作者|姓名|首字母|et al\./i.test(text))return 'authors';
    if(/年份|日期/.test(text))return 'year';
    if(/大小写|sentence case|标题|题名/i.test(text))return 'title';
    if(/页码|卷号|期号|卷期|连接号|文章号/.test(text))return 'pages';
    return 'punctuation';
  }
  function render() {
    const localized=(template,values)=>global.CitationI18n?.format(template,values)||template.replace(/\{(\d+)\}/g,(all,id)=>values[id]??all);
    const customRule=global.CitationRuleRuntime?.activeID&&global.CitationRuleRuntime.activeID!=='apa7';
    const displayRule=customRule?ruleName():global.CitationI18n?.text(ruleName())||ruleName();
    for(const el of elements('[data-review-mode]')) {const active=el.dataset.reviewMode===state.mode;el.textContent=global.CitationI18n?.modeName({mode:el.dataset.reviewMode},global.CitationRuleRuntime?.activeID,ruleName(),formatOnly?'format':'full')||modeName(el.dataset.reviewMode);el.setAttribute('data-i18n-source','');el.classList.toggle('active',active);el.setAttribute('aria-pressed',String(active));}
    if(!basicEnabled())for(const el of elements('[data-review-system]'))el.hidden=true;
    for(const cb of elements('[data-review-group]')){
      const items=groupChecks(cb.dataset.reviewGroup),count=items.filter(check=>enabled(check.id,state)).length;
      cb.checked=items.length>0&&count===items.length;cb.indeterminate=count>0&&count<items.length;
    }
    for(const el of elements('[data-review-rule-info]'))el.hidden=!formatEnabled();
    for(const cb of elements('[data-review-check]'))cb.checked=enabled(cb.dataset.reviewCheck,state);
    for(const select of elements('[data-review-language]')){
      const locale=global.CitationI18n?.locale||'zh-CN';
      const names=new Intl.DisplayNames([locale],{type:'language'});
      if(select.dataset.locale!==locale){select.replaceChildren();for(const id of languageIDs){const option=document.createElement('option');option.value=id;option.textContent=names.of(id);option.setAttribute('translate','no');select.append(option);}select.dataset.locale=locale;}
      select.value=state.languagePolicy.language;
    }
    for(const select of elements('[data-review-language-action]'))select.value=state.languagePolicy.mode;
    for(const row of elements('[data-review-language-rule-row]'))row.hidden=state.languagePolicy.mode!=='separate';
    for(const select of elements('[data-review-language-rule]')){
      const profiles=global.CitationRuleRuntime?.availableProfiles||[];
      const saved=state.languagePolicy.profile;
      if(saved&&global.CitationRuleProfile?.validate(saved,{allowBuiltIn:true}).ok&&!profiles.some(p=>p.id===saved.id))profiles.push(saved);
      const signature=JSON.stringify(profiles.map(p=>[p.id,p.name]));
      if(select.dataset.profiles!==signature){
        select.replaceChildren();
        const placeholder=document.createElement('option');placeholder.value='';placeholder.textContent=global.CitationI18n?.text('选择格式规则')||'选择格式规则';select.append(placeholder);
        for(const profile of profiles){const option=document.createElement('option');option.value=profile.id;option.textContent=profile.id==='apa7'?(global.CitationI18n?.text(profile.name)||profile.name):profile.name;option.setAttribute('translate','no');select.append(option);}
        select.dataset.profiles=signature;
      }
      select.value=state.languagePolicy.profileID;
      const invalid=state.languagePolicy.mode==='separate'&&!select.value;
      select.setAttribute('aria-invalid',String(invalid));
      const validation=select.closest('.review-language')?.querySelector('[data-review-language-validation]');if(validation)validation.hidden=!invalid;
    }
    for(const el of elements('[data-review-description]')){
      const basic=basicEnabled(),format=formatEnabled();
      const template=basic&&format?'检查引用对应关系，并按“{1}”核对引用格式。':basic?'自动识别全文主要引用体系，检查引用与参考文献对应关系。':format?'按“{1}”检查文内引用与参考文献格式。':'请选择至少一项检查。';
      el.textContent=localized(template,{1:displayRule});el.setAttribute('data-i18n-source','');
    }
    for(const el of elements('[data-current-rule]')){el.textContent=displayRule;el.setAttribute('data-i18n-source','');}
    for(const el of elements('[data-format-legend]')){el.textContent=localized('{1} · 引用格式检查',{1:displayRule});el.setAttribute('data-i18n-source','');}
  }
  function mount(container) {
    if(!container || !owns(container) || container.dataset.reviewMounted)return;
    container.dataset.reviewMounted='true';
    container.classList.add('review-options');
    container.innerHTML='<div class="review-check-groups" role="group" aria-label="检查内容">'+(formatOnly?[]:[['basic','引用一致性检查']]).concat([['format','引用格式检查']]).map(([id,name])=>'<label class="review-check-group"><input type="checkbox" data-review-group="'+id+'"><span>'+name+'</span></label>').join('')+'</div><p data-review-description></p><div class="review-custom-disclosure"><button type="button" class="review-custom-toggle" aria-expanded="false">自定义检查</button><div data-review-custom hidden>'+[...new Set(availableChecks.map(check=>check.group))].map(group=>'<fieldset><legend'+(group==='APA 格式检查'?' data-format-legend':'')+'>'+ (group==='一致性检查'?'引用一致性检查':group)+'</legend>'+availableChecks.filter(x=>x.group===group).map(x=>'<label><input type="checkbox" data-review-check="'+x.id+'">'+x.label+'</label>').join('')+'</fieldset>').join('')+'</div></div><p class="review-system" data-review-system hidden role="status"></p>';
    const customButton=container.querySelector('.review-custom-toggle'),customPanel=container.querySelector('[data-review-custom]');
    customPanel.id='reviewCustom-'+scopeName+'-'+document.querySelectorAll('.review-custom-toggle').length;
    customButton.setAttribute('aria-controls',customPanel.id);
    if(container.hasAttribute('data-review-inline-help')||container.hasAttribute('data-review-compact')){
      const toolbar=document.createElement('div');toolbar.className='review-check-toolbar';
      toolbar.append(container.querySelector('.review-check-groups'),customButton);container.prepend(toolbar);
    }
    if(container.hasAttribute('data-review-compact'))customPanel.prepend(container.querySelector('[data-review-description]'));
    customButton.addEventListener('click',()=>{
      const open=customButton.getAttribute('aria-expanded')!=='true';customButton.setAttribute('aria-expanded',String(open));customPanel.hidden=!open;
    });
    const language=document.createElement('div');language.className='review-language';
    const id='reviewLanguage-'+scopeName+'-'+document.querySelectorAll('.review-language').length;
    language.innerHTML='<h3>多语言参考文献列表处理</h3><p class="review-language-intro">为所选语言选择要跳过的检查范围，或为参考文献使用另一套格式规则。</p><div class="review-language-row"><label for="'+id+'-language">适用语言</label><select id="'+id+'-language" data-review-language aria-describedby="'+id+'-hint"></select></div><div class="review-language-row"><label for="'+id+'">条目处理</label><select id="'+id+'" data-review-language-action aria-describedby="'+id+'-hint"><option value="follow">跟随主规则</option><option value="skip-consistency">跳过引用一致性检查</option><option value="skip">跳过引用格式检查</option><option value="skip-all">跳过所有检查</option><option value="separate">使用另一规则</option></select></div><div class="review-language-row" data-review-language-rule-row hidden><label for="'+id+'-rule">格式规则</label><select id="'+id+'-rule" data-review-language-rule aria-describedby="'+id+'-validation '+id+'-hint"></select></div><p id="'+id+'-validation" data-review-language-validation hidden>请选择适用的格式规则。</p><p id="'+id+'-hint">按参考文献题名判断语言，对应的正文引用同步应用所选检查范围。其他语言跟随主规则；语言不明确或候选跨语言的条目保留检查，请人工核对。</p>';
    container.querySelector('[data-review-custom]').append(language);
    language.querySelector('[data-review-language]').addEventListener('change',event=>change({...state,mode:'custom',checks:effectiveChecks(),languagePolicy:{...state.languagePolicy,language:event.target.value}}));
    language.querySelector('[data-review-language-action]').addEventListener('change',event=>change({...state,mode:'custom',checks:effectiveChecks(),languagePolicy:{...state.languagePolicy,mode:event.target.value}}));
    language.querySelector('[data-review-language-rule]').addEventListener('change',event=>{
      const profile=global.CitationRuleRuntime?.availableProfiles.find(p=>p.id===event.target.value);
      change({...state,mode:'custom',checks:effectiveChecks(),languagePolicy:{language:state.languagePolicy.language,mode:'separate',profileID:event.target.value,...(profile?{profile}:{})}});
    });
    for(const cb of container.querySelectorAll('[data-review-group]'))cb.addEventListener('change',()=>selectGroup(cb.dataset.reviewGroup,cb.checked));
    for(const cb of container.querySelectorAll('[data-review-check]'))cb.addEventListener('change',()=>change({mode:'custom',checks:{...effectiveChecks(),[cb.dataset.reviewCheck]:cb.checked}}));
    render();
    const info=document.createElement('p');info.className='review-rule-info';info.dataset.reviewRuleInfo='';info.hidden=!formatEnabled();
    const text=document.createElement('span');text.textContent='当前规则：';
    const name=document.createElement('strong');name.dataset.currentRule='';text.appendChild(name);
    const link=document.createElement('a');link.href='settings.html';link.textContent='前往设置';
    link.addEventListener('click',e=>{if(global.parent!==global){e.preventDefault();global.parent.postMessage({type:'cr:open-settings'},location.protocol==='file:'?'*':location.origin);}else{const settings=document.getElementById('workspaceSettingsNav');if(settings){e.preventDefault();settings.click();}}});
    info.append(text,link);
    container.insertBefore(info,container.querySelector('.review-custom-disclosure'));
    if(container.hasAttribute('data-review-inline-help'))container.querySelector('[data-review-description]').hidden=true;
    global.CitationI18n?.translateDOM(container);
    render();
  }
  function showSystem(system) {
    if(formatOnly)return;
    for(const el of document.querySelectorAll('[data-review-system]')){
      if((el.dataset.reviewScope||defaultScope)!==scopeName)continue;
      el.hidden=false;const label=document.createElement('span'),value=document.createElement('span');
      label.className='review-system-label';label.textContent='识别的主要引用体系：';value.textContent=system.name;
      el.replaceChildren(label,value);el.title='识别的主要引用体系：'+system.name;global.CitationI18n?.translateDOM(el);
    }
  }
  if(typeof global.addEventListener==='function'){
    global.addEventListener('cr:rule-ready',render);
    global.addEventListener('cr:locale-change',render);
    global.addEventListener('storage',e=>{if(e.key===KEY)change(load(),false);});
    global.addEventListener('message',e=>{
      if((e.data?.scope||'full')!==(formatOnly?'format':'full'))return;
      if(e.data?.type!=='cr:review-options' || (location.protocol!=='file:'&&e.origin!==location.origin))return;
      if(e.source!==global.parent && ![...document.querySelectorAll('iframe')].some(f=>f.contentWindow===e.source))return;
      if(JSON.stringify(e.data.options)===JSON.stringify(state))return;
      change(e.data.options,false);
    });
  }
  if(typeof document!=='undefined'){
    function init(){document.querySelectorAll('[data-review-options]').forEach(mount);}
    if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',init);else init();
  }
  return Object.freeze({snapshot,enabled,formatCheck,mount,showSystem,modes,checks:availableChecks,change,selectGroup,anyEnabled,basicEnabled,formatEnabled,useLegacyFormat,createScoped:createReview,get revision(){return revision;}});
});
