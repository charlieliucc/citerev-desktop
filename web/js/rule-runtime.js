/* One rule dispatch contract for review and comprehensive reports. */
(function (global) {
  'use strict';
  const contract = global.CitationRuleProfile;
  let profile = contract.clone(contract.builtIn), profiles=[contract.clone(contract.builtIn)], checkingConfig=null, revision = 0;
  const pending=new Set();
  function cancelPrepared(){for(const cancel of [...pending])cancel();}
  const escape = text => String(text).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const keywords = values => new RegExp('^\\s*(?:\\d+[.)]\\s*)?(?:' + values.map(escape).join('|') + ')\\s*[.：:\\-]?\\s*$', 'i');
  function setBundle(bundle) {
    cancelPrepared();
    profiles=(bundle?.profiles||[contract.builtIn]).filter(item=>contract.validate(item,{allowBuiltIn:true}).ok).map(item=>({...contract.clone(item),config:{...contract.clone(contract.defaults),...item.config}}));
    const selected = profiles.find(item => item.id === bundle?.activeID);
    if (selected && contract.validate(selected, { allowBuiltIn: true }).ok) profile = { ...contract.clone(selected), config: { ...contract.clone(contract.defaults), ...selected.config } };
    else profile = contract.clone(contract.builtIn);
    revision++;
  }
  // Classify written titles locally. Uncertain / bilingual entries retain the main rule.
  function referenceLanguage(block) {
    const parsed=global.CitationConsistency?.parseReference?.(block);
    let title=String(parsed?.fields?.title?.text||parsed?.title||'');
    // Non-APA entries can retain trailing links in the parsed title. Reuse
    // the PDF-aware link ranges so a wrapped URL's Latin tail is not mistaken
    // for an English translation. This view never changes the source entry.
    for(const [start,end] of [...(global.CitationTokens?.linkRanges(title)||[])].reverse())title=title.slice(0,start)+title.slice(end);
    title=title.replace(/https?:\/\/\S+|\b10\.\d{4,9}\/\S+/gi,'');
    if(!title)return 'uncertain';
    if(/[\p{Script=Hiragana}\p{Script=Katakana}]/u.test(title))return /[A-Za-z]{4,}/.test(title)?'uncertain':'ja';
    if(/\p{Script=Hangul}/u.test(title))return /[A-Za-z]{4,}/.test(title)?'uncertain':'ko';
    const han=(title.match(/\p{Script=Han}/gu)||[]).length;
    const latin=(title.match(/\p{Script=Latin}/gu)||[]).length;
    if(han>=2){
      const withoutAcronyms=title.replace(/\b[A-Z][A-Z0-9-]*\b/g,'');
      return /[A-Za-z]{3,}/.test(withoutAcronyms)||latin>han?'uncertain':'zh';
    }
    // A short title or a close score cannot establish the language of a reference.
    if((title.match(/\p{L}/gu)||[]).length<12)return 'uncertain';
    const candidates=global.CitationLanguageDetector?.detectAll(title)||[];
    const first=candidates[0],second=candidates[1];
    return first&&first.accuracy>=0.04&&(!second||first.accuracy>=second.accuracy*1.3)&&['en','fr','de','es','ru'].includes(first.lang)?first.lang:'uncertain';
  }
  function current(override=null, referenceOnly=false) {
    const snapshot = contract.clone(override||profile), config = snapshot.config, version = revision;
    const choice = global.CitationReview.snapshot();
    const enabled = id => global.CitationReview.enabled(id, choice);
    const effectiveProfile = snapshot;
    const policy=!referenceOnly&&choice.mode==='custom'?choice.languagePolicy?.mode||'follow':'follow';
    const skipConsistency=['skip-consistency','skip-all'].includes(policy);
    const skipFormat=['skip','skip-all'].includes(policy);
    const targetLanguage=choice.languagePolicy?.language||'zh';
    const selected=policy==='separate'?(profiles.find(p=>p.id===choice.languagePolicy?.profileID)||choice.languagePolicy?.profile):null;
    const alternate=selected&&selected.id===choice.languagePolicy?.profileID&&contract.validate(selected,{allowBuiltIn:true}).ok?{...contract.clone(selected),config:{...contract.clone(contract.defaults),...selected.config}}:null;
    if(alternate)choice.languagePolicy={...choice.languagePolicy,profile:contract.clone(alternate)};
    const secondary=alternate?current(alternate,true):null;
    let preparedBlocks=[],languages=[],documentChecks={references:new Map(),comments:[]},documentContext={};
    const formatsEnabled=()=>['authors','year','title','italics','pages','doi','punctuation'].some(enabled);
    const route=(block,index)=>{
      if(policy==='follow')return 'main';
      const language=languages[index]||referenceLanguage(block);
      return language!==targetLanguage||policy==='skip-consistency'?'main':skipFormat?'skip':'separate';
    };
    const independent = snapshot.ruleType === 'independent';
    let evaluated = null;
    // A fixed locale keeps Latin surname ordering independent of the UI/system language,
    // including letters such as Ø and Ł that Unicode decomposition does not fold.
    const authorOrder = new Intl.Collator('en', { sensitivity: 'base' });
    function orderKey(ref) {
      const stripArticle = name => { let result = String(name || '').toLowerCase(); for (const article of config.ignoreLeadingArticles) result = result.replace(new RegExp('^' + escape(article) + '\\s+', 'i'), ''); return result; };
      if (config.referenceOrder === 'appearance') return String(ref._idx || 0).padStart(10, '0');
      if (config.referenceOrder === 'year-author') return String(ref.year || '') + '|' + stripArticle(ref.surnames?.[0]);
      // Basic JSON ordering; APA author-year uses a structured comparator below.
      if(snapshot.id === 'apa7') return refOrderKey(ref);
      const normalized = { ...ref, surnames: (ref.surnames || []).map(stripArticle), authors: (ref.authors || []).map(author => ({ ...author, surname: stripArticle(author.surname) })) };
      return refOrderKey(normalized);
    }
    async function prepare(blocks, citations, context={}) {
      preparedBlocks=blocks;languages=policy==='follow'?[]:blocks.map(referenceLanguage);
      documentContext=context;
      if(policy==='separate'&&!secondary)throw new Error('请选择适用的格式规则。');
      if(secondary)await secondary.prepare(blocks,citations,{...context,referenceIndices:blocks.map((_,index)=>index).filter(index=>route(blocks[index],index)==='separate')});
      if (!independent) {
        if(typeof apaDocumentChecks==='function')documentChecks=apaDocumentChecks(blocks,citations,{...context,referenceIndices:context.referenceIndices||blocks.map((_,index)=>index).filter(index=>route(blocks[index],index)==='main')});
        return;
      }
      cancelPrepared();
      const texts = { reference: blocks.map(b => String(b.text || '')), inTextStructural: citations.map(c => String(c.raw || '')), inTextStyle: citations.map(c => String(c.raw || '')) };
      if (JSON.stringify(texts).length > 4000000 || blocks.length + citations.length > 20000) throw new Error('文档过大，请分段执行自定义规则检查。');
      evaluated = await new Promise((resolve, reject) => {
        const worker = new Worker(new URL('js/rule-worker.js', document.baseURI));
        let settled=false;
        const cancel=()=>finish(Object.assign(new Error('规则分析已取消。'),{name:'AbortError'}));
        const finish = (error, result) => { if(settled)return;settled=true;pending.delete(cancel);clearTimeout(timer); worker.terminate(); error ? reject(error instanceof Error?error:new Error(error)) : resolve(result); };
        const timer = setTimeout(() => finish('自定义规则执行超时，请简化正则表达式后重试。'), 2000);
        pending.add(cancel);
        worker.onmessage = e => finish(e.data.error, e.data.result);
        worker.onerror = () => finish('自定义规则 Worker 加载或执行失败。');
        worker.postMessage({ rules: snapshot.rules, ...texts });
      });
    }
    function citationSkipped(citation,kind,parsed=[]) {
      if(!(kind==='format'?skipFormat:skipConsistency))return false;
      const ids=[...new Set([...(citation.refIDs||[]),...(citation.candidateIDs||[])])];
      if(ids.length)return ids.every(id=>{
        const ref=parsed.find(r=>r.id===id),index=ref?._idx??Number(id.match(/^ref-(\d+)$/)?.[1]);
        const block=preparedBlocks[index]||ref;
        return Boolean(block)&&(languages[index]||referenceLanguage(block))===targetLanguage;
      });
      const authors=(citation.authors||[]).map(a=>a.surname).join(' ');
      const language=/[\p{Script=Hiragana}\p{Script=Katakana}]/u.test(authors)?'ja':/\p{Script=Hangul}/u.test(authors)?'ko':/\p{Script=Han}/u.test(authors)?'zh':/\p{Script=Cyrillic}/u.test(authors)?'ru':'uncertain';
      return language===targetLanguage;
    }
    function issueSkipped(item,kind,citations,parsed) {
      if(!(kind==='format'?skipFormat:skipConsistency))return false;
      if(item.referenceIndex!=null)return (languages[item.referenceIndex]||referenceLanguage(preparedBlocks[item.referenceIndex]||parsed[item.referenceIndex]))===targetLanguage;
      const members=citations.filter(c=>c.start<item.end&&c.end>item.start);
      return members.length>0&&members.every(c=>citationSkipped(c,kind,parsed));
    }
    function apaLint(block, italics) {
      const previous=checkingConfig;let result;
      checkingConfig=config;
      try{result=lintReference(block, italics);}finally{checkingConfig=previous;}
      if (!config.useAmpersandForLastTwo) {
        const authorPart = typeof apaReferenceFacts==='function'?apaReferenceFacts(block).head:String(block.text).split(/\((?:19|20)\d{2}/)[0];
        if (/&/.test(authorPart)) result.issues.push({severity:'warn',meta:'作者',message:'当前规则要求末两位作者之间使用 and。'});
      }
      if (config.doiUrlPrefix !== 'https://doi.org/') {
        result.issues = result.issues.filter(item => !(item.meta==='DOI'&&item.apaSections?.includes('9.35'))&&!/doi:|dx\.doi\.org|http:\/\/doi\.org|裸 DOI|不是 doi\.org URL/.test(item.message));
        const match = String(block.text).match(/10\.\d{4,9}\/[^\s]+/);
        if (match && !String(block.text).includes(config.doiUrlPrefix + match[0])) result.issues.push({severity:'warn',meta:'DOI',message:'当前规则要求 DOI 使用 ' + config.doiUrlPrefix + ' 前缀。'});
      }
      if (config.pageNotation !== 'pp.') {
        result.issues = result.issues.filter(item => !/书籍章节(?:的)?页码.*(?:应使用|前使用)/.test(item.message));
        if (result.type.includes('书籍章节') && /\d+\s*[–-]\s*\d+/.test(block.text) && !String(block.text).includes(config.pageNotation)) result.issues.push({severity:'warn',meta:'页码',message:'当前规则要求章节页码使用 ' + config.pageNotation + ' 前缀。'});
      }
      return result;
    }
    function apaStyle(citations, parsed) {
      const result = detectInTextStyleWarnings(citations, parsed);
      if (!config.narrativeUsesAnd) citations.forEach(citation => {
        if (isNarrativeCitation(citation) && /\band\b/.test(citation.raw)) result.push({color:'style',tag:'作者连接符',quote:citation.raw,start:citation.start,end:citation.end,desc:'当前规则要求叙事引用的末两位作者之间使用 &。'});
      });
      return result;
    }
    function comments(citations, group) {
      if (!evaluated) throw new Error('规则尚未准备完成。');
      return citations.flatMap((citation, index) => (evaluated[group][index] || []).map((rule, n) => ({
        id: `json-${group}-${index}-${n}`, literal:true, color: rule.color || (group === 'inTextStructural' ? 'mismatch' : 'style'), tag: rule.label || rule.id,
        quote: citation.raw, count: 1, start: citation.start, end: citation.end, desc: escapeHtml(rule.message || '不符合当前引用样式。')
      })));
    }
    return Object.freeze({ profile: effectiveProfile, config, choice, revision: version, prepare,
      isCurrent: () => revision === version && global.CitationReview.revision === choice.revision,
      compare: (a, b) => {
        if(!enabled('order'))return 0;
        // Each detected bibliography starts its own ordering sequence. A
        // chapter/example's last entry cannot precede the next list's first.
        const aSection=(preparedBlocks[a._idx]||a).referenceSectionID||null;
        const bSection=(preparedBlocks[b._idx]||b).referenceSectionID||null;
        if(aSection!==bSection)return 0;
        if(policy!=='follow'){
          const ar=route(preparedBlocks[a._idx]||a,a._idx),br=route(preparedBlocks[b._idx]||b,b._idx);
          if(ar==='skip'||br==='skip'||ar!==br)return 0;
          if(ar==='separate')return secondary?secondary.compare(a,b):0;
          // Ambiguous CJK entries do not establish a shared ordering group.
          if([a,b].some(ref=>(languages[ref._idx]||referenceLanguage(preparedBlocks[ref._idx]||ref))==='uncertain'))return 0;
        }
        if(!independent && config.referenceOrder==='author-year' && typeof compareApaReferences==='function')return compareApaReferences(a,b,snapshot.id==='apa7'?[]:config.ignoreLeadingArticles);
        return Math.sign(authorOrder.compare(orderKey(a),orderKey(b)));
      },
      referenceProfile: (block,index) => route(block,index)==='separate'&&alternate?alternate:snapshot,
      orderSections: (a,b) => {
        if(!enabled('order') || config.referenceOrder!=='author-year' || independent)return [];
        if(policy!=='follow'){
          const ar=route(preparedBlocks[a._idx]||a,a._idx),br=route(preparedBlocks[b._idx]||b,b._idx);
          if(ar==='skip'||br==='skip'||ar!==br)return [];
          if(ar==='separate')return secondary?.orderSections(a,b)||[];
        }
        return typeof apaReferenceOrderSections==='function'?apaReferenceOrderSections(a,b):[];
      },
      formatSummary: blocks => {
        const items=blocks||preparedBlocks;
        if(policy==='follow')return null;
        const counts={main:0,separate:0,skipped:0,uncertain:0,unchecked:0,consistencySkipped:0};
        const anyEnabled=formatsEnabled()||enabled('order');
        items.forEach((block,index)=>{
          const language=languages[index]||referenceLanguage(block);
          if(skipConsistency&&language===targetLanguage)counts.consistencySkipped++;
          if(anyEnabled&&language==='uncertain')counts.uncertain++;
          if(!anyEnabled){counts.unchecked++;return;}
          const target=route(block,index);counts[target==='skip'?'skipped':target]++;
        });
        return {total:items.length,...counts,mode:policy,mainRule:snapshot.name,alternateRule:alternate?.name||'',language:targetLanguage};
      },
      lintReference: (block, italics, index) => {
        if (!formatsEnabled()&&!enabled('order')) return { type:'参考文献', issues:[] };
        const target=route(block,index);
        if(target==='skip')return {type:'参考文献',issues:[],formatStatus:'skipped',language:targetLanguage};
        if(target==='separate'){
          if(!secondary)throw new Error('请选择适用的格式规则。');
          return {...secondary.lintReference(block,italics,index),ruleID:alternate.id,language:targetLanguage};
        }
        const result = !formatsEnabled()?{type:'参考文献',issues:[]}:independent ? { type:config.referenceTypeLabel, issues:(evaluated.reference[index] || []).map(rule => ({literal:true,severity:rule.severity || 'warn',message:rule.message || '不符合当前引用样式。',meta:rule.label || rule.id})) } : apaLint(block, italics);
        return { ...result, issues:[...result.issues,...(!independent?documentChecks.references.get(index)||[]:[])].filter(item => enabled(global.CitationReview.formatCheck(item))) };
      },
      consistencyIssues: (issues,citations=[],parsed=[]) => {
        let scoped=issues.filter(item=>item.rule!=='citation-order'&&!(skipConsistency&&item.check==='system')&&!issueSkipped(item,'consistency',citations,parsed));
        if(skipConsistency)scoped.push(...global.CitationConsistency.citationSystemIssues(citations.filter(c=>!citationSkipped(c,'consistency',parsed))));
        const orderingKind=enabled('inText')?'format':'consistency';
        const ordering=skipFormat||skipConsistency?global.CitationConsistency.citationOrderIssues(citations.filter(c=>!citationSkipped(c,orderingKind,parsed))):issues.filter(item=>item.rule==='citation-order');
        scoped.push(...ordering);
        return scoped.filter(item=>enabled(item.checkID||item.check)).map(item=>{
        if(item.rule!=='citation-order'||!enabled('inText')||independent||config.referenceOrder!=='author-year')return item;
        const {confidence,...warning}=item;
        if(item.orderScope==='chinese-or-mixed')return {...warning,check:'inText',tag:'引用排序待核对',confidence:'low',apaSections:['9.38'],desc:'中英或其他文字混排的顺序需要结合转写方式及机构要求核对；“英文在前、中文按拼音”是当前比较策略，不是 APA 的统一规定。'};
        return {...warning,check:'inText',tag:'引用排序',desc:item.orderScope==='chinese-or-mixed'
          ?'同一括号内的引用应按英文在前、中文在后的顺序排列；英文按第一作者姓氏字母序，中文按第一作者姓名首字的拼音排序。请参阅具体的引文风格后核对。'
          :'同一括号内的多篇文献应按第一作者姓氏的字母顺序排列（APA 7，§8.12）。请调整引用顺序。'};
        });
      },
      mismatches: () => [],
      structural: (citations, parsed) => !enabled('inText') ? [] : (independent ? comments(citations, 'inTextStructural') : detectInTextStructural(citations.filter(c => c.system === 'author-date'), parsed)).filter(item=>!issueSkipped(item,'format',citations,parsed)),
      style: (citations, parsed) => !enabled('inText') ? [] : (independent ? comments(citations, 'inTextStyle') : [...apaStyle(citations.filter(c => c.system === 'author-date').map(c=>({...c,tableOrFigure:(documentContext.bodyBlocks||[]).some(block=>['table','figure','caption'].includes(block.regionRole)&&block.text?.includes(c.raw))})),parsed),...documentChecks.comments]).filter(item=>!issueSkipped(item,'format',citations,parsed))
    });
  }
  const ready = global.CitationRuleStorage ? global.CitationRuleStorage.getBundle().then(bundle => {
    setBundle(bundle); global.dispatchEvent(new Event('cr:rule-ready'));
  }) : Promise.resolve();
  global.CitationRuleRuntime = Object.freeze({ ready, current, cancel:cancelPrepared, get activeID() { return profile.id; }, get activeProfile() { return contract.clone(profile); }, get availableProfiles(){return contract.clone(profiles);}, referenceLanguage, get config() { return checkingConfig||profile.config; },
    isHeading: text => keywords(profile.config.headingKeywords).test(text),
    isEndHeading: text => profile.id !== 'apa7' && profile.config.nonRefMarkers.some(marker => String(text).trim().toLowerCase() === marker.toLowerCase())
  });
  global.addEventListener('cr:rule-bundle', e => { setBundle(e.detail); global.dispatchEvent(new Event('cr:rule-ready')); });
  global.addEventListener('cr:review-change',cancelPrepared);
  global.addEventListener('pagehide',cancelPrepared);
})(window);
