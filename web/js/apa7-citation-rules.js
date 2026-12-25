// ==================================================================
  // In-Text 精细检测规则（移植自加载项 APA7 风格包 rules-apa7.js）
  // 分类体系：mismatch（红）＝ 引用不匹配/结构问题；style（橙）＝ 样式警告
  // 每个 comment 携带 start/end，供左侧正文高亮定位
  // ==================================================================
  function apaRuleConfig(){ return window.CitationRuleRuntime?.config || window.CitationRuleProfile?.defaults || { etAlThreshold:3,narrativeUsesAnd:true,useAmpersandForLastTwo:true,noEtAlInRefList:true,doiUrlPrefix:"https://doi.org/",pageNotation:"pp." }; }
  const APA_MONTHS='January February March April May June July August September October November December'.split(' ');
  const apaIdentity=value=>String(value || '').normalize('NFC').toLowerCase().replace(/\s+/g,' ').trim();
  const apaEscape=value=>String(value).replace(/[.*+?^${}()|[\]\\]/g,'\\$&');
  function apaParseDate(value){
    const text=String(value || '').trim(),base=text.match(/^(\d{4})([a-z])?(?:\s*,\s*(.+))?$|^(n\.d\.|in press)(?:-([a-z]))?$/i);
    if(!base)return {text,valid:false};
    if(base[4])return {text,valid:true,base:base[4].toLowerCase(),suffix:(base[5]||'').toLowerCase(),rank:/^n/i.test(base[4])?0:2,precision:'year',sort:[0,0]};
    const year=Number(base[1]),extra=base[3]||'',common={text,base:base[1],suffix:(base[2]||'').toLowerCase(),rank:1,year};
    if(!extra)return {...common,valid:true,precision:'year',sort:[0,0]};
    if(/^(?:Spring|Summer|Fall|Autumn|Winter)(?:\s*\/\s*(?:Spring|Summer|Fall|Autumn|Winter))?$/i.test(extra))return {...common,valid:true,precision:'season',sort:null};
    const point=part=>{
      const m=part.trim().match(/^([A-Za-z]+)(?:\s+(\d{1,2}))?$/);
      if(!m)return null;
      const month=APA_MONTHS.findIndex(name=>name.toLowerCase()===m[1].toLowerCase()),day=m[2]?Number(m[2]):0;
      if(month<0||m[2]&&day<1||day>new Date(Date.UTC(year,month+1,0)).getUTCDate())return null;
      return {month:month+1,day};
    };
    const parts=extra.split(/\s*[–—-]\s*/),first=point(parts[0]);
    if(!first||parts.length>2)return {...common,valid:false};
    if(parts.length===2){
      const second=point(/^\d/.test(parts[1])?APA_MONTHS[first.month-1]+' '+parts[1]:parts[1]);
      if(!second||second.month<first.month||second.month===first.month&&second.day<first.day)return {...common,valid:false};
      return {...common,valid:true,precision:'range',sort:[first.month,first.day],end:[second.month,second.day]};
    }
    return {...common,valid:true,precision:first.day?'day':'month',sort:[first.month,first.day]};
  }
  // Field spans address the supplied string, not a rewritten/normalized copy.
  function apaSentenceFields(text,offset=0){
    const fields=[];let start=0,depth=0,quoted=false;
    const add=end=>{let s=start,e=end;while(/\s/.test(text[s]||'')&&s<e)s++;while(e>s&&/\s/.test(text[e-1]))e--;if(e>s)fields.push({text:text.slice(s,e),range:[offset+s,offset+e]});start=end;};
    for(let i=0;i<text.length;i++){
      const char=text[i];
      if(char==='['||char==='(')depth++;
      if(char===']'||char===')')depth=Math.max(0,depth-1);
      if(char==='“'||char==='”'||char==='"')quoted=!quoted;
      if(depth||quoted||!/[.!?]/.test(char)||i+1<text.length&&!/\s/.test(text[i+1]))continue;
      const word=text.slice(start,i+1).match(/(\S+)$/)?.[1]||'';
      if(char==='.'&&(/^(?:Dr|Mr|Mrs|Ms|Prof|Jr|Sr|St|vs|e\.g|i\.e|Vol|No)\.$/i.test(word)||/^(?:\p{L}\.){1,4}$/u.test(word)))continue;
      add(i+1);
    }
    add(text.length);return fields;
  }
  function apaInitialsIn(source,author,index=0,reference=false){
    const name=author?.surname;if(!name)return '';
    const pattern='(?:\\p{L}\\p{M}*\\.\\s*(?:\\p{Pd}\\s*)?)+';
    const re=new RegExp(reference?'(?:^|[,;&]\\s*|\\band\\s+)'+apaEscape(name)+'\\s*,\\s*('+pattern+')':'('+pattern+')'+apaEscape(name)+'(?=$|[\\s,;&])','giu');
    const matches=[...String(source || '').matchAll(re)];
    return matches[Math.min(index,matches.length-1)]?.[1]?.replace(/[^\p{L}\p{M}]/gu,'').toLowerCase()||author.initials||author.initial||'';
  }
  function apaReferenceFacts(line){
    const raw=String(typeof line==='string'?line:line?.fields&&line?.raw?line.raw:line?.text||line?.raw||'');
    const parsed=window.CitationConsistency?.parseReference?.(typeof line==='object'?{...line,text:raw}:raw)||{};
    const dateCandidates=[...raw.matchAll(/\(([^()]*)\)/g)].filter(m=>/^(?:\d{4}[a-z]?|n\.?\s*d\.?|in\s+press|in\s+preparation|submitted|ca\.)\b/i.test(m[1].trim()));
    const sourceDate=parsed.fields?.date?.range;
    const printed=dateCandidates.find(m=>sourceDate&&m.index<=sourceDate[0]&&m.index+m[0].length>=sourceDate[1])||dateCandidates[0];
    const date=printed?{...apaParseDate(printed[1]),range:[printed.index,printed.index+printed[0].length]}:null;
    const headStart=parsed.fields?.author?.range?.[0]||0;
    const head=printed?raw.slice(headStart,printed.index).trim():parsed.fields?.author?.text||parsed.head||'';
    const authors=(parsed.authors||[]).map((author,index)=>({...author,initials:parsed.authorDetails?.[index]?.initials||apaInitialsIn(head,author,index,true)}));
    const titleInAuthorPosition=line?.noAuthor===true||parsed.noAuthor===true||!authors.some(a=>a.initial)&&typeof line==='object'&&(line.styleInfoAvailable||Array.isArray(line.italicStyleRanges))&&head.length>0&&italicStateForRange(line,headStart,headStart+head.replace(/\.$/,'').length)==='italic';
    const authorKind=line?.authorKind||parsed.authorKind||(titleInAuthorPosition?'title':/,\s*\p{L}\p{M}*\./u.test(head)?'personal':/\b(?:university|association|organization|organisation|council|department|ministry|bureau|board|commission|institute|society|committee|school|foundation|agency|hospital|consortium|cent(?:er|re)|bank)\b|大学|委员会|教育部|研究院/i.test(head)?'group':/^Anonymous\.?$/i.test(head)?'anonymous':/^\s*\[/.test(head)?'title':'uncertain');
    let start=date?.range[1]??-1;
    if(start>=0){const skip=raw.slice(start).match(/^\s*\.\s*/);start+=skip?.[0].length||0;}
    const tail=start>=0?raw.slice(start):'',link=tail.search(/https?:\/\/|\bdoi:|\b10\.\d{4,9}\//i);
    const body=(link>=0?tail.slice(0,link).trimEnd():tail).replace(/\s*\((?:Original work published|Reprinted|Republished|From\s+)[\s\S]*\)\s*$/i,'').replace(/\s*(?:Retrieved\s+[\s\S]*?\s+from|Retrieved from|Accessed(?: from)?)\s*$/i,'');
    const segments=apaSentenceFields(body,start);
    // This terminal note describes publication status, not the journal or title.
    // Keep its original span, but exclude it when choosing those fields so its
    // roman font cannot make a correctly italic journal fail the style check.
    const publicationStatus=/^Advance\s+online\s+publication\.?$/i.test(segments.at(-1)?.text||'')?segments.at(-1):null;
    const content=publicationStatus?segments.slice(0,-1):segments;
    const journal=content.findIndex(part=>/,\s*\d{1,4}\s*(?:\([^)]*\))?\s*(?:,|\.)/.test(part.text));
    const sourceIndex=journal>=0?journal:content.length>1?content.length-1:-1;
    let source=sourceIndex>=0?segments[sourceIndex]:null;
    const titleParts=sourceIndex>0?content.slice(0,sourceIndex):content.slice(0,1);
    let title=titleParts.length?{text:raw.slice(titleParts[0].range[0],titleParts.at(-1).range[1]),range:[titleParts[0].range[0],titleParts.at(-1).range[1]]}:null;
    if(title){
      const trimmed=title.text.replace(/[.!?]\s*$/,'').replace(/\s*\[(?:[^\]]+)\](?:\s*\[[^\]]+\])*\s*$/,'').replace(/\s*\((?:(?:\d+(?:st|nd|rd|th)|rev(?:ised)?\.?)\s+ed\.?|vols?\.|report\s+no\.|publication\s+no\.)[^)]*\)\s*$/i,'').trimEnd();
      title={text:trimmed,range:[title.range[0],title.range[0]+trimmed.length]};
    }
    if(authorKind==='title'){
      const text=head.replace(/\.$/,'');title={text,range:[headStart,headStart+text.length]};source=segments[0]||null;
    }
    return {raw,parsed,date,head,authors,authorKind,segments,title,source,publicationStatus,sourceText:source?raw.slice(source.range[0],link>=0?start+link:raw.length).trim():'',tail,start};
  }
  const apaWarning=(message,meta,sections,low=false)=>({...issue('warn',message,meta,sections),...(low?{confidence:'low'}:{})});
  function hasMalformedEtAl(author){
    // Use the bounded author field. A title discussing "etal" is not an
    // author spelling error, and tolerant parsing never rewrites the source.
    return /(?<![\p{L}\p{M}])(?:et\s*\.\s*al\.?|etal\.?|et\s+al(?!\.))(?![\p{L}\p{M}])/iu.test(author||'');
  }
  function isNarrativeCitation(c){
    if(c && (c.citationType === 'parenthetical' || c.citationType === 'narrative')) return c.citationType === 'narrative';
    const raw = String(c?.raw || '').trim();
    return !(raw.startsWith('(') && raw.endsWith(')'));
  }
  function splitSubCitesInChunk(chunkText){
    let s = String(chunkText || '').replace(/\s+/g, ' ').trim().replace(/^\(+/, "").replace(/\)+$/, "");
    return s.split(/\s*;\s*/).map(x => x.trim()).filter(Boolean);
  }
  function yearsInChunk(chunkText){
    const years = (chunkText || "").match(/\d{4}[a-z]?/gi) || [];
    return years.map(y => String(y).toLowerCase());
  }
  function hasAmpersand(chunkText){ return /&/.test(chunkText || ""); }
  function hasPageNotation(chunkText){
    const t = chunkText || "";
    return /\bp(?:p)?\.\s*\d+(?:\s*[–-]\s*\d+)?/i.test(t);
  }
  function isSecondarySource(chunkText){ return /\bas\s+cited\s+in\b/i.test(chunkText || ""); }
  function hasIbid(chunkText){ return /\bibid\.?/i.test(chunkText || ""); }
  function hasPersonalComm(chunkText){
    return /\b(?:personal\s+communication|personal\s+correspondence|pers\.\s*comm\.?|personal\s+interview|personal\s+email|personal\s+conversation)\b/i.test(chunkText || "");
  }
  function hasPageButNoYear(chunkText){
    const t = chunkText || "";
    const hasPage = /\b(?:p|pp)\.\s*\d+|\b\d+\s*[–-]\s*\d+\b/.test(t);
    const hasYear = /\d{4}[a-z]?/.test(t);
    return hasPage && !hasYear;
  }
  function findRefsByAuthorKey(parsedRefs, surname, initial){
    const out = [];
    for(const pr of parsedRefs){
      for(const a of pr.authors){
        const s = normalizeAuthorKey(a.surname);
        if(s === normalizeAuthorKey(surname)){
          if(!initial || !a.initial || a.initial.toLowerCase() === initial.toLowerCase()){ out.push(pr); break; }
        }
      }
    }
    return out;
  }
  function findRefsByYear(parsedRefs, year){
    const y = normalizeYear(year);
    return parsedRefs.filter(pr => pr.year === y);
  }
  function authorsToDisplay(c){
    const authors = c.authors || [];
    if(authors.length === 0) return c.authorsRaw || '';
    const parts = authors.map(a => {
      let s = a.surname || '';
      if(a.initial) s = s + ', ' + a.initial.toUpperCase() + '.';
      return s;
    });
    if(authors.length === 1) return parts[0];
    if(authors.length === 2) return parts[0] + ' & ' + parts[1];
    return parts[0] + ' et al.';
  }
  function detectInTextMismatches(rawCites, parsedRefs, refKeyToRef){
    const comments = [];
    let idx = 0;
    for(const c of rawCites){
      if(!c.year) continue;
      const authors = c.authors || [];
      const year = c.year;
      const keys = buildKeys(authors, c.etal, year);
      const exactMatch = keys.some(k => refKeyToRef.has(k));
      if(exactMatch) continue;

      const displayAuthor = authorsToDisplay(c);
      const surname = authors.length ? normalizeSpace(authors[0].surname).toLowerCase() : "";
      const initial = authors.length ? (authors[0].initial || "").toLowerCase() : "";
      const yearRefs = findRefsByYear(parsedRefs, year);
      const authorRefs = surname ? findRefsByAuthorKey(parsedRefs, surname, initial) : [];

      if(yearRefs.length === 0 && authorRefs.length === 0){
        comments.push({
          id: 'im' + (idx++), color: 'mismatch', tag: '引用缺失',
          quote: c.raw, count: 1, start: c.start, end: c.end,
          desc: `正文中出现引用（${escapeHtml(displayAuthor)}, ${escapeHtml(year)}），但在参考文献列表中既找不到该作者，也找不到该年份。可能是漏列参考文献，或文中年份不需要引用。`
        });
        continue;
      }
      if(yearRefs.length > 0 && authorRefs.length === 0){
        const suggestions = yearRefs.slice(0, 3).map(pr => refLabel(pr)).join('；');
        comments.push({
          id: 'im' + (idx++), color: 'mismatch', tag: '作者不匹配',
          quote: c.raw, count: 1, start: c.start, end: c.end,
          desc: `参考文献中有 ${year} 年的条目，但没有与作者「${escapeHtml(displayAuthor)}」匹配的。疑似漏列参考文献或作者拼写错误。可能的匹配：${escapeHtml(suggestions)}`
        });
        continue;
      }
      if(authorRefs.length > 0 && yearRefs.length === 0){
        const suggestions = authorRefs.slice(0, 3).map(pr => refLabel(pr)).join('；');
        comments.push({
          id: 'im' + (idx++), color: 'mismatch', tag: '年份不匹配',
          quote: c.raw, count: 1, start: c.start, end: c.end,
          desc: `参考文献中有作者「${escapeHtml(displayAuthor)}」的条目，但年份 ${escapeHtml(year)} 不匹配。疑似年份笔误或漏列。可能的匹配：${escapeHtml(suggestions)}`
        });
        continue;
      }
      if(authorRefs.length > 0 && yearRefs.length > 0){
        const suggestions = authorRefs.slice(0, 3).map(pr => refLabel(pr)).join('；');
        comments.push({
          id: 'im' + (idx++), color: 'mismatch', tag: '作者与年份不匹配',
          quote: c.raw, count: 1, start: c.start, end: c.end,
          desc: `找到了作者「${escapeHtml(displayAuthor)}」的条目，但年份 ${escapeHtml(year)} 不一致。可能的匹配：${escapeHtml(suggestions)}`
        });
        continue;
      }
    }
    return comments;
  }

  function apaMinimumNames(target,peers){
    let needed=1;
    const team=target.authors||[];
    for(const peer of peers){
      if(peer===target)continue;
      const other=peer.authors||[];
      if(team.length===other.length&&team.every((author,i)=>apaIdentity(author.surname)===apaIdentity(other[i]?.surname)))continue;
      let at=0;while(at<Math.min(team.length,other.length)&&apaIdentity(team[at].surname)===apaIdentity(other[at].surname))at++;
      needed=Math.max(needed,Math.min(team.length,at+1));
    }
    return team.length-needed<2?team.length:needed;
  }
  function detectInTextStructural(rawCites,parsedRefs){
    const comments=[];
    const add=(c,tag,desc,sections,low=false)=>comments.push({id:'is'+comments.length,color:'style',tag,quote:c.raw,count:1,start:c.start,end:c.end,desc,apaSections:sections,...(low?{confidence:'low'}:{})});
    for(const c of rawCites){
      if(c.retrievalYear&&!c.year){add(c,'检索年份待核对','检索日期不能代替出版日期；尚不能据此确认参考文献缺失。',['9.13','9.16'],true);continue;}
      if(hasPersonalComm(c.raw)){add(c,'个人通讯','个人通讯通常只在正文引用，不列入参考文献。请核对通讯日期和是否存在可供读者检索的公开版本。',['8.9'],true);continue;}
      const lead=apaIdentity(c.authors?.[0]?.surname),peers=parsedRefs.filter(ref=>apaIdentity(ref.authors?.[0]?.surname)===lead&&ref.year===c.year);
      const prefix=ref=>(c.authors||[]).every((author,i)=>apaIdentity(author.surname)===apaIdentity(ref.authors[i]?.surname));
      const matched=peers.filter(ref=>prefix(ref)&&(!c.etal?ref.authors.length===c.authors.length:ref.authors.length>=c.authors.length));
      const target=matched.length===1?matched[0]:null;
      if(target&&!target.etal&&target.authorReliable){
        const total=target.authors.length,needed=apaMinimumNames(target,peers),listed=c.authors.length;
        if(c.etal&&(total<apaRuleConfig().etAlThreshold||total-listed<2))add(c,'et al. 使用不当','et al. 不能只代替一位作者；此处应列出全部作者。',['8.17','8.18']);
        else if(c.etal&&listed<needed)add(c,'et al. 歧义','该缩写无法区分同年作品，应至少列出前 '+needed+' 位作者'+(needed===total?'，并完整列出作者名单。':'，再将余下至少两位作者缩写为 et al.。'),['8.18']);
        else if(!c.etal&&total>=apaRuleConfig().etAlThreshold&&needed<total)add(c,'应使用 et al.','此处可列前 '+needed+' 位作者后使用 et al.；只有消歧后仍有至少两位作者可省略时才使用缩写。',['8.17','8.18']);
      }else if(c.etal){
        if(peers.length===1&&!peers[0].etal&&peers[0].authors.length<apaRuleConfig().etAlThreshold)add(c,'et al. 使用不当','对应作品作者不足当前缩写阈值，应列出全部作者。',['8.17']);
        else if(matched.length>1)add(c,'et al. 歧义','当前作者缩写对应多条同年文献；请核对完整作者名单及年份字母。若只有最后一位作者不同，应完整列出作者。',['8.18','8.19'],matched.some(ref=>ref.etal||!ref.authorReliable));
      }
      if(isSecondarySource(c.raw)&&!c.secondarySource?.complete)add(c,'二次来源待核对','二次引用使用 as cited in，参考文献只列实际读到的二级来源；原始来源年份已知时在正文列出。',['8.6'],true);
      const dual=c.raw.match(/(\d{4})\s*\/\s*(\d{4})/);
      if(dual){
        const refs=target?[target]:parsedRefs.filter(ref=>c.refIDs?.includes(ref.id));
        if(Number(dual[1])>Number(dual[2]))add(c,'版本年份顺序','双年份按原始出版年／所用版本出版年排列。',['8.15']);
        if(refs.length===1){
          const original=refs[0].raw.match(/Original work published\s+(\d{4})/i),reprint=/\bReprinted\b/i.test(refs[0].raw);
          if(original&&original[1]!==dual[1])add(c,'原版年份不一致','正文的原始出版年与参考文献的 Original work published 年份不一致，请核对版本。',['8.15','9.39','9.41']);
          else if(!original&&!reprint)add(c,'版本信息待核对','正文使用双年份；请确认引用的是翻译本、再版还是重印，并补充相应的译者、原始年份或原出版信息。',['8.15','9.39','9.40','9.41'],true);
        }
      }
    }
    return comments;
  }

  function styleAuthorIdentity(subCitation, parsedRefs=[]){
    const year=yearsInChunk(subCitation)[0];
    const yearStart=subCitation.search(/\d{4}[a-z]?/i);
    const head=yearStart<0?subCitation:subCitation.slice(0,yearStart);
    const {authors,etal}=parseInTextAuthorList(head,{allowAnd:false});
    if(!authors.length)return '';
    const key=list=>JSON.stringify(list.map(a=>[normalizeAuthorKey(a.surname),String(a.initial||'').toLowerCase()]));
    if(!etal)return key(authors);
    // Identical "Smith et al." text may stand for different coauthor teams.
    // Only compare expanded lists when the bibliography resolves each group uniquely.
    const refs=parsedRefs.filter(r=>(r.etal||r.authors?.length>=3&&r.authors.length>authors.length)&&(r.yearAliases||[r.year]).includes(year)&&authors.every((a,i)=>{
      const refAuthor=r.authors?.[i];
      if(!refAuthor)return Boolean(r.etal);
      return normalizeAuthorKey(a.surname)===normalizeAuthorKey(refAuthor.surname)&&
        (!a.initial||!refAuthor.initial||a.initial===refAuthor.initial);
    }));
    return refs.length===1&&!refs[0].etal?key(refs[0].authors):'';
  }

  function authorsArePeople(c){ return (c.authors||[]).length>1 && !c.authors.every(author=>/\b(?:University|Association|Council|Institute|Organization|Department)\b/i.test(author.surname)); }
  function detectInTextStyleWarnings(rawCites, parsedRefs){
    rawCites = rawCites.filter(c=>c.year);
    const comments = [];
    let idx = 0;
    for(const c of rawCites){
      const chunk = c.raw || "";
      const narrative = isNarrativeCitation(c);
      const subCites = splitSubCitesInChunk(chunk);
      const isMulti = subCites.length > 1;
      const authorIdentities=subCites.map(sc=>styleAuthorIdentity(sc,parsedRefs));
      const allSameAuthors=isMulti&&authorIdentities.every(id=>id&&id===authorIdentities[0]);

      if(isMulti && !narrative){
        const years = yearsInChunk(chunk);
        if(years.length >= 2){
          let chronoOk = true;
          for(let i = 1; i < years.length; i++){
            if(years[i] < years[i - 1]){ chronoOk = false; break; }
          }
          if(!chronoOk && allSameAuthors){
            comments.push({
              id: 'sw' + (idx++), color: 'style', tag: '样式警告',
              quote: chunk, count: 1, start: c.start, end: c.end,
              desc: '同一作者/作者的多个年份引用应按时间顺序排列，如 (Author, 2012, 2013)。'
            });
          }
        }
      }

      if(!narrative && isMulti){
        const inner = chunk.replace(/^\(|\)$/g, '');
        const multiPattern = inner.split(/\s*;\s*/).length < 2 &&
          /\b[A-Za-z\u00C0-\u017F][A-Za-z\u00C0-\u017F'’\-]+\s*,?\s*\d{4}[a-z]?\s*,\s+[A-Za-z\u00C0-\u017F][A-Za-z\u00C0-\u017F'’\-]+/i.test(inner);
        if(multiPattern){
          comments.push({
            id: 'sw' + (idx++), color: 'style', tag: '样式警告',
            quote: chunk, count: 1, start: c.start, end: c.end,
            desc: '同一括号内的多个引用应以分号（;）加空格分隔，而非逗号。'
          });
        }
      }

      if(!narrative){
        const inner = chunk.replace(/^\(|\)$/g, '');
        if(/[A-Za-z\u00C0-\u017F]\d{4}[a-z]?/.test(inner) && !/(?:,|\s)\d{4}[a-z]?/.test(inner)){
          comments.push({
            id: 'sw' + (idx++), color: 'style', tag: '样式警告',
            quote: chunk, count: 1, start: c.start, end: c.end,
            desc: '括号引用中作者与年份之间应有逗号加空格，如 (Author, 2020)。'
          });
        }
      }

      if(hasMalformedEtAl(c.structure?.author?.text||c.authorsRaw||chunk.split(/\d{4}/)[0])){
        comments.push({
          id: 'sw' + (idx++), color: 'style', tag: '样式警告',
          quote: chunk, count: 1, start: c.start, end: c.end,
          desc: '"et al." 拼写不规范：et 后不加句点，et 与 al. 之间留空格，al 后需有句点。'
        });
      }

      if(narrative && authorsArePeople(c) && !c.tableOrFigure && apaRuleConfig().narrativeUsesAnd && hasAmpersand(chunk)){
        comments.push({
          id: 'sw' + (idx++), color: 'style', tag: '样式警告',
          quote: chunk, count: 1, start: c.start, end: c.end,
          desc: '叙事引用（文内非括号）中，最后两位作者之间应使用 "and" 而非 "&"（& 仅用于括号引用）。'
        });
      }

      if(allSameAuthors && !narrative){
        comments.push({
          id:'sw'+(idx++),color:'style',tag:'样式警告',quote:chunk,count:1,start:c.start,end:c.end,
          desc:'同一作者的多个年份引用应使用收缩形式，如 (Smith, 2012, 2013)，不必重复作者姓氏。'
        });
      }

      // A verified publication range is not an unlabelled page locator.
      // Remove only that date field so a separate 12–14 still gets checked.
      const locatorText=c.yearRange?.length===2 ? chunk.replace(new RegExp('\\b'+c.yearRange.join('\\s*[-–—]\\s*')+'\\b'),'') : chunk;
      if(!hasPageNotation(chunk) && /\b\d+\s*[–-]\s*\d+\b/.test(locatorText) && !hasPageButNoYear(chunk) && !/\b(?:paras?\.|Chapter|Table|Figure|Slide|section|Part)\b|\d+:\d+/i.test(locatorText)){
        comments.push({
          id: 'sw' + (idx++), color: 'style', tag: '样式警告',
          quote: chunk, count: 1, start: c.start, end: c.end,
          desc: '页码应使用 "p."（单页）或 "pp."（多页）记号，如 (Author, 2020, pp. 12–34)。'
        });
      }

      if(/\b\d{4}[a-z]?\s*,?\s*(?:cited|see)\b/i.test(chunk) && !isSecondarySource(chunk)){
        comments.push({
          id: 'sw' + (idx++), color: 'style', tag: '样式警告',
          quote: chunk, count: 1, start: c.start, end: c.end,
          desc: '该引用疑似二次文献但格式不正确。APA 7 应使用 "as cited in" 格式，如 (Original, 2010, as cited in Secondary, 2020)。'
        });
      }

      if(hasIbid(chunk)){
        comments.push({
          id: 'sw' + (idx++), color: 'style', tag: '样式警告',
          quote: chunk, count: 1, start: c.start, end: c.end,
          desc: '"ibid." 记号在 APA 格式中无效，请改为完整作者-年份引用。'
        });
      }
    }

    for(const c of rawCites){
      const chunk = c.raw || "";
      const etAlMatch = chunk.match(/\b[A-Za-z\u00C0-\u017F][A-Za-z\u00C0-\u017F'’\-]+\s*,\s*et\s+al\./i);
      if(etAlMatch){
        const before = chunk.slice(0, etAlMatch.index + etAlMatch[0].indexOf('et'));
        const nameSegs = before.split(',').map(s => s.trim()).filter(Boolean);
        if(nameSegs.length <= 1){
          comments.push({
            id: 'sw' + (idx++), color: 'style', tag: '样式警告',
            quote: chunk, count: 1, start: c.start, end: c.end,
            desc: '单作者与 "et al." 之间只需空格，不需要逗号，应为 (Author et al., 2020)。'
          });
        }
      }
    }

    return comments.map(apaCommentSource);
  }

// ==================================================================
  // APA 7 格式检查
  // ==================================================================
  // 即使条目缺少页码/文章编号，“期刊名, 卷号. DOI”仍有可检查的
  // 期刊名和卷号；不能因出版字段不完整就按图书处理并跳过斜体检查。
  function matchJournalVolumeOnly(text){
    return String(text).match(/\)\.\s+(.+?)[.!?]\.?\s+([^.!?]+?),\s+(\d{1,4})(\s*\(\s*\d+\s*\))?(?:\.|$)(?=\s*(?:https?:\/\/|doi\s*:|10\.|$))/i);
  }

  function matchJournalPagesOnly(text){
    const facts=apaReferenceFacts(text),source=facts.source;
    if(!facts.date?.valid||!facts.title||!source)return null;
    const match=source.text.match(/^(.+?),\s*(\d+\s*[–—-]\s*\d+)\.?$/);
    if(match&&/,\s*\d/.test(match[1]))return null;
    return match?{journal:match[1],pages:match[2],range:[source.range[0],source.range[0]+match[1].length]}:null;
  }

  function classifyReference(text, italics){
    const t = text;
    if(/\b(?:The New York Times|The Washington Post|The Guardian|Blog)\b/.test(t)&&/https?:\/\//i.test(t))return '在线连续出版物（报纸/博客）';
    const tPages = stripUrlsForPages(t);
    const hasDoi = /doi\.org\//i.test(t) || /\b10\.\d{4,9}\//.test(t);
    const hasUrl = /https?:\/\//i.test(t);
    const hasPages = /\b\d+\s*[–-]\s*\d+\b/.test(tPages);
    const hasVolumeIssue = /\b\d+\s*\(\s*\d+\s*\)/.test(t);
    const hasAdvanceOnline = Boolean(apaReferenceFacts(text).publicationStatus);
    const hasVolPages = /,\s*\d{1,4}\s*(?:\([^)]*\))?\s*,\s*[\d–]+\s*\d/.test(t);
    const hasVolumeCommaArticle = /,\s*\d{1,4}\s*(?:\(\s*\d+\s*\))?\s*,\s*(?:Article\s+)?(?:e\d+|\d{4,}|[A-Za-z]\d{4,})\b/i.test(t);
    const isDissertation = /\[(?:[^\]]*\b(?:doctoral dissertation|master['’]s thesis|ph\.?d\.?|d\.?phil\.?|dissertation|thesis)\b[^\]]*)\]/i.test(t);
    // 书籍章节：含 "In" 且 "In" 后跟编者 "(Ed./Eds.)" 或页码 "(pp./p. ...)"。
    const hasEditorsAfterIn = (() => {
      const inIdx = t.search(/\bIn\s+/i);
      if(inIdx < 0) return false;
      return /\(Eds?\.\)/.test(t.slice(inIdx));
    })();
    const hasPagesAfterIn = (() => {
      const inIdx = t.search(/\bIn\s+/i);
      if(inIdx < 0) return false;
      return /\(pp?\.\s*\d+\s*[–-]\s*\d+\)/i.test(t.slice(inIdx));
    })();
    const isChapter = hasEditorsAfterIn || hasPagesAfterIn;
    const isWebReport = /\bRetrieved from\b|\bAvailable at\b|\bAccessed\b/i.test(t);
    const hasEdition = /\(\s*\d+(?:st|nd|rd|th)\s+ed\.?\s*\)/i.test(t);
    // 缺少卷期页码的期刊条目仍可能由排版明确识别：年份后有文章标题，
    // 而末尾第二个元素（期刊名）为斜体。图书恰好相反，通常是第一个
    // 标题元素斜体、末尾为出版社，因此不能只靠纯文本将两者都归为图书。
    const trailingSource = t.match(/\)\.\s+.+?\.\s+([^\.]+)\.\s*$/);
    const trailingSourceStart = trailingSource && trailingSource.index != null
      ? trailingSource.index + trailingSource[0].lastIndexOf(trailingSource[1])
      : -1;
    const hasItalicTrailingSource = trailingSourceStart >= 0 &&
      overlapsItalic(italics, trailingSourceStart, trailingSourceStart + trailingSource[1].length);
    const isBook = hasEdition ||
      (hasDoi && /\b(?:Press|Publishers?|Publishing)\b/.test(t) && !isChapter && !hasVolPages && !hasVolumeCommaArticle) ||
      (!hasDoi && /\)\.\s+.+\.\s+[A-Z][A-Za-z\s&'’\-]+\.?\s*(?:https?:\/\/\S+)?\s*$/i.test(t));

    if(isWebReport && !hasDoi) return '网页/在线资源（推测）';
    if(isDissertation) return '学位论文（推测）';
    if(isChapter) return '书籍章节（推测）';
    if(hasAdvanceOnline) return '期刊文章（在线优先发表）';
    if(hasDoi&&matchJournalPagesOnly(t)) return '期刊文章（未列卷期）';
    if(hasItalicTrailingSource) return '期刊文章（推测，出版信息不完整）';
    if(matchJournalVolumeOnly(t)) return '期刊文章（推测，出版信息不完整）';
    if(isBook) return '图书/报告（推测）';
    if(hasVolumeIssue && (hasPages || hasUrl)) return '期刊文章（推测）';
    if(hasVolPages || hasVolumeCommaArticle) return '期刊文章（推测）';
    if(hasDoi) return '未识别类型（DOI 不决定作品类型）';
    if(hasUrl && /\)\.\s+.+\./.test(t)) return '网页/在线资源（推测）';
    return '未识别类型（按通用规则检查）';
  }

  // Explicit Manual mappings only. Parsing hints and unreviewed heuristics do
  // not inherit a section merely because they share a broad issue category.
  function apaTitleAuxiliaryRules(line,gi){
    const f=apaReferenceFacts(line),issues=[];if(!f.date)return issues;
    if(/[?!]\./.test(f.tail))issues.push(apaWarning('标题以问号或感叹号结束时，不再追加句号。','标点',['9.19']));
    if(gi)for(const m of f.tail.matchAll(/\[[^\]]+\]|\((?:[^)]*\b(?:ed\.|Vol\.|Report No\.|Publication No\.)[^)]*)\)/gi)){
      const start=f.start+m.index,state=italicStateForRange(line,start,start+m[0].length);
      if(state==='italic')issues.push(apaWarning('题名后的版次、卷次、报告编号或方括号说明使用正体；方括号内若是原文题名译文，请单独核对其样式。','斜体：附加说明',['9.19','9.21'],!/^\((?:.*\b(?:ed\.|Vol\.|Report No\.|Publication No\.))|^\[(?:Unpublished|Doctoral|Master|Computer|Data set|Film|Video|Manuscript)/i.test(m[0])));
    }
    const translated=/\bTrans\.|\bTranslator\b|译者|翻译/i.test(f.tail),reprinted=/\bReprinted\b/i.test(f.tail),original=f.tail.match(/Original work published\s+(\d{4})/i);
    if(translated&&!original)issues.push(apaWarning('此条可能著录翻译本；确认后应列译者，并在条目末尾注明原始出版年。方括号译题不等于引用翻译本。','版本信息',['9.39'],true));
    if(reprinted&&!/\b(?:from|in|Vol\.|pp\.|Journal|Press)\b/i.test(f.tail.slice(f.tail.search(/\bReprinted\b/i))))issues.push(apaWarning('重印作品需著录所读版本及原出版信息；仅写原始年份未必足够，请核对重印说明。','版本信息',['9.40'],true));
    if(original&&f.date.year&&Number(original[1])>f.date.year)issues.push(apaWarning('原始出版年晚于所用版本出版年，版本关系可能有误，请核对。','版本年份',['9.39','9.41'],true));
    if(/^in press/i.test(f.date.base||'')&&f.publicationStatus)issues.push(apaWarning('已有在线优先发表版本时，日期项使用该版本的出版年份；in press 用于已接受但尚未出版的作品。','日期',['9.14']));
    if(f.publicationStatus&&/,\s*\d+\s*\([^)]*\)\s*,/.test(f.tail))issues.push(apaWarning('条目同时含在线优先发表说明和卷期信息；请确认是否已有最终出版版本，并使用最终出版信息。','出版状态',['9.14'],true));
    return issues;
  }
  function apaDocumentChecks(blocks,citations,context={}){
    const references=new Map(),comments=[],body=String(context.body||''),facts=blocks.map((block,index)=>({...apaReferenceFacts(block),index,block})).filter(f=>!context.referenceIndices||context.referenceIndices.includes(f.index));
    const refIssue=(index,message,meta,sections,low=false)=>{if(!references.has(index))references.set(index,[]);references.get(index).push({...apaWarning(message,meta,sections,low),...({'同年消歧':'year','跨文字排序':'order','机构作者':'authors','外文题名':'title'}[meta]?{checkID:{'同年消歧':'year','跨文字排序':'order','机构作者':'authors','外文题名':'title'}[meta]}:{})});};
    const citeIssue=(c,tag,desc,sections,low=false)=>comments.push({id:'manual-'+comments.length,color:'style',tag,quote:c.raw,start:c.start,end:c.end,referenceIndex:c.referenceIndex,desc,apaSections:sections,...(low?{confidence:'low'}:{})});
    const signature=f=>f.authors.map(a=>apaIdentity(a.surname)+'|'+apaIdentity(a.initials)).join(';');
    const groups=new Map();
    for(const f of facts){
      if(!f.date?.valid||!['personal','group','anonymous'].includes(f.authorKind)||!f.authors.length)continue;
      const key=(f.block.referenceSectionID||'main')+'@'+signature(f)+'@'+f.date.base;if(!groups.has(key))groups.set(key,[]);groups.get(key).push(f);
    }
    for(const group of groups.values()){
      if(group.length<2)continue;
      const distinct=new Set(group.map(f=>apaIdentity(f.title?.text||'')));
      if(distinct.size<2){for(const f of group)refIssue(f.index,'同作者同年的条目可能重复或题名未完整识别；请先确认是否为不同作品，再分配年份字母。','同年消歧',['8.19','9.47'],true);continue;}
      const suffixes=group.map(f=>f.date.suffix),duplicate=suffixes.filter(Boolean).length!==new Set(suffixes.filter(Boolean)).size;
      const verifiedGroup=group.every(f=>f.parsed.authorReliable&&f.authors.every((author,i)=>!author.initial||f.parsed.authorDetails?.[i]?.complete));
      const sorted=group.slice().sort((a,b)=>compareApaReferences(a.parsed,b.parsed));
      const certain=sorted.length<=26&&sorted.slice(1).every((f,i)=>compareApaReferences(sorted[i].parsed,f.parsed)<0);
      for(const f of group){
        const expected=certain?String.fromCharCode(97+sorted.indexOf(f)):null;
        if(!f.date.suffix||duplicate||expected&&f.date.suffix!==expected)refIssue(f.index,'同作者同年的不同作品应统一使用年份字母，并与正文一致。'+(expected?'按可确认的日期和题名顺序，此条应为 '+f.date.base+(/^\d/.test(f.date.base)?'':'-')+expected+'。':'当前排序证据不足，请人工确认 a/b/c 的分配。'),'同年消歧',['8.19','9.47'],!verifiedGroup||!certain&&Boolean(f.date.suffix)&&!duplicate);
      }
      for(const c of citations){
        const date=apaParseDate(c.year),matching=group.filter(f=>date.base===f.date.base&&(c.authors||[]).every((author,i)=>apaIdentity(author.surname)===apaIdentity(f.authors[i]?.surname))&&(c.etal||c.authors?.length===f.authors.length));
        if(!matching.length)continue;
        if(c.refIDs?.length&&!group.some(f=>c.refIDs.includes('ref-'+f.index)))continue;
        const otherTeams=c.etal&&facts.some(f=>f.date?.base===date.base&&signature(f)!==signature(group[0])&&(c.authors||[]).every((author,i)=>apaIdentity(author.surname)===apaIdentity(f.authors[i]?.surname)));
        if(!date.suffix)citeIssue(c,'同年消歧','此引用可能涉及同作者同年的多篇作品，应核对目标条目及与参考文献一致的年份字母。',['8.19','9.47'],!verifiedGroup||Boolean(otherTeams)||matching.length!==group.length);
        else if(!matching.some(f=>f.date.suffix===date.suffix))citeIssue(c,'年份字母待核对','正文年份字母在相应的同作者同年参考文献组中未找到；请核对目标条目及字母。',['8.19','9.47'],true);
      }
    }
    // Full initials distinguish first authors; an author repeated within one
    // team does not by itself require initials in that citation.
    const surnames=new Map();
    for(const f of facts){const first=f.authors[0];if(!first?.initials||f.authorKind!=='personal')continue;const key=apaIdentity(first.surname);if(!surnames.has(key))surnames.set(key,new Set());surnames.get(key).add(apaIdentity(first.initials));}
    for(const c of citations){
      const surname=apaIdentity(c.authors?.[0]?.surname),variants=surnames.get(surname);if(!variants||variants.size<2)continue;
      if(c.authors.filter(author=>apaIdentity(author.surname)===surname).length>1)continue;
      const printed=c.authorDetails?.[0]?.initials||apaInitialsIn(c.structure?.author?.text||c.authorsRaw,c.authors[0]);
      const evidence=facts.filter(f=>apaIdentity(f.authors[0]?.surname)===surname).every(f=>f.parsed.authorDetails?.[0]?.complete);
      if(!printed||[...variants].some(value=>value.startsWith(printed)&&value!==printed))citeIssue(c,'同姓第一作者消歧','文献中存在同姓而完整名字缩写不同的第一作者。引用应包含可区分的完整缩写（'+[...variants].map(value=>[...value.toUpperCase()].join('. ')+'.').join(' / ')+'），即使出版年份不同也要保留。',['8.20'],!evidence);
    }
    const citationGroups=new Map();
    for(const c of citations){if(!c.groupID||c.citationType!=='parenthetical')continue;if(!citationGroups.has(c.groupID))citationGroups.set(c.groupID,[]);citationGroups.get(c.groupID).push(c);}
    for(const members of citationGroups.values()){
      let previous=null;
      for(const c of members){
        if(/\bsee\s+also\b|另见|另参见/i.test(c.separator||''))previous=null;
        const date=apaParseDate(c.year),team=(c.authors||[]).map(author=>apaIdentity(author.surname)).join('|')+(c.etal?'|etal':'');
        if(previous&&team===previous.team&&date.valid&&previous.date.valid){
          const order=date.rank-previous.date.rank||Number(date.year||0)-Number(previous.date.year||0)||(date.base===previous.date.base?date.suffix.localeCompare(previous.date.suffix):0);
          if(order<0)citeIssue(c,'引用年份顺序','同一作者或相同 et al. 形式的多篇引用按无日期、年份从早到晚、待刊的顺序排列；同年作品按年份字母排列。',['8.12']);
        }
        previous={date,team};
      }
    }
    // Definitions establish aliases in source order; no acronym is invented.
    const definitions=[];
    for(const f of facts)if(/^[A-Z]{2,15}\.?$/.test(f.head))refIssue(f.index,'参考文献作者项可能使用了机构缩写；确认机构身份后，应著录正式全称。','机构作者',['8.21','9.11'],true);
    for(const f of facts.filter(f=>f.authorKind==='group'&&f.authors.length===1)){
      const name=f.authors[0].surname,pattern=new RegExp(apaEscape(name)+'\\s*(?:\\[([A-Z][A-Z0-9&-]{1,19})\\]|\\(([A-Z][A-Z0-9&-]{1,19})\\s*,\\s*(?:\\d{4}|n\\.d\\.|in press))','g');
      for(const m of body.matchAll(pattern))definitions.push({name,alias:m[1]||m[2],start:m.index,end:m.index+m[0].length});
    }
    const aliases=new Map();for(const d of definitions){if(!aliases.has(d.alias))aliases.set(d.alias,new Set());aliases.get(d.alias).add(apaIdentity(d.name));}
    for(const d of definitions){
      const uses=citations.filter(c=>c.authors?.some(a=>a.surname===d.alias||apaIdentity(a.surname)===apaIdentity(d.name))).sort((a,b)=>a.start-b.start);
      if(aliases.get(d.alias).size>1){for(const c of uses)if(c.authors.some(a=>a.surname===d.alias))citeIssue(c,'机构缩写冲突','同一缩写 '+d.alias+' 指代多个机构，应在引用中使用各机构全称。',['8.21']);continue;}
      for(const c of uses){
        if(c.start<d.start&&c.authors.some(a=>a.surname===d.alias))citeIssue(c,'机构缩写未定义','此机构缩写早于其全称和缩写定义，请在首次使用时定义。',['8.21']);
        if(c.start>d.end&&c.authors.some(a=>apaIdentity(a.surname)===apaIdentity(d.name))&&!c.raw.includes(d.alias))citeIssue(c,'机构缩写使用待核对','机构缩写已定义，后续引用通常使用该缩写；请确认此处是否为同一机构。',['8.21'],true);
      }
    }
    const declared=context.paperLanguage||'',detected=!declared&&body.length>300?window.CitationLanguageDetector?.detectAll?.(body.slice(0,12000))?.[0]:null;
    const paperLanguage=declared||detected?.lang||'',paperScript=paperLanguage==='zh'?'han':['en','fr','de','es','pt','it'].includes(paperLanguage)?'latin':'';
    for(const f of facts){
      if(!f.title)continue;
      const original=f.title.text,script=/\p{Script=Han}/u.test(original)?'han':/\p{Script=Cyrillic}/u.test(original)?'cyrillic':/\p{Script=Latin}/u.test(original)?'latin':'';
      const titleLanguage=f.block.language||f.block.titleLanguage||'';
      const needsTranslation=paperScript&&script&&paperScript!==script||paperLanguage&&titleLanguage&&paperLanguage!==titleLanguage;
      if(needsTranslation&&!/\[[^\]]+\]/.test(f.tail))refIssue(f.index,'作品语言可能不同于论文写作语言；请核对是否需在原题名后用方括号给出译题。界面语言不决定译题要求。','外文题名',['9.38'],!declared||!titleLanguage);
      if(script&&script!=='latin')refIssue(f.index,'非拉丁文字条目的排序需要结合转写、原文字保留方式和机构要求核对；不能将“英文在前、中文按拼音”视为 APA 的统一规定。','跨文字排序',['9.38'],true);
    }
    if(body)comments.push(...apaParagraphChecks(body,citations,facts,context));
    return {references,comments:[...new Map(comments.map(comment=>[[comment.tag,comment.start,comment.end,comment.desc].join('|'),comment])).values()]};
  }
  function apaParagraphChecks(body,citations,facts,context){
    const issues=[],sorted=citations.slice().sort((a,b)=>a.start-b.start);
    const paragraphAt=position=>{
      let start=0,end=body.length;
      for(const m of body.matchAll(/\n[ \t]*\n/g)){if(m.index<position)start=m.index+m[0].length;else{end=m.index;break;}}
      let cursor=0;
      for(const block of context.bodyBlocks||[]){const at=body.indexOf(block.text,cursor);if(at<0)continue;cursor=at+block.text.length;if(block.paragraphStart||block.type==='paragraph'){if(at<=position)start=Math.max(start,at);else{end=Math.min(end,at);break;}}}
      return [start,end];
    };
    const add=(start,end,tag,desc,sections)=>issues.push({id:'paragraph-'+issues.length,color:'style',tag,quote:body.slice(start,end),start,end,desc,apaSections:sections,confidence:'low'});
    for(const m of body.matchAll(/\((?:p{1,2}\.\s*[A-Za-z]?\d+(?:\s*[–-]\s*\d+)?|paras?\.\s*\d+(?:\s*[–-]\s*\d+)?|\d{1,2}:\d{2}(?::\d{2})?)\)/g)){
      const [start]=paragraphAt(m.index),prior=sorted.filter(c=>c.citationType==='narrative'&&c.start>=start&&c.end<=m.index).at(-1);
      if(!prior)add(m.index,m.index+m[0].length,'定位符上下文待核对','此处仅提供定位符；请核对同一段前文是否已给出作者和年份。叙事引语后的单独页码可以合法，不应直接判为漏年份。',['8.16','8.25','8.28']);
    }
    for(const f of facts){
      const name=f.authors[0]?.surname;if(!name||f.authorKind!=='personal'||name.length<3)continue;
      const re=new RegExp('(?<![\\p{L}])'+apaEscape(name)+'(?:\\s+et al\\.)?\\s+(?:argues?|notes?|states?|suggests?|reports?|observes?|finds?|found|explains?)\\b','giu');
      for(const m of body.matchAll(re)){
        if(sorted.some(c=>c.start<=m.index&&c.end>=m.index+m[0].length))continue;
        const [start]=paragraphAt(m.index),prior=sorted.filter(c=>c.citationType==='narrative'&&c.start>=start&&c.end<=m.index&&apaIdentity(c.authors?.[0]?.surname)===apaIdentity(name)).at(-1);
        const works=facts.filter(other=>apaIdentity(other.authors[0]?.surname)===apaIdentity(name));
        if(prior&&new Set(works.map(other=>apaIdentity(other.title?.text))).size===1)continue;
        add(m.index,m.index+m[0].length,'叙事引用年份待核对','此处可能是省略年份的叙事引用。仅在同段已明确引用同一作品且不产生歧义时省略；涉及同作者多篇作品或新段落时应保留年份。',['8.16']);
      }
    }
    for(const m of body.matchAll(/“([^”\n]{20,})”|"([^"\n]{20,})"/g)){
      const content=m[1]||m[2];if((content.match(/\p{L}+/gu)||[]).length<5)continue;
      const [start,end]=paragraphAt(m.index),related=sorted.filter(c=>c.start>=start&&c.start<=Math.min(end,m.index+m[0].length+180)&&c.end>=m.index-180);
      const zone=body.slice(Math.max(start,m.index-180),Math.min(end,m.index+m[0].length+180));
      if(related.length&&!/\bp{1,2}\.\s*\w*\d|\bparas?\.|\b(?:section|Chapter|Part|Table|Slide)\s+\S|\d+:\d+/i.test(zone))add(m.index,m.index+m[0].length,'直接引语定位待核对','此处可能是直接引语，请核对是否提供页码；无页码来源可用段落、章节名称或时间戳。引号也可能用于术语，不能据此直接认定缺少页码。',['8.25','8.28']);
    }
    return issues;
  }

  function apaIssueSections(meta, message){
    const known = {
      '作者首字母':['9.8'], '编者':['9.10'],
      '斜体：期刊名':['9.25'], '斜体：卷号':['9.25'], '斜体：期号':['9.25'],
      '斜体：标题':['9.19'], '斜体：学位论文标题':['9.19','10.6'],
      '斜体：章节标题':['9.19','9.28'], '斜体：书名':['9.28'],
      '斜体：In':['9.28'], '斜体：编者':['9.28'], '斜体：版次/卷号':['9.19','9.28'],
      '斜体：网页标题':['9.19','10.16'], '斜体：网站名':['9.33']
    };
    if(known[meta]) return known[meta];
    if(meta==='DOI' && !/未检测到/.test(message)) return ['9.35'];
    if(meta==='URL/DOI') return ['9.35'];
    if(meta==='页码' && /^书籍章节的页码/.test(message)) return ['9.28'];
    if(meta==='作者' && /^后缀（/.test(message)) return ['9.8'];
    return [];
  }
  function apaSourceText(item){
    const sections=[...new Set((Array.isArray(item?.apaSections)?item.apaSections:[]).filter(section=>/^(?:[1-9]|1[01])\.\d{1,2}$/.test(section)))];
    return sections.length?'APA 7 · '+sections.map(section=>'§'+section).join(', '):'';
  }
  function apaSourceHtml(item){
    const text=apaSourceText(item);
    return text?' <small class="apa-rule-source" translate="no">'+text+'</small>':'';
  }
  function apaCommentSource(comment){
    const sections={
      '疑似二次文献':['8.6'], '个人通讯':['8.9'],
      'et al. 使用不当':['8.17'], 'et al. 歧义':['8.18'],
      '原版年份缺失':['8.15']
    }[comment.tag];
    if(sections) return {...comment,apaSections:sections};
    if(/^叙事引用（/.test(comment.desc)) return {...comment,apaSections:['8.17']};
    if(/^参考文献中有多位第一作者同姓/.test(comment.desc)) return {...comment,apaSections:['8.20']};
    return comment;
  }
  function issue(sev, msg, meta, sections=apaIssueSections(meta,msg)){
    return { severity: sev, message: msg, meta: meta || '', ...(sections.length?{apaSections:sections}:{}) };
  }

  function stripUrlsForPages(t){
    return (t || '')
      .replace(/https?:\/\/\S+/gi, ' ')
      .replace(/\b10\.\d{4,9}\/\S+/g, ' ')
      .replace(/\bdoi:\S+/gi, ' ');
  }

  function normalizeDoiUrlsForChecking(text){
    // PDF extraction may split the resolver prefix or DOI path at separators.
    // Normalize a checking-only copy; source text and style offsets stay intact.
    return text.replace(/\bhttps?\s*:\s*\/\s*\/\s*(?:dx\s*\.\s*)?doi\s*\.\s*org\s*\/\s*10\.\s*\d{4,9}\/\s*(?:\S*[./-]\s+(?=[A-Za-z0-9]))*\S+/gi,
      url => url.replace(/\s+/g, ''));
  }

  function checkGeneral(line){
    const issues=[],t=line.text;if(!t)return issues;
    const facts=apaReferenceFacts(line),urlText=normalizeDoiUrlsForChecking(t);
    if(/\s{2,}/.test(line.rawText||''))issues.push(apaWarning('存在连续空格；PDF 的排版空隙不一定需要修改，请对照原文。','空格',[],true));
    const endsLink=/(?:https?:\/\/\S+|\b10\.\d{4,9}\/\S+)$/i.test(urlText);
    const versionNote=/\((?:Original work published|Reprinted|Republished|From\s+)[^()]+\)\s*$/i.test(t);
    if(!endsLink&&!versionNote&&!/[.?!。]$/.test(t))issues.push(apaWarning('该参考条目结尾缺少句号；请先确认末尾是否为来源信息。','标点',['9.5'],!facts.date?.valid));
    issues.push(...checkReferenceDate(t));
    if(facts.date?.valid&&!/^\s*\./.test(t.slice(facts.date.range[1])))issues.push(apaWarning('日期括号后应有句号，再进入题名。','标点',['9.14']));
    if(/\bdoi\s*:/i.test(t))issues.push(apaWarning('检测到 doi: 前缀；APA 7 使用 DOI URL：https://doi.org/...。','DOI',['9.35']));
    if(/https?:\/\/dx\.doi\.org\//i.test(urlText))issues.push(apaWarning('旧 DOI 解析器前缀应统一为 https://doi.org/。','DOI',['9.35']));
    else if(/http:\/\/doi\.org\//i.test(urlText))issues.push(apaWarning('DOI URL 应使用 https://doi.org/ 前缀。','DOI',['9.35']));
    const links=[...urlText.matchAll(/https?:\/\/\S+/gi)].map(m=>m[0]);
    for(const url of links){
      if(/\.$/.test(url))issues.push(apaWarning('URL/DOI 后不额外添加句号；请确认该句号是否属于链接本身。','URL/DOI',['9.35'],true));
      if(/[,;>]$/.test(url)||/\)$/.test(url)&&(url.match(/\)/g)||[]).length>(url.match(/\(/g)||[]).length)issues.push(apaWarning('URL 末尾可能粘连了分隔标点，请核对完整链接，勿直接删除链接内部的符号。','URL',[],true));
    }
    if(/\b10\.\d{4,9}\/\S+/.test(urlText.replace(/https?:\/\/\S+/gi,' ')))issues.push(apaWarning('检测到裸 DOI，应写成 https://doi.org/ 加 DOI。','DOI',['9.35']));
    const doiLinks=links.filter(url=>/https?:\/\/(?:dx\.)?doi\.org\//i.test(url));
    if(doiLinks.length&&links.some(url=>!doiLinks.includes(url)))issues.push(apaWarning('同一作品同时提供 DOI 和普通 URL 时通常只保留 DOI；请确认普通 URL 不是重印原作等另一来源。','DOI/URL',['9.34'],/reprint|original|republish/i.test(t)));
    const limited=/\b(?:dissertation|thesis|preprint|manuscript|ERIC|UpToDate|Cochrane)\b/i.test(t);
    if(!doiLinks.length&&!limited&&/https?:\/\/[^\s]*(?:ebscohost|sciencedirect|scopus|webofscience|proquest\.com|jstor\.org|ezproxy|proxy\.)/i.test(t))issues.push(apaWarning('该链接可能来自普通学术数据库或图书馆代理。普通数据库中无 DOI 的广泛可得作品通常不列数据库链接；数据库独有或限量传播作品有例外，请核对来源。','数据库链接',['9.30','9.34'],true));
    const pageField=facts.sourceText.match(/,\s*((?:[A-Za-z]?\d+\s*[-–]\s*[A-Za-z]?\d+)(?:\s*,\s*\d+)*)\s*\./)?.[1];
    if(pageField&&/-/.test(pageField))issues.push(apaWarning('页码范围使用 en dash “–”，而不是连字符 “-”。','页码',['9.25']));
    if(facts.head&&hasMalformedEtAl(facts.head))issues.push(apaWarning('作者缩写应写为 et al.：et 后不加点，al 后加点，两词之间留空格。','作者',['8.17']));
    checkTitleCaseSmell(t,issues);
    return issues;
  }

  function checkReferenceDate(t){
    const issues=[],facts=apaReferenceFacts(t),date=facts.date;
    if(!date){
      issues.push(apaWarning('未可靠识别作者或题名后的日期括号；允许年份、具体日期、n.d. 或 in press，请对照原文核对。','日期',['9.14','9.17'],true));return issues;
    }
    if(!date.valid){
      const nd=date.text.match(/^n\.?\s*d\.?\s*[- ]?([a-z])?\.?$/i);
      if(nd)issues.push(apaWarning('无日期应写为 '+(nd[1]?'(n.d.-'+nd[1].toLowerCase()+')':'(n.d.)')+'。','日期',nd[1]?['9.17','9.47']:['9.17']));
      else if(/submitted|in preparation|in progress/i.test(date.text))issues.push(apaWarning('准备中或已投稿但未接受的作品在日期项写完成年份；投稿状态放在题名后的方括号说明中。','日期',['9.14','10.8']));
      else issues.push(apaWarning('日期写法待核对：可使用年份、年月、年月日、季节或日期范围；不应从题名或检索日期推断出版日期。','日期',['9.13','9.14'],true));
    }
    if(apaRuleConfig().noEtAlInRefList&&facts.parsed.etal)issues.push(apaWarning('参考文献作者项不用 et al.：20 位以内列全；21 位及以上列前 19 位、省略号及最后一位。','作者',['9.8']));
    return issues;
  }

  function checkTitleCaseSmell(t,issues){
    const title=apaReferenceFacts(t).title?.text;if(!title)return;
    const words=title.replace(/\b(?:[A-Z][\p{L}-]+\s+){1,5}[A-Z][\p{L}-]+\s*\([A-Z][A-Za-z0-9-]+\)/gu,'').split(/\s+/);
    const suspicious=words.filter((word,index)=>index>0&&!/[:!?—]$/.test(words[index-1])&&/^[A-Z][a-z]{3,}[,;]?$/u.test(word));
    if(suspicious.length>=3)issues.push(apaWarning('标题大小写待核对：APA 使用 sentence case，首词、副标题首词和专有名词可大写；不能仅凭大写词数量认定错误。','大小写',['6.17','9.19'],true));
  }

  function checkReferenceAuthorFormat(line){
    const issues=[],facts=apaReferenceFacts(line),head=facts.head;if(!head)return issues;
    if(['group','anonymous','title'].includes(facts.authorKind))return issues;
    if(facts.authorKind==='uncertain'){
      if(/\s/.test(head)&&!/^\p{L}+,/u.test(head))issues.push(apaWarning('作者类型待核对：此处可能是个人全名、机构名、不可拆分的姓名或无作者作品的题名。仅确认是普通个人姓名后，才改为姓氏、名字缩写。','作者',['9.7','9.8','9.12'],true));
      return issues;
    }
    const people=value=>(window.CitationConsistency?.authorsFrom(value,true)||[]).filter(a=>!/^Jr\.?$|^Sr\.?$|^II$|^III$|^IV$/i.test(a.surname));
    const nodes=people(head),ellipsis=head.match(/…|\.{3}/);
    if(ellipsis){
      const before=people(head.slice(0,ellipsis.index)),after=people(head.slice(ellipsis.index+ellipsis[0].length));
      if(before.every(a=>a.initial)&&after.every(a=>a.initial)&&(before.length!==19||after.length!==1))issues.push(apaWarning('21 位及以上作者应列前 19 位、省略号、最后一位；当前识别到省略号前 '+before.length+' 位、后 '+after.length+' 位，请核对作者名单。','作者',['9.8'],!facts.parsed.authorReliable));
      if(/^\s*&/.test(head.slice(ellipsis.index+ellipsis[0].length)))issues.push(apaWarning('21 位及以上作者名单的省略号后不用 &。','作者',['9.8']));
    }else if(nodes.length>20)issues.push(apaWarning('已识别到超过 20 位作者；APA 7 应列前 19 位、省略号与最后一位。','作者',['9.8'],!facts.parsed.authorReliable));
    if(!ellipsis&&nodes.length>=2&&apaRuleConfig().useAmpersandForLastTwo&&/,?\s+and\s+(?=\p{Lu}[^,]+,)/u.test(head))issues.push(apaWarning('个人作者名单的最后两位作者之间使用 &，而非 and。','作者',['9.8']));
    if(/&(?=\p{L})/u.test(head))issues.push(apaWarning('& 后应有空格。','作者',['9.8']));
    if(/,\s*\p{L}(?!\.)(?=\s*(?:[,;&]|$))/u.test(head))issues.push(apaWarning('个人作者的名字缩写后保留句点。','作者首字母',['9.8']));
    for(const match of head.matchAll(/,\s*((?:\p{L}\.\s*(?:\p{Pd}\s*)?)+)/gu)){
      if(/\p{L}\.\p{L}\./u.test(match[1]))issues.push(apaWarning('独立名字缩写之间留一个空格；连字符名字保留连接号，例如 A.-J.，不在连接号旁添加空格。','作者首字母',['9.8']));
    }
    if(/\p{L}\s+(?:Jr\.?|Sr\.?|II|III|IV)\s*,\s*\p{L}\./u.test(head))issues.push(apaWarning('代际后缀位于名字缩写之后，并用逗号分隔，例如 Smith, J., Jr.。','作者',['9.8']));
    if(/\(Eds?\)/i.test(head))issues.push(apaWarning('编者角色使用 (Ed.) 或 (Eds.)，标记中保留句点。','编者',['9.10']));
    if(/,\s*\(Eds?\.\)/i.test(head))issues.push(apaWarning('作者项的编者角色前不加额外逗号；单个编者用 (Ed.)，多个编者用 (Eds.)。','编者',['9.10']));
    if(/,\s*$/.test(head))issues.push(apaWarning('作者项与日期括号之间不留多余逗号。','作者',['9.8']));
    return issues;
  }

  function extractJournalName(text){
    if(!text) return "";
    const t = String(text);
    let volMatch = t.match(/,\s*\d{1,4}\s*\(\s*\d+\s*\),\s*(?:Article\s+)?(?:[\d–-]+\s*\d|[A-Za-z]?\d+)/i);
    if(!volMatch) volMatch = t.match(/,\s*\d{1,4}\s*,\s*(?:Article\s+)?(?:[\d–-]+\s*\d|[A-Za-z]?\d{4,})\b/i);
    if(!volMatch) return matchJournalVolumeOnly(t)?.[2] || "";
    const beforeVol = t.slice(0, volMatch.index);
    const m = beforeVol.match(/([.!?])[^.!?]*$/);
    let journal = m ? beforeVol.slice(m.index + 1) : beforeVol;
    journal = journal.trim().replace(/^['"“‘”’]+\s*/, '');
    return journal;
  }

  function checkJournalTitleCase(title){
    // APA title case keeps short articles, conjunctions and prepositions lowercase.
    // Mixed-case names such as eLife and mBio retain their published spelling.
    // Verified journal spellings take precedence over mechanical title casing.
    // Source: https://tewtjournal.org/ (publisher uses lowercase "with").
    const publishedTitles = new Map([
      ['teaching english with technology', 'Teaching English with Technology']
    ]);
    const publishedTitle = publishedTitles.get(normalizeSpace(title).toLowerCase());
    const publishedWords = publishedTitle?.match(/[A-Za-z]+(?:['’][A-Za-z]+)*/g) || [];
    const minor = new Set('a an and as at but by en for if in nor of on or per the to up via vs yet so off out'.split(' '));
    const words = [...title.matchAll(/[A-Za-z]+(?:['’][A-Za-z]+)*/g)];
    const lowercase = words.filter((word, index) => {
      const value = word[0];
      if (value === publishedWords[index]) return false;
      const afterColon = index > 0 && /[:：]\s*$/.test(title.slice(words[index - 1].index + words[index - 1][0].length, word.index));
      return /^[a-z]/.test(value) && !/[A-Z]/.test(value) &&
        (index === 0 || afterColon || !minor.has(value.toLowerCase()));
    });
    // A lowercase fragment after a hyphen may come from PDF line wrapping
    // (Amer- ican). Keep the source spelling and ask for review rather than
    // treating that fragment as a reliably identified journal word.
    const wrapped = lowercase.filter(word => /\p{L}[-‐‑]\s*$/u.test(title.slice(0, word.index)));
    const ordinary = lowercase.filter(word => !wrapped.includes(word));
    const issues = [];
    if(ordinary.length){
      const wordsToCheck=[...new Set(ordinary.map(word => word[0]))].join('、');
      issues.push(publishedTitle
        ? issue('warn', `期刊名与已确认的官方写法「${publishedTitle}」不一致。请检查「${wordsToCheck}」。`, '大小写：期刊名')
        : { ...issue('warn', `期刊名大小写待核对：尚未核实官方刊名写法，「${wordsToCheck}」与通常的 Title Case 惯例不同，也可能是刊名的特殊拼写；请对照官方刊名确认。`, '大小写：期刊名'), confidence:'low' });
    }
    if(wrapped.length) issues.push({
      ...issue('warn', `低置信度：期刊名中的「${[...new Set(wrapped.map(word => word[0]))].join('、')}」可能是 PDF 换行连字符产生的单词片段，无法可靠判断大小写。请对照原文核对；若为排版断词，无需修改原文；若为词语本身的连字符，应保留。`, '大小写：期刊名'),
      confidence: 'low'
    });
    return issues;
  }

  function italicStateForRange(line, start, end){
    let unknown = false;
    for(let index = start; index < end; index++){
      if(!/[\p{L}\p{N}]/u.test(line.text[index])) continue;
      const state = Array.isArray(line.italicStyleRanges)
        ? line.italicStyleRanges.find(([s,e]) => s <= index && e > index)?.[2] || 'unknown'
        : overlapsItalic(line.italics, index, index + 1) ? 'italic' : 'roman';
      // A confirmed roman word is enough to reject a partly roman title.
      if(state === 'roman') return 'roman';
      if(state !== 'italic') unknown = true;
    }
    return unknown ? 'unknown' : 'italic';
  }

  function checkRequiredItalic(line, start, end, issues, message, meta, label, severity = 'bad'){
    const state = italicStateForRange(line, start, end);
    if(state === 'roman') issues.push(issue(severity, message, meta));
    else if(state === 'unknown') issues.push({ ...issue('warn', label + '的字体样式信息不足，无法可靠判断是否为斜体，请在原文中人工核对。', '斜体待核对：' + label), confidence: 'low' });
  }

  function checkJournalHeuristics(line,gi){
    const issues=[],f=apaReferenceFacts(line),source=f.source;if(!source)return issues;
    const pagesOnly=matchJournalPagesOnly(line.text);
    if(pagesOnly){
      issues.push(...checkJournalTitleCase(pagesOnly.journal));
      if(gi)checkRequiredItalic(line,...pagesOnly.range,issues,'期刊名在 APA 7 中应为斜体。','斜体：期刊名','期刊名');
      return issues;
    }
    const m=source.text.match(/^(.+?),\s*(\d{1,4})(\s*\([^)]*\))?(?:\s*,\s*(.*?))?\.?$/);
    const onlinePeriodical=/newspaper|blog|newsletter/i.test(line.referenceType||line.publicationType||'')||/\b(?:The New York Times|The Washington Post|The Guardian|Blog)\b/.test(source.text);
    if(!m){
      if(!onlinePeriodical&&!f.publicationStatus)issues.push(apaWarning('出版信息待核对：请区分正式期刊、在线优先发表、报纸和博客；来源本来没有卷、期或页码时可以省略，不能仅凭未识别到字段补写。','卷期/页码',['9.25','9.26'],true));
      if(gi)checkRequiredItalic(line,source.range[0],source.range[0]+source.text.replace(/\.$/,'').length,issues,'连续出版物的刊名应为斜体。','斜体：期刊名','刊名');
      return issues;
    }
    const journal=m[1],volume=m[2],number=m[3]||'',locator=(m[4]||'').replace(/\.$/,'').trim();
    const journalStart=source.range[0],volumeStart=journalStart+source.text.indexOf(volume,journal.length);
    issues.push(...checkJournalTitleCase(journal));
    if(gi){
      checkRequiredItalic(line,journalStart,journalStart+journal.length,issues,'期刊名在 APA 7 中应为斜体。','斜体：期刊名','期刊名');
      checkRequiredItalic(line,volumeStart,volumeStart+volume.length,issues,'卷号（volume）在 APA 7 中应为斜体。','斜体：卷号','卷号');
      if(number){const at=volumeStart+volume.length;if(italicStateForRange(line,at,at+number.length)==='italic')issues.push(apaWarning('期号及其括号使用正体，卷号使用斜体。','斜体：期号',['9.25']));}
      if(f.title&&italicStateForRange(line,...f.title.range)==='italic')issues.push(apaWarning('期刊文章标题使用正体；期刊名和卷号使用斜体。','斜体：文章标题',['9.19','9.25']));
    }
    if(number&&/^\s+\(/.test(number))issues.push(apaWarning('卷号与期号括号之间不留空格，例如 39(3)。','卷期',['9.25']));
    if(!number&&line.issueNumber)issues.push(apaWarning('已有来源证据显示本作品有期号，应在卷号后列出期号。','卷期',['9.25']));
    if(/^Article\s+/i.test(locator)){
      if(!/^Article\s+\S/.test(locator))issues.push(apaWarning('文章编号前的 Article 首字母大写，并在后面列出编号。','文章编号',['9.27']));
    }else if(line.articleNumber||/^e\d{4,}$/i.test(locator)){
      issues.push(apaWarning('此字段可能是文章编号；确认后应在编号前写 Article，而不是将 PDF 内部页码写入参考文献。','文章编号',['9.27'],!line.articleNumber));
    }else if(/^\d{4,}$/.test(locator))issues.push(apaWarning('该数字可能是单页页码或文章编号；确认是文章编号后应加 Article，不能只按数字长度判断。','页码/文章编号',['9.25','9.27'],true));
    else if(!locator&&!onlinePeriodical&&!f.publicationStatus)issues.push(apaWarning('未可靠识别页码或文章编号；请核对来源是否实际提供这些字段。在线报纸、博客等可没有这些信息。','页码',['9.25','9.26'],true));
    return issues;
  }

  function checkBookHeuristics(line,gi,existingIssues=[]){
    const issues=[],f=apaReferenceFacts(line);if(!f.title)return issues;
    if(gi)checkRequiredItalic(line,...f.title.range,issues,'图书/报告标题在 APA 7 中通常需要斜体。','斜体：标题','图书/报告标题');
    if(/\b[A-Z][a-z]+,\s*[A-Z]{2}:|\b[A-Z][a-z]+(?:\s+[A-Z][a-z]+)?:\s+[A-Z]/.test(f.sourceText))issues.push(apaWarning('出版信息中的冒号可能表示出版地，也可能属于出版者名称；确认是出版地后再删除。APA 7 通常不列出版者所在地。','出版信息',['9.29'],true));
    issues.push(...apaSourceIdentityRules(f,line,'book'));
    return issues;
  }

  function checkDissertationHeuristics(line,gi){
    const issues=[],f=apaReferenceFacts(line),descriptor=f.tail.match(/\[([^\]]*\b(?:dissertation|thesis|ph\.?d\.?)\b[^\]]*)\]/i);if(!descriptor)return issues;
    if(gi&&f.title)checkRequiredItalic(line,...f.title.range,issues,'学位论文标题在 APA 7 参考文献中应使用斜体。','斜体：学位论文标题','学位论文标题');
    const text=descriptor[1],unpublished=/^Unpublished\b/i.test(text),after=f.tail.slice(descriptor.index+descriptor[0].length).replace(/^\s*\.\s*/,'').trim();
    if(/\bph\.?d\.?|d\.?phil\.?/i.test(text))issues.push(apaWarning('方括号中使用作品类型 Doctoral dissertation 或 Master’s thesis，而不是学位缩写 Ph.D.。','学位论文类型',['10.6']));
    if(unpublished){
      if(/,/.test(text))issues.push(apaWarning('未发表学位论文的方括号只写 Unpublished doctoral dissertation 或 Unpublished master’s thesis；授予机构放在方括号后的来源项。','学位论文类型/机构',['10.6']));
      if(!after||/^https?:/i.test(after))issues.push(apaWarning('未发表学位论文应在方括号后的来源项列授予机构；若已公开于数据库或机构库，请先核对发表状态。','学位论文类型/机构',['10.6'],true));
    }else{
      if(!/^(?:Doctoral dissertation|Master['’]s thesis)\s*,\s*\S/i.test(text))issues.push(apaWarning('数据库或机构库中的学位论文在方括号内列论文类型和授予机构，例如 [Doctoral dissertation, University Name]。','学位论文类型/机构',['10.6']));
      if(!after||/^https?:\/\//i.test(after))issues.push(apaWarning('已公开的学位论文来源项应列数据库、机构库或档案名称；请核对该作品实际发布渠道。','来源名称',['10.6'],true));
      if(/ProQuest/i.test(after)&&!/ProQuest Dissertations\s*(?:&|and)\s*Theses(?: Global)?/i.test(after))issues.push(apaWarning('ProQuest 学位论文应使用其学位论文数据库名称，而不是仅写 ProQuest。','数据库名称',['10.6']));
      if(/ProQuest/i.test(after)&&!/\(Publication No\./i.test(f.tail))issues.push(apaWarning('若数据库提供出版编号，应在题名后列 (Publication No. …)；尚未确认编号是否存在，请核对来源。','出版编号',['10.6'],true));
    }
    return issues;
  }

  function checkBookChapterHeuristics(line,gi){
    const issues=[],f=apaReferenceFacts(line),match=f.tail.match(/\bIn\s+(.+?)\s*\((Eds?\.)\),\s*/i);if(!match)return issues;
    const inStart=f.start+match.index,bookStart=inStart+match[0].length,remainder=f.raw.slice(bookStart);
    const book=apaSentenceFields(remainder,bookStart)[0];
    let title=book?.text.replace(/\s*\([^)]*(?:pp?\.|\bed\.|\bVol\.)[^)]*\)\s*\.?$/i,'').replace(/\.$/,'');
    if(gi&&f.title&&f.title.range[0]<inStart){const end=Math.min(f.title.range[1],inStart);if(italicStateForRange(line,f.title.range[0],end)==='italic')issues.push(apaWarning('书籍章节的章节标题使用正体，所在书籍的书名使用斜体。','斜体：章节标题',['9.19','9.28']));}
    if(gi&&title)checkRequiredItalic(line,bookStart,bookStart+title.length,issues,'书籍章节所在书籍的书名应为斜体。','斜体：书名','书名');
    if(gi&&italicStateForRange(line,inStart,inStart+2)==='italic')issues.push(apaWarning('In 使用正体。','斜体：In',['9.28']));
    const metadata=remainder.match(/\(([^)]*)\)/);
    if(metadata){
      const info=metadata[1];
      if(/\d+\s*[–-]\s*\d+/.test(info)&&!/\bpp\./.test(info))issues.push(apaWarning('书籍章节页码范围前使用 pp.，单页前使用 p.。','页码',['9.28']));
      const edition=info.search(/\bed\./i),volume=info.search(/\bVol\./i),pages=info.search(/\bpp?\./i);
      if(edition>=0&&volume>=0&&edition>volume||pages>=0&&(edition>pages||volume>pages))issues.push(apaWarning('同一括号中的附加信息按版次、卷次、页码的顺序列出，并用逗号分隔。','版次/卷号/页码',['9.28']));
    }
    if(/^\s*\p{Lu}[\p{L}'’-]+,\s*\p{Lu}\./u.test(match[1]))issues.push(apaWarning('来源项中的编者通常按名字缩写、姓氏排列；作者项中的姓名才使用姓氏在前的倒置形式。','编者',['9.28'],true));
    return issues;
  }

  function apaSourceIdentityRules(f,line,kind){
    const issues=[],head=f.head.replace(/\.$/,'').trim(),source=f.source?.text.replace(/\.$/,'').trim()||'';
    const key=value=>apaIdentity(value).replace(/[^\p{L}\p{N}]/gu,'');
    if(f.authorKind==='group'&&source&&key(head)===key(source))issues.push(apaWarning('作者与'+(kind==='web'?'网站名':'出版者')+'相同，应省略重复的来源名称。','重复来源',['9.24',kind==='web'?'9.33':'9.29']));
    const url=f.raw.match(/https?:\/\/\S+/i)?.[0]||'',retrieved=/\bRetrieved\s+.+?,\s*from\s+https?:/i.test(f.raw);
    const archived=line.archived===true||/\boldid=|\/web\/\d{6,}|\/permalink\//i.test(url);
    const dynamic=line.dynamicContent===true||/\b(?:population clock|twitter profile|facebook page|instagram highlight|UpToDate|Google Maps)\b/i.test(f.raw);
    if(dynamic&&!archived&&!retrieved)issues.push(apaWarning('此来源可能随时间变化且未归档；确认后应在 URL 前列 Retrieved 日期, from。','检索日期',['9.16'],line.dynamicContent!==true));
    if(retrieved&&archived)issues.push(apaWarning('该链接可能指向固定归档版本；稳定可检索的归档版本通常不需要检索日期。','检索日期',['9.16'],true));
    if(/\bRetrieved from\s+https?:/i.test(f.raw)&&!retrieved)issues.push(apaWarning('普通 DOI 或 URL 前不需要 Retrieved from；动态且未归档的作品需要检索日期时，使用完整 Retrieved 日期, from。','URL',['9.16','9.35']));
    if(kind==='web'&&line.entireWebsite===true)issues.push(apaWarning('仅整体提及网站时，在正文给出网站名和 URL，不建立具体作品的参考文献条目。','整体网站',['8.22','10.16']));
    return issues;
  }
  function checkWebHeuristics(line,gi){
    const issues=[],f=apaReferenceFacts(line);if(!f.title)return issues;
    if(gi)checkRequiredItalic(line,...f.title.range,issues,'网页标题在 APA 7 中通常需要斜体（页面标题斜体，网站名不斜体）。','斜体：网页标题','网页标题','warn');
    if(gi&&f.source&&italicStateForRange(line,...f.source.range)==='italic')issues.push(apaWarning('网站名称使用正体。','斜体：网站名',['9.33']));
    issues.push(...apaSourceIdentityRules(f,line,'web'));
    return issues;
  }

  function referenceTypeConfidence(line, type){
    const t=line.text;
    if(type.indexOf('学位论文')===0 || type.indexOf('书籍章节')===0) return 'high';
    if(type.indexOf('期刊文章')===0){
      return matchJournalPagesOnly(t) || matchJournalVolumeOnly(t) || apaReferenceFacts(line).publicationStatus ||
        /,\s*\d{1,4}\s*(?:\(\s*\d+\s*\))?\s*,\s*(?:Article\s+)?(?:\d+\s*[–-]\s*\d+|[A-Za-z]?\d+)\b/i.test(t) ? 'high' : 'low';
    }
    if(type.indexOf('图书/报告')===0){
      const titleStart=t.match(/\)\.\s+/);
      const start=titleStart?titleStart.index+titleStart[0].length:-1;
      const titleStyle=start>=0 && (line.italics||[]).some(([s,e])=>s<=start && e>start);
      return titleStyle || /\([^)]*\b(?:ed(?:ition)?\.?|vols?\.\s*\d)[^)]*\)/i.test(t) ||
        /\b(?:Press|Publishing|Publishers?|Publications)\b/i.test(t.slice(t.lastIndexOf('. ')+2)) ? 'high' : 'low';
    }
    if(type.indexOf('网页/在线资源')===0) return /\bRetrieved from\b|\bAvailable at\b|\bAccessed\b/i.test(t)?'high':'low';
    return 'low';
  }

  function lintReference(line, gi){
    const issues = [];
    if(!line.text) return { type: '空行', issues };
    // Per-range PDF evidence overrides the document-wide legacy italic flag.
    // An unrelated italic reference cannot turn this entry's unknown fonts roman.
    gi = Array.isArray(line.italicStyleRanges) || (line.styleInfoAvailable !== undefined ? line.styleInfoAvailable === true : gi);
    const type = classifyReference(line.text, line.italics);
    issues.push(...checkGeneral(line));
    issues.push(...checkReferenceAuthorFormat(line));
    const typeIssueStart=issues.length;
    if(type.indexOf('期刊文章') === 0 || type.indexOf('在线连续出版物') === 0){
      issues.push(...checkJournalHeuristics(line, gi));
    } else if(type.indexOf('学位论文') === 0){
      issues.push(...checkDissertationHeuristics(line, gi));
    } else if(type.indexOf('书籍章节') === 0){
      issues.push(...checkBookChapterHeuristics(line, gi));
    } else if(type.indexOf('图书/报告') === 0){
      issues.push(...checkBookHeuristics(line, gi, issues));
    } else if(type.indexOf('网页/在线资源') === 0){
      issues.push(...checkWebHeuristics(line, gi));
    } else {
      if(/,\s*\d+\s*\(\s*\d+\s*\),/.test(line.text)) issues.push(...checkJournalHeuristics(line, gi));
      if(/\bIn\s+.+\(Eds?\.\)/.test(line.text)) issues.push(...checkBookChapterHeuristics(line, gi));
    }
    const typeConfidence=referenceTypeConfidence(line,type);
    if(typeConfidence==='low'){
      for(let i=typeIssueStart;i<issues.length;i++){
        // A directly observed DOI spelling is independent of the inferred type.
        if(issues[i].meta==='DOI') continue;
        issues[i]={...issues[i],confidence:'low'};
      }
    }
    issues.push(...apaTitleAuxiliaryRules(line,gi));
    return { type, typeConfidence, issues };
  }

  function severityRank(sev){
    if(sev === 'bad') return 2;
    if(sev === 'warn') return 1;
    return 0;
  }
