/* Shared lexical definitions. Offsets always refer to untouched UTF-16 source. */
(function(root,factory){if(typeof module==='object'&&module.exports)module.exports=factory();else root.CitationTokens=factory();})(typeof window==='object'?window:globalThis,function(){
  'use strict';
  // Scholar's character classes accept full-width Latin letters/digits and Pf
  // normalizes numeric tokens with NFKC. Use one shared comparison alphabet
  // throughout our grammar. This deliberately folds only one-to-one width
  // variants: blanket NFKC can expand ligatures/numerals and corrupt offsets.
  // Every UTF-16 index still addresses the untouched PDF/Word/source string.
  const comparisonText=raw=>String(raw??'').replace(/[\uFF01-\uFF5E\u3000]/g,char=>char==='\u3000'?' ':String.fromCharCode(char.charCodeAt(0)-0xFEE0));
  function linkRanges(raw){
    const source=comparisonText(raw);
    // A printed comma/semicolon ends a URL field. In particular, a year after
    // "URL, 2016." is publication metadata, not part of the URL path. Spaces
    // around PDF slash runs stay inside the masked field.
    return Array.from(source.matchAll(/(?:https?\s*:\s*\/\s*\/|\bdoi\s*:|\b10\s*\.\s*\d{4,9}\s*\/)[^,，;；\n]+/gi),m=>[m.index,m.index+m[0].length]);
  }
  const YEAR='(?:1[5-9]\\d{2}|20\\d{2}|21\\d{2})[a-z]?';
  const DATE=YEAR+'|n\\.\\s*d\\.(?:-[a-z])?|无日期|出版中|in\\s+press(?:-[a-z])?';
  const DATE_WITH_PAIR='(?:'+DATE+')(?:\\s*/\\s*'+YEAR+'|\\s*[\\[［]\\s*'+YEAR+'\\s*[\\]］]|\\s*[-–—]\\s*'+YEAR+')?';
  // Curated phrases, independently implemented from the 0.4.1 mechanisms.
  // Longest phrases win before their shorter conjunctions (und andere / und).
  const phrases={
    etal:['et al.','et al','et. al.','et. al','etal.','etal','et coll.','et coll','et alia','et alii','& al.','e outros','y otras','e otros','u. a','ja muut','ym.','m fl.','m fl','dkk','ve ark','ve arkadaşları','ve diğerleri','vd.','i altres','a další','i in.','i drugi','ja teised','ir kt.','in drugi','és mások','и др.','та ін.','і інш.','und andere','u. a.','and colleagues','and others','et autres','y otros','e altri','ed altri','en anderen','med flera','m. fl.','dan kawan kawan','dkk.','ve ark.','等人','等'],
    conjunction:['and','und','et','y','e','en','och','og','ja','dan','ve','și','και','и','&','和','与'],
    particle:['van het','von dem','von den','von de','delle','dei','degli','dal','dalla','dalle','saint','st.','van der','van den','van de','von der','de la','de los','de las','vanden','vander','vonder','van','von','de','der','den','dem','ter','ten','la','du','des','del','da','dos','di','della','le'],
    locator:['pp.','p.','pp','p','pg.','pg','pgs.','pgs','pps.','pages','page','Seiten','Seite','pagine','pagina','paginas','páginas','sidor','sivut','halaman','sayfa','strana','strony','стр.','页']
  };
  const escape=s=>s.replace(/[.*+?^${}()|[\]\\]/g,'\\$&');
  const pattern=kind=>phrases[kind].slice().sort((a,b)=>b.length-a.length).map(s=>escape(s).replace(/\s+/g,'\\s+')).join('|');
  const ETAL='(?:'+pattern('etal')+')',JOIN='(?:'+pattern('conjunction')+')',PARTICLE='(?:'+pattern('particle')+')';
  function lex(raw,kinds=['etal','conjunction','particle','locator']){
    const original=String(raw),source=comparisonText(original);
    const entries=kinds.flatMap(kind=>phrases[kind].map(phrase=>({kind,phrase}))).sort((a,b)=>b.phrase.length-a.phrase.length);
    const re=new RegExp('(?<![\\p{L}\\p{M}])(?:'+entries.map(e=>escape(e.phrase).replace(/\s+/g,'\\s+')).join('|')+')(?![\\p{L}\\p{M}])','giu');
    return Array.from(source.matchAll(re),m=>({kind:entries.find(e=>e.phrase.toLowerCase()===m[0].replace(/\s+/g,' ').toLowerCase()).kind,raw:original.slice(m.index,m.index+m[0].length),normalized:m[0].replace(/\s+/g,' ').toLowerCase(),range:[m.index,m.index+m[0].length]})).filter(t=>t.kind!=='conjunction'||source[t.range[1]]!=='.'&&!/^[A-Z]$/.test(comparisonText(t.raw)));
  }
  // Only call on a bounded author field. This is a matching view, never source.
  function authorView(raw){
    const parts=lex(raw,['etal','conjunction']).filter(t=>/\p{L}/u.test(raw.slice(0,t.range[0]))&&(t.kind==='etal'||/\p{L}/u.test(raw.slice(t.range[1]))));let view=String(raw);
    for(const part of parts.reverse())view=view.slice(0,part.range[0])+(part.kind==='etal'?'et al.':'and')+view.slice(part.range[1]);
    return view;
  }
  const PAGE='(?:[A-Za-z]?\\d+[A-Za-z]?|[ivxlcdm]+)(?:\\s*[-–—]\\s*(?:[A-Za-z]?\\d+[A-Za-z]?|[ivxlcdm]+))?(?![\\p{L}\\p{N}])';
  const LOCATOR='(?:[,，]\\s*(?:'+pattern('locator')+')(?![\\p{L}\\p{M}])\\s*|[:：]\\s*)'+PAGE+'(?:\\s*[,，]\\s*'+PAGE+')*|[,，]\\s*第?\\s*\\d+(?:\\s*[-–—]\\s*\\d+)?\\s*页';
  function locators(raw){
    return Array.from(comparisonText(raw).matchAll(new RegExp(LOCATOR,'giu')),m=>({kind:'locator',raw:String(raw).slice(m.index,m.index+m[0].length),range:[m.index,m.index+m[0].length]}));
  }
  function parseLocator(raw){
    const original=String(raw);raw=comparisonText(raw);
    if(new RegExp('^\\s*[,，]\\s*'+YEAR+'(?=\\s*[,，;；)）\\]］]|\\s*$)','i').test(raw))return null;
    const m=new RegExp('^\\s*(?:'+LOCATOR+'|[,，]\\s*'+PAGE+')','iu').exec(raw);
    return m?{kind:'locator',raw:original.slice(0,m[0].length),range:[0,m[0].length]}:null;
  }
  // Figure/table identities are independent of hyperlinks. This small grammar
  // is ours; installed-reader probes inform boundary cases, not a copied lexicon.
  function figureTableReferences(raw){
    const original=String(raw),text=comparisonText(original).replace(/[\r\n]/g,' '),out=[];
    const urls=Array.from(text.matchAll(/(?:https?:\/\/|www\.)\S+/giu),m=>[m.index,m.index+m[0].length]);
    const label=/(?<![\p{Script=Latin}\p{M}])(?:(?:supplementary|supplemental|supporting|appendix)[ \t]+)?(?:fig(?:ure)?s?\.?|tables?|tbls?\.?|tabs?\.?|charts?|graphs?|illustrations?)(?![\p{Script=Latin}\p{M}])|(?:補充|补充|附)?[图圖表]/giu;
    const numeral='[〇零一二三四五六七八九十百千两兩]+';
    const number='(?:(?:[A-Z]{1,2}[.．]?)?\\d+(?:[.．]\\d+)*(?:[a-z])?|[IVXLCDM]+|[A-Z]|'+numeral+')';
    const id=new RegExp('^('+number+')(?:[ \\t]*[（(]([a-z])[)）])?(?![\\p{Script=Latin}\\p{M}\\p{N}])','iu');
    const chineseNumber=value=>{
      if(!new RegExp('^'+numeral+'$','u').test(value))return value.toUpperCase();
      const digits='零一二三四五六七八九',units={十:10,百:100,千:1000};let sum=0,n=0;
      if(!/[十百千]/.test(value))return String(Number([...value.replace(/〇/g,'零').replace(/[两兩]/g,'二')].map(c=>digits.indexOf(c)).join('')));
      for(const char of value.replace(/〇/g,'零').replace(/[两兩]/g,'二')){if(units[char]){sum+=(n||1)*units[char];n=0;}else n=digits.indexOf(char);}
      return String(sum+n);
    };
    const member=(match,kind,namespace,start)=>{
      const value=match[1],panel=match[2]||(/\d[a-z]$/i.test(value)?value.at(-1):'');
      const base=panel&&!match[2]?value.slice(0,-1):value;
      return {kind,namespace:namespace||(/^S\d/i.test(base)?'supplement':'main'),identifier:chineseNumber(base)+(panel?panel.toLowerCase():''),baseIdentifier:chineseNumber(base),panel:panel.toLowerCase(),range:[start,start+match[0].length]};
    };
    for(const found of text.matchAll(label)){
      if(urls.some(([a,b])=>found.index>=a&&found.index<b))continue;
      if(out.some(t=>found.index<t.range[1]))continue;
      // Do not interpret 图表1 / 圖表1 as a table, or an English word tail as a label.
      if(found[0]==='表'&&/[图圖]/u.test(text[found.index-1]||''))continue;
      const labelEnd=found.index+found[0].length,kind=/表|^(?:(?:supplement\w*|supporting|appendix)\s+)?(?:table|tbl|tab)/iu.test(found[0])?'table':'figure';
      const namespace=/^(?:补充|補充|supplement\w*|supporting)/iu.test(found[0])?'supplement':/^(?:附|appendix)/iu.test(found[0])?'appendix':/^(?:chart|graph)/iu.test(found[0])?'chart':null;
      let cursor=labelEnd;
      const gap=/^[ \t]*(?:(?:nos?\.?|number)[ \t]*)?[:：]?[ \t]*/iu.exec(text.slice(cursor))[0];cursor+=gap.length;
      // Parenthesized identifiers, including Chinese numerals.
      const opening=/^[([（【]/u.test(text.slice(cursor))?text[cursor++]:null;
      const first=id.exec(text.slice(cursor));if(!first)continue;
      const members=[member(first,kind,namespace,cursor)];cursor+=first[0].length;
      if(opening&&/^[)\]）】]/u.test(text.slice(cursor)))cursor++;
      let unresolvedRange=false,hyphenIdentifier=null;
      while(true){
        const join=/^[ \t]*(?:\.(?=[ \t]*(?:and\b|&|及|和|与|與))[ \t]*)?(?:([-–—~～至到])|([,，、](?:[ \t]*(?:and|和|及|与|與))?|\band\b|\bto\b|\bthrough\b|&|及|和|与|與))[ \t]*/iu.exec(text.slice(cursor));
        if(!join)break;
        let nextStart=cursor+join[0].length;
        const wrapped=/^[([（【]/u.test(text.slice(nextStart));if(wrapped)nextStart++;
        const previous=members.at(-1);
        let next=id.exec(text.slice(nextStart));
        const panel=previous.panel&&/^([a-z])(?![\p{L}\p{N}])/iu.exec(text.slice(nextStart));
        if(panel)next=[panel[0],previous.baseIdentifier+panel[1].toLowerCase()];
        if(!next)break;
        const last=member(next,kind,namespace,nextStart);
        if(join[1]||/^(?:to|through)$/i.test(join[2])){
          const a=/^([A-Z]*\.?)(\d+(?:\.\d+)*)([a-z]?)$/.exec(previous.identifier),b=/^([A-Z]*\.?)(\d+(?:\.\d+)*)([a-z]?)$/.exec(last.identifier);
          if(join[1]==='-')hyphenIdentifier=previous.identifier+'-'+last.identifier;
          if(a&&b&&(!b[1]||a[1]===b[1])&&a[3]===b[3]&&!a[3]){
            const left=a[2].split('.'),right=b[2].split('.'),start=+left.at(-1),end=+right.at(-1);
            if(left.length===right.length&&left.slice(0,-1).join('.')===right.slice(0,-1).join('.')&&end>=start&&end-start<64){
              const prefix=a[1]+(left.length>1?left.slice(0,-1).join('.')+'.':'');members.pop();
              for(let n=start;n<=end;n++)members.push({...last,identifier:prefix+n,baseIdentifier:prefix+n,range:[previous.range[0],last.range[1]],implicit:n!==start&&n!==end});
            }else{unresolvedRange=true;members.push(last);}
          }else if(/^[A-Z]$/.test(previous.identifier)&&/^[A-Z]$/.test(last.identifier)&&last.identifier>=previous.identifier){
            members.pop();for(let n=previous.identifier.charCodeAt(0);n<=last.identifier.charCodeAt(0);n++)members.push({...last,identifier:String.fromCharCode(n),baseIdentifier:String.fromCharCode(n),range:[previous.range[0],last.range[1]]});
          }else if(a&&b&&a[1]===b[1]&&a[2]===b[2]&&a[3]&&b[3]&&b[3]>=a[3]){
            members.pop();for(let n=a[3].charCodeAt(0);n<=b[3].charCodeAt(0);n++)members.push({...last,identifier:last.baseIdentifier+String.fromCharCode(n),panel:String.fromCharCode(n),range:[previous.range[0],last.range[1]]});
          }else{unresolvedRange=true;members.push(last);}
        }else members.push(last);
        cursor=nextStart+next[0].length;
        if(wrapped&&/^[)\]）】]/u.test(text.slice(cursor)))cursor++;
      }
      if(opening&&/^[)\]）】]/u.test(text.slice(cursor)))cursor++;
      for(const m of members)m.label=original.slice(found.index,labelEnd)+' '+m.identifier;
      out.push({kind:'structural-reference',raw:original.slice(found.index,cursor),range:[found.index,cursor],labelRange:[found.index,labelEnd],members,unresolvedRange,hyphenIdentifier});
    }
    return out;
  }
  // Structural references are bounded label + identifier sequences. Like the
  // reader's separate cross-reference grammar, they are classified before
  // bibliographic numbers. A nearby mention of a figure alone proves nothing.
  function structuralReferences(raw){
    const label='(?:fig(?:ure)?s?\\.?|tables?|tbls?\\.?|charts?|eq(?:uation)?s?\\.?|eqns?\\.?|sections?|secs?\\.?|chapters?|chaps?\\.?|appendix|appendices|annex(?:es)?|formulae?|图|表|公式|方程式?|式|章节|章|节|附录)';
    const id='(?:[A-Z]?\\d+(?:\\.\\d+)*(?:[a-z])?|[IVXLCDM]+|[A-Z])';
    const join='(?:,[ \\t]*(?:and|&)[ \\t]+|[-–—~～,，、]|\\b(?:and|to|through)\\b|&|及|和|与)';
    const list=id+'(?:[ \\t]*'+join+'[ \\t]*'+id+')*';
    const value='(?:\\['+list+'\\]|【'+list+'】|\\('+list+'\\)|（'+list+'）|'+id+')';
    const re=new RegExp('(?<![\\p{Script=Latin}\\p{M}])'+label+'[ \\t]*(?:(?:nos?\\.?|number)[ \\t]*)?[:：]?[ \\t]*'+value+'(?:[ \\t]*'+join+'[ \\t]*(?:'+label+'[ \\t]*)?'+value+')*(?![\\p{L}\\p{N}])|第[ \\t]*'+id+'[ \\t]*[章节]','giu');
    const legacy=Array.from(comparisonText(raw).matchAll(re),m=>{
      const source=String(raw).slice(m.index,m.index+m[0].length);
      const kindOf=value=>/^(?:table|tbl|表)/iu.test(value)?'table':/^(?:fig|chart|图)/iu.test(value)?'figure':/^(?:append|annex|附录)/iu.test(value)?'appendix':/^(?:chap|章)/iu.test(value)?'chapter':/^(?:sec|节)/iu.test(value)?'section':'equation';
      const members=[];let activeKind=null,activeLabel='',previous=null,rangeJoin=false,unresolvedRange=false;
      const chinese=/^第\s*(.+?)\s*([章节])$/u.exec(comparisonText(source));
      if(chinese){const from=source.indexOf(chinese[1]);members.push({kind:chinese[2]==='章'?'chapter':'section',identifier:chinese[1],label:source,range:[m.index+from,m.index+from+chinese[1].length]});}
      else{
        const pieces=new RegExp('('+label+')(?![\\p{Script=Latin}\\p{M}])|(?:nos?\\.?|number)(?![\\p{L}])|([-–—~～]|\\b(?:to|through)\\b)|(?:\\band\\b|&|[,，、]|及|和|与)|('+id+')(?![\\p{Script=Latin}\\p{M}\\p{N}])','giu');
        const expand=(a,b)=>{
          const number=/^([A-Z]?)(\d+(?:\.\d+)*)([a-z]?)$/i,first=number.exec(a),last=number.exec(b);
          if(first&&last&&!first[3]&&!last[3]){
            const left=first[2].split('.'),right=last[2].split('.');
            if(first[1]&& !last[1])last[1]=first[1];
            if(first[1].toUpperCase()!==last[1].toUpperCase()||left.length!==right.length||left.slice(0,-1).join('.')!==right.slice(0,-1).join('.'))return null;
            const start=Number(left.at(-1)),end=Number(right.at(-1)),prefix=first[1]+(left.length>1?left.slice(0,-1).join('.')+'.':'');
            if(end<start||end-start>63)return null;
            return Array.from({length:end-start+1},(_,i)=>prefix+(start+i));
          }
          if(/^[A-Z]$/i.test(a)&&/^[A-Z]$/i.test(b)){
            const start=a.toUpperCase().charCodeAt(0),end=b.toUpperCase().charCodeAt(0);
            return end>=start&&end-start<26?Array.from({length:end-start+1},(_,i)=>String.fromCharCode(start+i)):null;
          }
          return null;
        };
        for(const piece of comparisonText(source).matchAll(pieces)){
          if(piece[1]){activeKind=kindOf(piece[1]);activeLabel=source.slice(piece.index,piece.index+piece[0].length);continue;}
          if(piece[2]){rangeJoin=true;continue;}
          if(!piece[3]){rangeJoin=false;continue;}
          if(!activeKind)continue;
          const member={kind:activeKind,identifier:piece[3],label:activeLabel+' '+source.slice(piece.index,piece.index+piece[0].length),range:[m.index+piece.index,m.index+piece.index+piece[0].length]};
          if(rangeJoin&&previous&&previous.kind===activeKind){
            const identifiers=expand(previous.identifier,member.identifier),groupRange=[previous.range[0],member.range[1]];
            if(identifiers){members.pop();for(const identifier of identifiers)members.push({...member,identifier,label:activeLabel+' '+identifier,range:groupRange.slice(),implicit:identifier!==previous.identifier&&identifier!==member.identifier});}
            else{unresolvedRange=true;members.push(member);}
          }else members.push(member);
          previous=member;rangeJoin=false;
        }
      }
      return {kind:'structural-reference',raw:source,range:[m.index,m.index+m[0].length],members,unresolvedRange};
    });
    const visuals=figureTableReferences(raw);
    return [...legacy,...visuals.filter(v=>!legacy.some(t=>v.range[0]<t.range[1]&&v.range[1]>t.range[0]))].sort((a,b)=>a.range[0]-b.range[0]);
  }
  // A comparison view with a reversible map. It is never written back into
  // source fields. Punctuation stays as tokens, including possessive quotes.
  function tokenize(raw){
    const source=String(raw),out=[];
    for(const m of source.matchAll(/[\p{L}\p{M}]+|\p{N}+|[^\s]/gu)){
      const kind=/^\p{N}/u.test(m[0])?'number':/^\p{L}/u.test(m[0])?'word':'punctuation';
      out.push({kind,raw:m[0],normalized:m[0].normalize('NFKD').replace(/\p{M}/gu,'').toLowerCase().replace(/[’ʼ＇]/g,"'"),range:[m.index,m.index+m[0].length]});
    }
    return out;
  }
  function matchPhrase(raw,phrases,{mode='whole'}={}){
    const source=tokenize(raw);let best=null;
    for(const phrase of phrases){
      const wanted=tokenize(phrase);if(!wanted.length)continue;
      for(let at=0;at<=(mode==='any'?source.length-wanted.length:0);at++){
        if(mode==='whole'&&wanted.length!==source.length)continue;
        if(!wanted.every((t,i)=>t.normalized===source[at+i]?.normalized))continue;
        const range=[source[at].range[0],source[at+wanted.length-1].range[1]];
        if(!best||at<best.tokenStart||at===best.tokenStart&&wanted.length>best.tokens)best={phrase,raw:String(raw).slice(...range),range,tokens:wanted.length,tokenStart:at};
      }
    }
    return best;
  }
  function heading(raw){
    // PDF geometry may attach numbering to Chinese or English title text. A
    // script/capital boundary can propose a prefix without inserting spaces in
    // the source. Use a case-sensitive capital check despite the prefix's /i.
    const source=String(raw),comparison=comparisonText(source);
    let lead=comparison.match(/^\s*(?:(?:chapter|section|part|appendix|annex)\s+(\d+(?:\.\d+)*|[IVXLCDM]+|[A-Z])(?=\s|[.:：)–—-]|$)\s*[.:：)–—-]?\s*|第([一二三四五六七八九十百\d]+)(?:章|节|部分|部)\s*|((?:\d+(?:\.\d+)*[.)、]?|[IVXLCDM]{2,}[.)、]?|[A-Z][.)、]))(?:\s+|(?=\p{Script=Han}))|([一二三四五六七八九十]+[、.)])\s*)/iu);
    if(!lead){const joined=/^\s*(\d+(?:\.\d+)*[.)、]?)(?=\p{Lu})/u.exec(comparison);if(joined)lead=[joined[0],undefined,undefined,joined[1]];}
    const start=lead?.[0].length||source.search(/\S|$/),end=source.trimEnd().length;
    const marker=lead?.[1]||lead?.[2]||lead?.[3]||lead?.[4]||'';
    return {raw:source,text:source.slice(start,end),range:[start,end],marker,numbering:marker?(/^\d/.test(marker)?'decimal':/^[IVXLCDM]+[.)]?$/i.test(marker)?'roman':/^[A-Z][.)]?$/i.test(marker)?'letter':'chinese'):null,depth:marker&&/^\d/.test(marker)?marker.replace(/[.)]$/,'').split('.').length:marker?1:null,tokens:tokenize(source.slice(start,end)).map(t=>({...t,range:t.range.map(n=>n+start)}))};
  }
  // PDF extraction can insert a space inside a word ("REFERENC ES") or between
  // letters ("R E F E R E N C E S"). Build bounded, reversible comparison
  // variants without rewriting the source. Offsets always point at the original
  // UTF-16 character, so a match can be mapped back to text and coordinates.
  function headingView(raw){
    const base=heading(raw),source=String(raw),text=base.text;
    const segments=[];
    for(const match of text.matchAll(/\S+/gu))segments.push({text:match[0],start:base.range[0]+match.index});
    const original={text:segments.map(segment=>segment.text).join(' '),offsets:[]};
    for(let i=0;i<segments.length;i++){
      if(i)original.offsets.push(segments[i].start-1);
      for(let k=0;k<segments[i].text.length;k++)original.offsets.push(segments[i].start+k);
    }
    const variants=[{...original,compacted:false}];
    const add=(mask)=>{
      let value='',offsets=[];
      for(let i=0;i<segments.length;i++){
        if(i&&!(mask>>(i-1)&1)){value+=' ';offsets.push(segments[i].start-1);}
        for(let k=0;k<segments[i].text.length;k++)offsets.push(segments[i].start+k);
        value+=segments[i].text;
      }
      if(value===original.text||variants.some(variant=>variant.text===value))return;
      variants.push({text:value,offsets,compacted:true});
    };
    // A real title is short. This cap keeps prose lines from generating a large
    // variant matrix and keeps the comparison explicitly bounded.
    if(segments.length>1&&segments.length<=6&&(text.length<=80||segments.length<=4)){
      const total=1<<(segments.length-1);
      for(let mask=0;mask<total;mask++)add(mask);
    }
    // A letter-spaced title can contain many one-character runs. Joining all of
    // them is the only useful comparison there and stays linear.
    if(segments.length>1&&segments.every(segment=>segment.text.length<=2))add((1<<(segments.length-1))-1);
    return {...base,source,text,variants};
  }
  // Common title families, supplemented by the local Scholar 0.4.1 Ki table.
  // Keep a maintained vocabulary, rather than importing OCR noise or publisher
  // sentences from that table. Matching a title only proposes a section: the
  // importer must also confirm following entries and source-region eligibility.
  const referenceHeadings=Object.freeze([
    'reference','references','reference list','reference lists','list of references','references cited','literature cited','literature references',
    'bibliography','bibliographies','the bibliography','bibliographic references','bibliographical references','annotated bibliography','annotated references',
    'works cited','works consulted','sources','source','sources consulted','sources referenced','selected references','supplemental references','other references',
    'notes and references','references and notes','references and footnotes','references and links','references and recommended reading','references and recommended readings','bibliography and references','suggested reading',
    '参考文献','参考资料','參考文獻','参考文獻','主要参考文献','主要文獻','主要文献','引用文献','文献','文獻',
    '参考文献一覧','参考資料一覧','文献一覧','引用文献一覧','参照文献','参考論文','和文文献','参考文献と WEB サイト','참고문헌',
    'références','référence','références bibliographiques','références bibliographique','référence bibliographique','bibliographie','références citées','travaux cités','œuvres citées',
    'liste de références','liste de références bibliographiques','liste bibliographique','sources bibliographiques','sources citées','sources consultées','sources et bibliographie','références et bibliographie','références et notes','références et citations',
    'bibliographie citée','bibliographie consultée','bibliographie générale','bibliographie sélective','bibliographie et références','bibliographie et sources',
    'referencias','referencia','referencias bibliográficas','referencia bibliográfica','referencias citadas','referencias consultadas','referencias y bibliografía','bibliografía','lista de referencias','lista de referencias bibliográficas','listado de referencias','literatura citada','literatura consultada','textos consultados',
    'referências bibliográficas','referências e bibliografia','referências e notas','bibliografia e referências','bibliografia consultada','bibliografia citada','fontes e referências','referenciais bibliográficos',
    'Literatur','Literaturverzeichnis','Literaturhinweise','Literaturliste','Literaturangaben','Literaturnachweise','Literaturquellen','zitierte Literatur','verwendete Literatur','weiterführende Literatur','weitere Literatur','Literatur und Quellen','Quellen und Literatur','Quellen und Literaturverzeichnis','Referenzen','Schrifttum',
    'riferimenti','riferimenti bibliografici','bibliografia','bibliografia di riferimento','bibliografia e riferimenti','referenties','referencer','referenser','referenslista','referanser','referanser litteraturliste',
    'kaynakça','kaynaklar','referanslar','bibliyografya','literatür listesi','referințe','referències','referències bibliogràfiques',
    'список литературы','литература','использованная литература','использованные источники','библиография','библиографические ссылки','список источников и литературы',
    'література','список літератури','перелік посилань','перелік літератури','використані джерела','бібліографія','бібліографічні посилання',
    'βιβλιογραφία','πηγές και βιβλιογραφία','daftar pustaka','referensi','kepustakaan','tài liệu tham khảo','bibliografia','literatura','seznam použité literatury','zoznam použitej literatúry','irodalom','irodalomjegyzék'
  ]);
  // Complete Ki title vocabulary from the installed Scholar PDF Reader 0.4.1.
  // Preserve aliases, including OCR forms; low-quality aliases require stronger
  // entry evidence downstream. Duplicate strings are stored once.
  const scholarReferenceHeadings=Object.freeze([
    "창고운힌",
    "창고운헌",
    "창고문힌",
    "창고문헌",
    "창 고 운 힌",
    "창 고 운 헌",
    "창 고 문 힌",
    "창 고 문 헌",
    "참고운힌",
    "참고운헌",
    "참고문힌",
    "참고문헌 references",
    "참고문헌",
    "참고문省",
    "참고 문헌",
    "참 고 운 힌",
    "참 고 문 힌",
    "참 고 문 헌",
    "참 고 문 省",
    "참 고  운헌",
    "잡고운힌",
    "잡고운헌",
    "잡고문힌",
    "잡고문헌",
    "잡 고 운 힌",
    "잡 고 운 헌",
    "잡 고 문 힌",
    "잡 고 문 헌",
    "삼고운힌",
    "삼고운헌",
    "삼고문힌",
    "삼고문헌",
    "삼 고 운 힌",
    "삼 고 운 헌",
    "삼 고 문 힌",
    "삼 고 문 헌",
    "삼 고  운헌",
    "문헌",
    "문 헌",
    "考者文拭",
    "発表文献",
    "注 引用文献",
    "注 引 用 文 献",
    "歩考文拭",
    "文獻",
    "文献一覧",
    "文献 references",
    "文献",
    "文 献",
    "引用文甫穴",
    "引用文献一覧",
    "引用文献",
    "引用 文献",
    "引用 参考文献",
    "引用 参考 文献",
    "引 用 文 献",
    "和文文献",
    "和 文 文 献",
    "呑考文拭",
    "參考文獻",
    "參 考 文 獻",
    "参者文献",
    "参考資料一覧",
    "参考資料",
    "参考論文",
    "参考文默",
    "参考文贰",
    "参考文虑尺",
    "参考文獻",
    "参考文献一覧",
    "参考文献と WEB サイト",
    "参考文献 参考文献 参考文献 参考文献",
    "参考文献 references",
    "参考文献",
    "参考文",
    "参考 文献 references",
    "参考 文献",
    "参考 文 献",
    "参考 引用文献",
    "参考",
    "参照文献",
    "参照 参考文献",
    "参文献",
    "参 考 文 献",
    "参 文献",
    "参 文 献",
    "主要文獻",
    "主要参考文献",
    "主要 文獻",
    "संदर्भसामग्रीसूची",
    "संदर्भसामग्री सूची",
    "संदर्भ",
    "Գրականություն",
    "ԳՐԱԿԱՆՈՒԹՅՈՒՆ",
    "Գ ր ա կ ա ն ո ւ թ յ ո ւ ն",
    "цитируемая литература",
    "цитированная литература",
    "фоидаланилган адабиетлар",
    "фоидаланиладиган адабиетлар",
    "упоминаемая литература",
    "ссылки",
    "список цитируемои литературы",
    "список цитированных источников",
    "список цитированнои литературы",
    "список рекомендуемои литературы",
    "список рекомендованнои литературы",
    "список публикации",
    "список процитированнои литературы",
    "список опублікованих наукових праць за темою дисертаціі",
    "список літератури",
    "список литературы",
    "список источников литературы",
    "список источников и литературы",
    "список источников",
    "список используемои литературы",
    "список использованных источников",
    "список использованнои литературы",
    "список дополнительнои литературы",
    "список джерел",
    "список використаних літературних джерел",
    "список використаних джерел та літератури",
    "список використаних джерел",
    "референце",
    "рекомендуемая литература",
    "рекомендованная литература",
    "посилання та примітки",
    "посилання",
    "перелік посилань",
    "перелік літератури",
    "перелік джерел посилань",
    "перелік джерел посилання",
    "перелік використаних джерел",
    "література",
    "литература и примечания",
    "литература и источники",
    "литература references",
    "литература",
    "лiтаратура i крынiцы",
    "лiтаратура",
    "крынiцы i лiтаратура",
    "источники литературы",
    "источники информации",
    "источники и литература",
    "используемая литература",
    "использованные источники литературы",
    "использованные источники и литература",
    "использованные источники",
    "использованная литература",
    "дополнительная литература",
    "до цього література",
    "джерела інформаціі",
    "джерела та література",
    "джерела",
    "використані джерела",
    "використана література",
    "бібліяграфія",
    "бібліографія",
    "бібліографічні посилання",
    "бібліографічнии список",
    "библиография",
    "библиографическии список",
    "библиографические ссылки",
    "аннотированныи список литературы",
    "адабиетлар",
    "Цитирана литература",
    "Список источников и литературы",
    "Сноски References",
    "Паидаланылған әдебиеттер",
    "Иқтибослар Сноски References",
    "Иқтибослар Сноски",
    "Иқтибослар References",
    "Използвана литература",
    "Библиография към автореферата",
    "Πηγες και βιβλιογραφια",
    "ΒΙΒΛΙΟΓΡΑΦΙΑ",
    "ΒΗΒΛΗΟΓΡΑΦΗΑ",
    "œuvres citees",
    "zitierte literatur",
    "zitiert literatur",
    "works cited",
    "weiterfuhrende literatur und dokumente",
    "weiterfuhrende literatur",
    "weitere literatur",
    "verzeichnis der zitierten literatur",
    "verzeichnis der abgekurzt zitierten literatur",
    "verwendete und weiterfuhrende literatur",
    "verwendete literatur",
    "travaux cites",
    "this article references",
    "the bibliography",
    "textos consultados",
    "supplemental references",
    "suggested reading",
    "spisok literatury",
    "sources primaires",
    "sources et bibliographie",
    "sources consultees",
    "sources citees",
    "sources bibliographiques",
    "some reference links may require a separate subscription",
    "seznam zdroju",
    "seznam pouzitych zdroju",
    "selected references",
    "schrifttum",
    "riferimenti references",
    "riferimenti bibliografici",
    "riferimenti",
    "refrences",
    "refferences",
    "referenzen",
    "referenz",
    "referenties",
    "referentes bibliograficos",
    "referenslista",
    "referenser",
    "referencje",
    "referencias y bibliografia",
    "referencias utilizada",
    "referencias references",
    "referencias gerais",
    "referencias e notas",
    "referencias e bibliografia",
    "referencias documentales",
    "referencias das fontes citadas",
    "referencias da dissertacao",
    "referencias consultadas",
    "referencias citadas",
    "referencias citada",
    "referencias bibliograficas utilizadas",
    "referencias bibliograficas gerais",
    "referencias bibliograficas de la bibliografia recomendada",
    "referencias bibliograficas",
    "referencias bibliografica",
    "referencias bibliografias",
    "referencias bibliografia",
    "referencias",
    "referencial bibliografico",
    "referenciais bibliograficos",
    "referenciais",
    "referencia das fontes citadas",
    "referencia bibliografica",
    "referencia",
    "references 참고문헌",
    "references 参考文献",
    "references 参考 文献",
    "references литература",
    "references top",
    "references references",
    "references literatura",
    "references kaynakca",
    "references go to",
    "references generales",
    "references et notes",
    "references et citations",
    "references et bibliographie",
    "references citees",
    "references cited",
    "references bibliographiques",
    "references bibliographique",
    "references bibliographies",
    "references bibliographie",
    "references bibliografia",
    "references and recommended readings top",
    "references and recommended readings",
    "references and recommended reading top",
    "references and recommended reading",
    "references and recomended readings top",
    "references and recomended readings",
    "references and recomended reading top",
    "references and recomended reading",
    "references and notes",
    "references and links",
    "references and footnotes",
    "references",
    "referencer",
    "reference text and citations",
    "reference s",
    "reference lists",
    "reference list",
    "reference bibliographiques",
    "reference bibliographique",
    "reference bibliografia",
    "reference",
    "referenc s",
    "referenc es",
    "referen es",
    "referen ces",
    "refere nces",
    "refere ces",
    "referansları",
    "referanser litteraturliste",
    "referanser",
    "referancias",
    "refer nces",
    "refer ences",
    "refe rences",
    "refe re nces",
    "refe ences",
    "ref rences",
    "ref erences",
    "re ferences",
    "re erences",
    "r ferences",
    "r eferences",
    "r efer ences",
    "r efe re nces",
    "r ef erences",
    "r e f e r e n c e s",
    "quellen und weiterfuhrende literatur",
    "quellen und literaturverzeichnis",
    "quellen und literatur",
    "quelle",
    "principais referencias bibliograficas",
    "piœmiennictwo",
    "pismiennictwo",
    "ouvrages de reference",
    "ouvrages consultes",
    "ouvrages cites",
    "ouvrages cite",
    "outras referencias",
    "other references",
    "obras citadas",
    "notes de bas de page",
    "notes and references",
    "notas e referencias bibliograficas",
    "notas e referencias",
    "notas e bibliografia",
    "makalede kullanılan kaynakların listesini sunar",
    "makalede kullanılan kaynakları listeler",
    "makale referansları",
    "makale referanslar",
    "litteraturliste",
    "litterature",
    "litteratur",
    "literatuurlijst",
    "literatuur haalde",
    "literatuur",
    "literaturverzeichnis",
    "literaturverweise",
    "literaturquellen",
    "literaturnotizen",
    "literaturnachweise",
    "literaturnachweis",
    "literaturliste",
    "literaturhinweise",
    "literaturhinweis",
    "literaturempfehlungen",
    "literaturempfehlung",
    "literature references",
    "literature clted",
    "literature cited bibliografia",
    "literature cited",
    "literature",
    "literaturauswertung",
    "literaturauswahl",
    "literaturangaben",
    "literaturangabe",
    "literatura references",
    "literatura i izvori",
    "literatura consultada",
    "literatura citada",
    "literatura cientifica citada",
    "literatura",
    "literatur zur vertiefung",
    "literatur zum weiterlesen",
    "literatur verzeichnis",
    "literatur und weiterfuhrende literatur",
    "literatur und quellenverzeichnis",
    "literatur und quellen",
    "literatur und medien",
    "literatur und links",
    "literatur und internetquellen",
    "literatur und anmerkungen",
    "literatur references",
    "literatur quellen",
    "literatur listesi",
    "literatur auswahl",
    "literatur",
    "liste les references bibliographiques citees dans l article",
    "liste des ouvrages cites",
    "liste de references bibliographiques",
    "liste de references",
    "liste bibliographique",
    "listado de referencias",
    "lista las referencias bibliograficas utilizadas en la investigacion",
    "lista las referencias bibliograficas utilizadas en el estudio",
    "lista las fuentes bibliograficas utilizadas en la investigacion",
    "lista de referencias bibliograficas",
    "lista de referencias",
    "lista de referencia",
    "lista as referencias bibliograficas utilizadas no trabalho",
    "lista as referencias bibliograficas utilizadas no estudo",
    "lista as referencias bibliograficas utilizadas no capitulo",
    "lista as referencias bibliograficas utilizadas no artigo",
    "lista as referencias bibliograficas utilizadas na pesquisa",
    "list of references",
    "lecturas y bibliografia",
    "la bibliographie",
    "kısaltmalar ve bibliyografya",
    "kirjandus references",
    "kirjandus",
    "kirjallisuus",
    "kaynaklar references",
    "kaynaklar listesi",
    "kaynaklar dizini",
    "kaynaklar calısmada kullanılan kaynakları listeler",
    "kaynaklar",
    "kaynakca tezde kullanılan kaynakların listesini sunar",
    "kaynakca tezde kullanılan kaynakları listeler",
    "kaynakca references",
    "kaynak listesi",
    "kaynak kisi listesi",
    "kallforteckning",
    "gorsel kaynakları",
    "gorsel kaynaklar",
    "gorsel kaynakcası",
    "further reading",
    "fuentes y bibliografia",
    "fuentes utilizadas",
    "fuentes referenciales",
    "fuentes primariaslista las fuentes bibliograficas utilizadas en la investigacion",
    "fuentes de documentacion",
    "fuentes de consulta",
    "fuentes consultadas",
    "fuentes citadas",
    "fuentes bibliograficas",
    "foydalanilgan adabiyotlar",
    "foydalaniladigan adabiyotlar",
    "fontes e referencias bibliograficas",
    "fontes e referencias",
    "erganzende und vertiefende literatur",
    "erganzende literatur",
    "endnotes",
    "empfohlene literatur",
    "deginilen belgeler",
    "dc relation reference",
    "daftar rujukan",
    "daftar pustaka",
    "daftar kepustakaan",
    "citations hide citations",
    "citations",
    "citas bibliograficas",
    "calısmada kullanılan kaynakların listesini sunar",
    "calısmada kullanılan kaynakları listeler",
    "bibliyografya ve kısaltmalar",
    "bibliography and references",
    "bibliography",
    "bibliographische referenzen",
    "bibliographies",
    "bibliographie succincte",
    "bibliographie sommaire",
    "bibliographie sitographie",
    "bibliographie selective",
    "bibliographie references",
    "bibliographie generale",
    "bibliographie et webographie",
    "bibliographie et sources",
    "bibliographie et sitographie",
    "bibliographie et references",
    "bibliographie consultee",
    "bibliographie citee",
    "bibliographie",
    "bibliographical references",
    "bibliographic references",
    "bibliographia references",
    "bibliographia",
    "bibliografie",
    "bibliografickych odkazov",
    "bibliografickych citaci",
    "bibliografias consultadas",
    "bibliografias",
    "bibliografia y referencias electronicas",
    "bibliografia y lecturas",
    "bibliografia y hemerografia",
    "bibliografia y fuentes",
    "bibliografia utilizada",
    "bibliografia sugerida",
    "bibliografia referenciada",
    "bibliografia references",
    "bibliografia reference",
    "bibliografia principal",
    "bibliografia literature cited",
    "bibliografia geral",
    "bibliografia fundamental",
    "bibliografia especifica",
    "bibliografia e webgrafia",
    "bibliografia e referencias",
    "bibliografia e outras fontes de informacao",
    "bibliografia e fontes",
    "bibliografia di riferimento",
    "bibliografia de referencia",
    "bibliografia de consulta bibliography",
    "bibliografia de apoio",
    "bibliografia consultada",
    "bibliografia citada",
    "bibliografia bibliography",
    "bibliografia articulos y documentos consultados",
    "bibliografia",
    "bibliografi",
    "bgekurzt zitierte literatur",
    "benutzte literatur",
    "ausgewahlte literatur",
    "arastırmada kullanılan kaynakların listesini sunar",
    "arastırmada kullanılan kaynakları listeler",
    "anmerkungen und literatur",
    "adabiyotlar",
    "a0000005222 literatur",
    "Zoznam pouzitej literatury",
    "Zoznam literatury pouzitej v praci",
    "Zoznam bibliografickych odkazov",
    "ZOZNAM CITOVANEJ LITERATURY",
    "VIRI",
    "VERWYSINGS",
    "Tai lieu tham khao",
    "Soupis bibliografickych citaci",
    "Seznam pouzite literatury",
    "Schriftenverzeichnis",
    "SECILMIS BIBLIYOGRAFYA",
    "Referinte",
    "Referencies Mes informacio",
    "Referencies",
    "References for Further Studies",
    "References Annexure I",
    "RUJUKAN",
    "REFERENSI",
    "REFERENSFORTECKNING",
    "REFERENCNI SEZNAM",
    "REFERENCIES BIBLIOGRAFIQUES",
    "REFERENCIAS EN ESTE ARTICULO",
    "REFERENCIAS EN ESTE ART CULO",
    "REFERANSLAR",
    "Pouzite prameny a literatura",
    "Pouzita literatura",
    "POPIS LITERATURE",
    "MGA SANGGUNIAN",
    "Litteraturforteckning",
    "Literaturas saraksts",
    "Literatura ir saltiniai",
    "LITERATuR LiSTESi",
    "LITERATUUROPGAWE",
    "LITERATUROS SARASAS",
    "LITERATURA IN VIRI",
    "LITERATURA",
    "LAHTEET",
    "LAHDELUETTELO",
    "Koriscena literatura",
    "Kasutatud kirjandus",
    "KAYNAKCA",
    "Jegyzetek es irodalmi hivatkozasok",
    "Izmantotas literaturas saraksts",
    "Izmantota literatura",
    "Irodalomjegyzek",
    "Irodalom References",
    "Irodalom",
    "Hivatkozasok",
    "Heimildir",
    "Heimildaskra",
    "Felhasznalt irodalom",
    "Erreferentziak",
    "Erreferentzia bibliografikoak",
    "Bibliografija",
    "Bibliografia consultada",
    "Bibiliograpiya",
    "BRONNELYS",
    "BIBLIYOGRAFYA references",
    "BIBLIYOGRAFYA Bibliography",
    "BIBLIYOGRAFYA",
    "Annotated references",
    "AVOTU UN LITERATURAS SARAKSTS"
  ]);
  const headingKey=text=>String(text).normalize('NFKD').replace(/\p{M}/gu,'').toLowerCase().replace(/\s+/g,' ').trim();
  const referenceHeadingKeys=new Set(referenceHeadings.map(headingKey));
  const scholarReferenceHeadingKeys=new Set(scholarReferenceHeadings.map(headingKey));
  const referenceHeadingPrefixes=[...referenceHeadingKeys].sort((a,b)=>b.length-a.length);
  function referenceHeading(raw){
    const source=String(raw||'');if(source.length>140)return null;
    const view=headingView(source);
    if(view.marker){const start=source.search(/\S|$/),text=source.trim();view.variants.push({text,offsets:Array.from({length:text.length},(_,i)=>start+i),compacted:false});}
    let alias=null;
    for(const variant of view.variants){
      const text=variant.text;if(text.length>100)continue;
      const key=headingKey(text.replace(/^[\s#*\d.)\-–—]+|[\s.:：·•\d\-–—]+$/gu,'').replace(/\s*[/／|｜:：–—]\s*/gu,' '));
      // Two complete known titles can be combined in bilingual headings.
      // A substring or an arbitrary remainder is never a heading match.
      const match=referenceHeadingKeys.has(key)||referenceHeadingPrefixes.some(prefix=>key.startsWith(prefix+' ')&&referenceHeadingKeys.has(key.slice(prefix.length+1)));
      if(!match&&!scholarReferenceHeadingKeys.has(key))continue;
      const offsets=variant.offsets;
      const result={view,variant,text,compacted:variant.compacted,range:offsets.length?[offsets[0],offsets.at(-1)+1]:view.range,evidence:match?'title':'scholar-alias'};
      if(match)return result;
      alias??=result;
    }
    return alias;
  }
  // Recall is deliberately independent of parsed reference fields. Its tokens
  // and dates propose candidates only; no score establishes an author identity
  // or a publication date. All ranges point into the untouched input.
  function recallNameTokens(raw){
    const out=[];
    for(const m of comparisonText(raw).matchAll(/\p{Script=Han}|[\p{L}\p{M}]+(?:(?:['’\p{Pd}]|\s*[\u0013\u0014ˇ´ˊˋ¸˛¨ˆ˚˜˘˙˝¯ˉ]\s*)[\p{L}\p{M}]+)*/gu)){
      const han=/^\p{Script=Han}$/u.test(m[0]);
      if(!han&&(m[0].length<2||/^(?:et|al|and|the|in|of|for|pp|pages?|pgs?|see|also)$/i.test(m[0])))continue;
      out.push({raw:String(raw).slice(m.index,m.index+m[0].length),key:m[0].replace(/\s*[\u0013\u0014ˇ´ˊˋ¸˛¨ˆ˚˜˘˙˝¯ˉ]\s*/gu,'').normalize('NFKD').replace(/\p{M}/gu,'').toLowerCase().replace(/[’']/g,''),range:[m.index,m.index+m[0].length],singleCharacter:han});
    }
    return out;
  }
  function recallYears(raw,{body=false}={}){
    const original=String(raw),source=comparisonText(original),excluded=linkRanges(source);
    if(body)excluded.push(...locators(source).map(l=>l.range));
    return Array.from(source.matchAll(new RegExp('(?<![\\p{L}\\p{N}])('+YEAR+')(?![\\p{L}\\p{N}])','giu')),m=>({raw:original.slice(m.index,m.index+m[0].length),year:m[0].toLowerCase(),range:[m.index,m.index+m[0].length]}))
      .filter(y=>!excluded.some(([s,e])=>y.range[0]>=s&&y.range[0]<e));
  }
  function authorYearIndex(raw){
    const source=String(raw),candidates=[],byToken=new Map();
    for(const date of recallYears(source,{body:true})){
      const lower=Math.max(0,date.range[0]-220),prefix=source.slice(lower,date.range[0]);
      // Reverse-scan a bounded author phrase, as Rj does, before building the
      // index. Ordinary prose preceding a narrative citation is not author
      // evidence. This pass does not consult any reference or strict parser.
      const lines=prefix.split('\n'),lineStart=lines.length>4?prefix.length-lines.slice(-4).join('\n').length:0;
      const separator=Math.max(prefix.lastIndexOf(';'),prefix.lastIndexOf('；'),prefix.lastIndexOf('。'),lineStart-1);
      const clauseStart=lower+separator+1,clause=source.slice(clauseStart,date.range[0]),view=comparisonText(clause);
      const parts=tokenize(view),phrases=lex(view,['etal','conjunction','particle']),namesWithGlyphs=recallNameTokens(view).filter(t=>/[\u0013\u0014ˇ´ˊˋ¸˛¨ˆ˚˜˘˙˝¯ˉ]/u.test(t.raw));
      let at=parts.length-1,start=clause.length,hasName=false;
      while(at>=0){
        const part=parts[at],phrase=phrases.find(p=>p.range[1]===part.range[1]);
        const encoded=namesWithGlyphs.find(name=>name.range[1]===part.range[1]&&/^[\p{Lu}\p{Lo}]/u.test(name.raw));
        if(encoded){start=encoded.range[0];hasName=true;while(at>=0&&parts[at].range[0]>=start)at--;continue;}
        if(phrase){start=phrase.range[0];while(at>=0&&parts[at].range[0]>=start)at--;continue;}
        if(part.kind==='punctuation'&&/^[.,，、&（(\[［'’\-–—]$/.test(part.raw)){start=part.range[0];at--;continue;}
        if(part.kind!=='word'||!(/^[\p{Lu}\p{Lo}]/u.test(part.raw))||!hasName&&part.raw.length===1&&!/^\p{Lo}/u.test(part.raw))break;
        start=part.range[0];hasName=true;at--;
      }
      if(!hasName)continue;
      start+=clauseStart;
      const names=recallNameTokens(source.slice(start,date.range[0])).slice(-32).map(t=>({...t,range:t.range.map(n=>n+start)}));
      if(!names.length)continue;
      const member={id:candidates.length,year:date.year,range:[names[0].range[0],date.range[1]],dateRange:date.range,tokens:names,confidence:'low'};
      candidates.push(member);
      for(const key of new Set(names.map(t=>t.key))){
        let years=byToken.get(key);if(!years)byToken.set(key,years=new Map());
        const members=years.get(date.year)||[];members.push(member);years.set(date.year,members);
      }
    }
    return {candidates,byToken,source,passes:1};
  }
  function recallReference(raw,index){
    if(!index?.byToken)return[];
    const source=comparisonText(raw),marker=source.match(/^\s*(?:\[\s*[\p{L}\p{N}_.:-]+\s*\]|\d+[.)])\s*/u)?.[0].length||0;
    const tail=source.slice(marker),stop=tail.search(/。|(?<=[\p{L}\p{M}]{2})[.．](?=\s|$)|\[\s*(?:[JMDCRNSPZA]|EB)\s*(?:\/\s*OL)?\s*\]/u);
    // The reader scans author tokens only up to the first date, before
    // collecting candidate years from the whole entry. Names in a dated
    // title must not become extra authors or boundary evidence.
    const dates=recallYears(source),firstDate=dates.find(d=>d.range[0]>=marker)?.range[0]??source.length;
    const headEnd=Math.min(marker+Math.min(stop<0?200:stop,200),firstDate),names=recallNameTokens(source.slice(marker,headEnd)).slice(0,40).map(t=>({...t,range:t.range.map(n=>n+marker)}));
    const matches=new Map();
    for(const date of dates.slice(0,12))for(const name of names){
      for(const member of index.byToken.get(name.key)?.get(date.year)||[]){
        const key=member.id+':'+date.range[0];let hit=matches.get(key);
        if(!hit)matches.set(key,hit={year:date.year,bodyRange:member.range,bodyDateRange:member.dateRange,referenceDateRange:date.range,tokens:[],confidence:'low'});
        if(!hit.tokens.some(t=>t.key===name.key))hit.tokens.push({key:name.key,referenceRange:name.range,bodyRanges:member.tokens.filter(t=>t.key===name.key).map(t=>t.range),singleCharacter:name.singleCharacter});
      }
    }
    // A complete first Chinese name is needed to help a boundary. Individual
    // characters may still recall candidates for later human/strict checking.
    const firstHan=source.slice(marker).match(/^([\p{Script=Han}](?:\s*\p{Script=Han})+)/u)?.[1].replace(/\s/gu,'');
    return [...matches.values()].map(hit=>({...hit,
      headerMatch:!firstHan||comparisonText(String(index.source||'').slice(...hit.bodyRange)).replace(/\s/gu,'').includes(firstHan),
      score:hit.tokens.reduce((n,t)=>n+(t.singleCharacter?1:2),0)})).sort((a,b)=>b.score-a.score||a.bodyRange[0]-b.bodyRange[0]);
  }
  // Dates anchor boundaries from right to left. A supplied author-boundary
  // predicate evaluates the entire intervening field, independently of lookup.
  function authorDateSegments(raw,{isAuthor=()=>false}={}){
    const source=String(raw),locator=locators(source),dates=[...source.matchAll(new RegExp('(?<![\\p{L}\\p{N}])('+DATE_WITH_PAIR+')(?![\\p{L}\\p{N}])','giu'))].filter(m=>!locator.some(l=>m.index>=l.range[0]&&m.index<l.range[1]));
    const cuts=[];
    for(let i=dates.length-1;i>0;i--){
      const from=dates[i-1].index+dates[i-1][0].length,between=source.slice(from,dates[i].index);
      for(const separator of between.matchAll(/[,，、]|\s+(?:and|&)\s+/gu)){
        const start=from+separator.index+separator[0].length;
        if(isAuthor(source.slice(start,dates[i].index),start)){cuts.push({end:from+separator.index,next:start});break;}
      }
    }
    cuts.sort((a,b)=>a.end-b.end);const result=[];let start=0;
    for(const cut of cuts){result.push({text:source.slice(start,cut.end),range:[start,cut.end]});start=cut.next;}
    result.push({text:source.slice(start),range:[start,source.length]});return result;
  }
  return Object.freeze({VERSION:'20261025-scholar-depth1',comparisonText,linkRanges,YEAR,DATE,DATE_WITH_PAIR,PARTICLE,ETAL,JOIN,PAGE,LOCATOR,lex,authorView,locators,parseLocator,figureTableReferences,structuralReferences,tokenize,matchPhrase,heading,headingView,referenceHeadings,scholarReferenceHeadings,referenceHeading,recallNameTokens,recallYears,authorYearIndex,recallReference,authorDateSegments,abbreviatedAuthors:new RegExp(ETAL+'[.．。,，\\s]*$','iu')});
});
