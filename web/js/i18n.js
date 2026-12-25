/* Presentation-only localization. Canonical analysis and saved review keys never change. */
(function(root,factory){
  const catalog=typeof module==='object'&&module.exports?require('./i18n-en-US'):root.CitationEnglish;
  const api=factory(root,catalog||[]);
  if(typeof module==='object'&&module.exports)module.exports=api;else root.CitationI18n=api;
})(typeof window==='object'?window:globalThis,function(root,catalog){
  'use strict';
  const KEY='cr_locale',supported=['zh-CN','en-US'],normalize=value=>supported.includes(value)?value:null;
  const canonical=value=>String(value??'').replace(/\s+/g,' ').trim();
  const exact=new Map(catalog.map(row=>[row[0],row[1]]));
  const escape=value=>value.replace(/[.*+?^${}()|[\]\\]/g,'\\$&');
  const patterns=catalog.filter(row=>/\{\d+\}/.test(row[0])).map(([source,target,nested=[]])=>{
    const ids=[],parts=source.split(/(\{\d+\})/g),fixed=parts.filter(part=>!/^\{\d+\}$/.test(part)).join('');
    const expression=parts.map(part=>/^\{\d+\}$/.test(part)?(ids.push(Number(part.slice(1,-1))),'([\\s\\S]*?)'):escape(part)).join('');
    return {source,target,nested,ids,fixed,prefix:parts[0],regex:new RegExp('^'+expression+'$')};
  }).sort((a,b)=>b.fixed.length-a.fixed.length);
  function preferred(languages){return /^zh(?:[-_]|$)/i.test(languages?.[0]||'')?'zh-CN':'en-US';}
  function initial(){
    try{
      const saved=normalize(root.localStorage?.getItem(KEY));if(saved)return saved;
    }catch(_){}
    return preferred(root.navigator?.languages?.length?root.navigator.languages:[root.navigator?.language]);
  }
  let locale=initial();
  function text(value,language=locale,depth=0){
    const original=String(value??'');if(language!=='en-US'||depth>5)return original;
    const source=canonical(original);if(!source)return original;
    let translated=exact.get(source);
    if(translated===undefined&&source.length<16000){
      for(const pattern of patterns){
        if(pattern.prefix&&!source.startsWith(pattern.prefix))continue;
        const match=pattern.regex.exec(source);if(!match)continue;
        const args=new Map(pattern.ids.map((id,index)=>[id,match[index+1]]));
        // Only declared application-label parameters recurse; source-text parameters are opaque.
        for(const id of pattern.nested)if(args.has(id))args.set(id,text(args.get(id),language,depth+1));
        translated=pattern.target.replace(/\{(\d+)\} (references|items|occurrences|lines|pages|files|journals|times|authors|requests)\b/g,(all,id,noun)=>'{'+id+'} '+(Number(args.get(Number(id)))===1?noun.replace(/s$/,''):noun));
        translated=translated.replace(/\{(\d+)\}/g,(_all,id)=>args.get(Number(id))??'{'+id+'}');break;
      }
    }
    if(translated===undefined){
      const icon=/^([✓✔⚠ⓘ]\s*)(.+)$/.exec(source);
      if(icon){const body=text(icon[2],language,depth+1);if(body!==icon[2])translated=icon[1]+body;}
    }
    if(translated===undefined){
      // A composed explanation can consist of independently translated sentences.
      const parts=source.match(/[^。；]+[。；]?/g)||[];
      if(parts.length>1){const translatedParts=parts.map(part=>text(part,language,depth+1));if(translatedParts.some((part,index)=>part!==parts[index]))translated=translatedParts.join(' ');}
    }
    if(translated===undefined)return original;
    return (original.match(/^\s*/)?.[0]||'')+translated+(original.match(/\s*$/)?.[0]||'');
  }
  const date=(value,language=locale)=>{const parsed=new Date(value);return Number.isNaN(parsed.getTime())?String(value||''):new Intl.DateTimeFormat(language,{dateStyle:'medium',timeStyle:'short'}).format(parsed);};
  const number=(value,language=locale)=>new Intl.NumberFormat(language).format(value);
  const format=(template,values,language=locale)=>text(template,language).replace(/\{(\d+)\}/g,(token,id)=>values[id]??token);
  function modeName(choice,ruleID,ruleName,scope='full',language=locale){
    if(choice?.mode==='basic')return text('引用一致性检查',language);
    if(choice?.mode==='custom'){
      const basic=['missing','unused','mismatch','system'],formatChecks=['inText','authors','year','title','italics','pages','doi','punctuation','order'];
      const all=items=>items.every(id=>choice.checks?.[id]),any=items=>items.some(id=>choice.checks?.[id]);
      const name=all(basic)&&all(formatChecks)?'引用一致性检查 + 引用格式检查':all(basic)&&!any(formatChecks)?'引用一致性检查':all(formatChecks)&&!any(basic)?'引用格式检查':any([...basic,...formatChecks])?'自定义检查':'请选择至少一项检查';
      return text(name,language);
    }
    if(choice?.mode==='apa'){
      const name=ruleID&&ruleID!=='apa7'?ruleName:text(ruleName||'APA 7th（内置）',language);
      return scope==='format'?name:text('引用一致性检查 + 引用格式检查',language);
    }
    return choice?.name||ruleName||'';
  }
  const sourceSelector='[translate="no"],[data-i18n-skip],script,style,textarea,[contenteditable]:not([contenteditable="false"]),#docBody,#docRefs,.docx-render-stage,.textLayer,.pdf-text-layer,.cm-quote,blockquote,.orig-quote,.citation-text,.review-entry-quote,.review-original-text,.review-user-note,.review-split-preview,.report-correction p,.pdf-outline-panel a,.pdf-outline-panel button,#workspaceFileName,#fileName,[data-i18n-source]';
  const attributes=['title','aria-label','placeholder','data-placeholder','alt'];
  const textRecords=new WeakMap(),attributeRecords=new WeakMap();
  function textNode(node,language){
    const current=node.nodeValue,record=textRecords.get(node);
    const source=record&&current===record.rendered?record.source:current;
    const rendered=text(source,language);
    textRecords.set(node,{source,rendered});if(current!==rendered)node.nodeValue=rendered;
  }
  function element(node,language){
    if(node.matches('[translate="no"],#fileName,#workspaceFileName'))return;
    const records=attributeRecords.get(node)||{};
    for(const name of attributes){
      if(!node.hasAttribute(name))continue;
      const current=node.getAttribute(name),record=records[name],source=record&&current===record.rendered?record.source:current,rendered=text(source,language);
      records[name]={source,rendered};if(current!==rendered)node.setAttribute(name,rendered);
    }
    attributeRecords.set(node,records);
  }
  function translateDOM(target=root.document?.body,language=locale){
    if(!target)return;
    if(target.nodeType===3){if(!target.parentElement?.closest(sourceSelector))textNode(target,language);return;}
    if(target.nodeType===1){
      // Source containers keep their contents; application-owned accessibility labels still translate.
      if(target.closest(sourceSelector)){if(target.matches(sourceSelector)||target.matches('[data-citation-group]'))element(target,language);sourceLabels(target,language);return;}
      element(target,language);
    }
    const document=target.ownerDocument||root.document;
    const walker=document.createTreeWalker(target,5,{acceptNode(node){
      if(node.nodeType===1){element(node,language);if(node.matches(sourceSelector)){sourceLabels(node,language);return 2;}return 3;}
      return 1;
    }});
    let node;while((node=walker.nextNode()))if(node.nodeType===3)textNode(node,language);
  }
  // These controls wrap source text. Translate their UI attributes, never the text.
  function sourceLabels(node,language){for(const control of node.querySelectorAll('[data-citation-group]'))element(control,language);}
  function html(markup,language=locale){
    if(!root.document||language==='zh-CN')return markup;
    const template=root.document.createElement('template');template.innerHTML=markup;translateDOM(template.content,language);return template.innerHTML;
  }
  function broadcast(request=false){
    if(!root.document)return;
    const message={type:'cr:locale',locale,request},origin=root.location.protocol==='file:'?'*':root.location.origin;
    if(root.parent!==root)root.parent.postMessage(message,origin);
    root.document.querySelectorAll('iframe').forEach(frame=>frame.contentWindow?.postMessage(message,origin));
  }
  function flush(){translateDOM();const title=root.document?.querySelector('title');if(title)translateDOM(title);}
  function setLocale(value,{persist=true,sync=true}={}){
    const next=normalize(value);if(!next)return false;
    if(persist)try{root.localStorage?.setItem(KEY,next);}catch(_){}
    const changed=locale!==next;locale=next;if(root.document)root.document.documentElement.lang=locale;
    flush();root.document?.querySelectorAll('[data-language-select]').forEach(select=>{select.value=locale;});
    if(changed)root.dispatchEvent?.(new root.CustomEvent('cr:locale-change',{detail:{locale}}));
    if(sync){broadcast();if(root.parent===root)root.electronAPI?.setLocale?.(locale).catch(()=>{});}
    return true;
  }
  let ready=Promise.resolve();
  if(root.document){
    root.document.documentElement.lang=locale;
    const pending=new Set();let scheduled=false;
    const observer=new root.MutationObserver(records=>{
      for(const record of records){
        if(record.type==='childList'){for(const node of record.addedNodes)pending.add(node);}
        else pending.add(record.target);
      }
      if(!scheduled){scheduled=true;queueMicrotask(()=>{scheduled=false;const nodes=[...pending];pending.clear();for(const node of nodes)if(node.isConnected)translateDOM(node);});}
    });
    observer.observe(root.document.documentElement,{subtree:true,childList:true,characterData:true,attributes:true,attributeFilter:attributes});
    const init=()=>{flush();root.document.querySelectorAll('[data-language-select]').forEach(select=>{select.value=locale;select.addEventListener('change',()=>setLocale(select.value));});broadcast(true);};
    if(root.document.readyState==='loading')root.document.addEventListener('DOMContentLoaded',init,{once:true});else init();
    root.addEventListener('storage',event=>{if(event.key!==KEY)return;let current;try{current=root.localStorage?.getItem(KEY);}catch(_){}if(normalize(current)){setLocale(current,{persist:false,sync:false});if(root.parent===root)root.electronAPI?.setLocale?.(current).catch(()=>{});}});
    root.addEventListener('message',event=>{
      if(event.data?.type!=='cr:locale'||!normalize(event.data.locale))return;
      if(root.location.protocol!=='file:'&&event.origin!==root.location.origin)return;
      if(event.source!==root.parent&&![...root.document.querySelectorAll('iframe')].some(frame=>frame.contentWindow===event.source))return;
      if(root.parent!==root&&event.source===root.parent){if(event.data.locale!==locale)setLocale(event.data.locale,{persist:false,sync:false});return;}
      if(event.data.request){event.source.postMessage({type:'cr:locale',locale},root.location.protocol==='file:'?'*':root.location.origin);return;}
      let next=event.data.locale;
      if(root.location.protocol!=='file:')try{next=normalize(root.localStorage?.getItem(KEY))||next;}catch(_){}
      if(next!==locale)setLocale(next);
    });
    if(root.parent===root&&root.electronAPI?.getLocale){
      ready=root.electronAPI.getLocale().then(value=>{if(normalize(value)){setLocale(value,{persist:false,sync:false});broadcast();}}).catch(()=>{});
      root.electronAPI.onLocaleChanged?.(value=>setLocale(value,{sync:false}));
    }
    root.addEventListener('beforeprint',flush);
  }
  return Object.freeze({text,format,modeName,date,number,html,translateDOM,flush,setLocale,normalize,preferred,ready,get locale(){return locale;},catalog});
});
