(function(global){
  "use strict";

  const tokens=global.CitationTokens;
  const comparisonText=tokens?.comparisonText||String;
  const MIN_REFERENCE_LENGTH=8;
  // Bracket spacing and a missing space before Chinese names are typography.
  // Source types and access dates belong inside a bibliographic entry.
  function referenceMarker(text){
    const match=comparisonText(text).match(/^\[\s*(\d{1,6}|[\p{L}][\p{L}\p{N}_:.\-]{0,39})\s*\]\s*/u);
    if(!match)return null;
    if(/^(?:[JMDCRNSPZA]|EB)$/i.test(match[1])&&/^[.．。]/.test(comparisonText(text).slice(match[0].length)))return null;
    return match;
  }
  const DATE_VALUE=tokens?.DATE?"(?:"+tokens.DATE+")":"(?:(?:1[5-9]\\d{2}|20\\d{2}|21\\d{2})[a-z]?|in\\s+press|n\\.\\s*d\\.)";
  const REFERENCE_DATE=tokens?.DATE_WITH_PAIR||DATE_VALUE+"(?:\\s*/\\s*(?:1[5-9]\\d{2}|20\\d{2}|21\\d{2})[a-z]?|\\s*[\\[［]\\s*(?:1[5-9]\\d{2}|20\\d{2}|21\\d{2})[a-z]?\\s*[\\]］]|\\s*[-–—]\\s*(?:1[5-9]\\d{2}|20\\d{2}|21\\d{2})[a-z]?)?";
  const HAN_NAME='(?:[\\p{Script=Han}]\\s*){1,3}[\\p{Script=Han}]';
  const HAN_ORGANIZATION='[\\p{Script=Han}]{1,76}(?:委员会|办公厅|国务院|研究院|大学|学会|协会|研究所|中心|教育部|规划司|管理司|教育厅|教育局)';
  const HAN_AUTHOR='(?:'+HAN_ORGANIZATION+'|'+HAN_NAME+')';
  const HAN_AUTHOR_LIST=HAN_AUTHOR+'(?:\\s*[、,，]\\s*'+HAN_AUTHOR+'){0,12}(?:\\s*等(?:人)?)?';
  const HAN_AUTHOR_DATE_RE=new RegExp('(^|\\s|(?<=。))('+HAN_AUTHOR_LIST+'(?:\\s*[.．。,，]\\s*[（(]?\\s*|\\s*[（(]\\s*|\\s+)'+REFERENCE_DATE+'(?=[\\s)）,，.．。;；:：]|$))','gu');
  const HAN_LAYOUT_HEADER_RE=new RegExp('^'+HAN_AUTHOR_LIST+'(?:\\s*[.．。]|(?:\\s*[,，]\\s*[（(]?\\s*|\\s*[（(]\\s*|\\s+)'+REFERENCE_DATE+'\\s*[)）]?\\s*[.．。,，]\\s*\\p{Script=Han})','u');
  // Match PDF accent glyphs inside names without rewriting source offsets.
  const SPACING_ACCENT="(?:[\u0013\u0014€ˇ´ˊˋ¸˛¨ˆ˚˜`^~˘˙˝¯ˉ˚]|\\p{M})";
  const NAME_CHAR="[\\p{L}\\p{M}'’\\u0013ˇ´ˊˋ¸˛¨ˆ˚˜`^~˘˙˝¯ˉ˚\\p{Pd}]";
  const NAME_TAIL="(?:"+NAME_CHAR+"|\\s*"+SPACING_ACCENT+"\\s*(?=\\p{L}))*";
  const SURNAME_WORD="\\p{Lu}"+NAME_TAIL+"(?:(?<=\\p{M})\\s+\\p{Ll}"+NAME_TAIL+")?";
  const PARTICLE=tokens?.PARTICLE||"(?:de|van|von|der|den|dem|ter|ten|la|du|des|del|da|dos|y)";
  const SURNAME="(?:"+SURNAME_WORD+"|"+PARTICLE+")(?:\\s+(?:"+SURNAME_WORD+"|"+PARTICLE+")){0,5}";
  const INITIAL="\\p{Lu}\\p{M}*\\.";
  // Given-name particles and hyphenated components can use lowercase initials.
  // The first initial stays uppercase, so prose does not become an author header.
  const NEXT_INITIAL="[\\p{Lu}\\p{Ll}]\\p{M}*\\.";
  const INITIALS=INITIAL+"(?:\\s*(?:\\p{Pd}\\s*)?"+NEXT_INITIAL+"|\\s+(?:de|van|von|der|del|da)\\s+"+INITIAL+"){0,5}";
  // Parenthesized given names belong to the preceding inverted author, so
  // a coauthor after "Zhang, Y. (Olivia), &" cannot start another entry.
  // Keep this name-only grammar aligned with consistency-engine.
  const GIVEN_NAME_ANNOTATION=String.raw`\(\s*(?![Ee](?:ds?|ditors?)\.?\s*\))\p{Lu}[\p{L}\p{M}'’\p{Pd}]{1,40}(?:\s+\p{Lu}[\p{L}\p{M}'’\p{Pd}]{1,40}){0,3}\s*\)`;
  const GIVEN_NAME_SUFFIX='(?:\\s*'+GIVEN_NAME_ANNOTATION+'[.]?)?\\s*';
  const AUTHOR=SURNAME+"\\s*,\\s*"+INITIALS+GIVEN_NAME_SUFFIX;
  const CHINESE_AUTHOR_START_RE=/^(?:[\p{Script=Han}]{2,4}|[\p{Script=Han}]{0,24}(?:委员会|办公厅|教育部|国务院|大学|研究院))(?:\s*[、,，]\s*(?:[\p{Script=Han}]{2,4}|[\p{Script=Han}]{0,24}(?:委员会|办公厅|教育部|国务院|大学|研究院))){0,12}\s*[.．。]/u;
  const AUTHOR_START_RE=new RegExp("^"+AUTHOR,"u");
  // 支持后续作者的两种姓名顺序、跨行作者名单、编辑者与非数字日期。
  const JOIN=tokens?.JOIN||'(?:and|&)';
  const ETAL=tokens?.ETAL||'et\\s+al\\.?';
  const AUTHOR_SEPARATOR="(?:,\\s*(?:"+JOIN+"\\s*|(?:\\.\\s*){3}(?:&\\s*)?|…\\s*(?:&\\s*)?)?|"+JOIN+"\\s*|(?:\\.\\s*){3}(?:&\\s*)?|…\\s*(?:&\\s*)?)";
  // Bibliographies may print full given names or undotted initials. Require
  // the complete name list to reach its date before accepting these forms.
  const GIVEN_WORD="\\p{Lu}[\\p{L}\\p{M}'’\\u0013ˇ´ˊˋ¸˛¨ˆ˚˜`^~˘˙˝¯ˉ˚\\p{Pd}]{0,40}";
  const FULL_GIVEN=GIVEN_WORD+"(?:\\s+"+GIVEN_WORD+"){0,3}";
  const CHINESE_NAME_ALIAS="[（(]\\s*[\\p{Script=Han}\\s]{2,24}\\s*[)）]\\.?\\s*";
  const FULL_INVERTED=SURNAME+"\\s*,\\s*"+FULL_GIVEN+"\\s*(?:"+CHINESE_NAME_ALIAS+")?";
  const FULL_UNCOMMAED=SURNAME+"\\s+"+FULL_GIVEN+"\\s*";
  // Some embedded fonts extract capital initials as lowercase (e.g. V -> v).
  // Accept those dotted initials only in a complete author list reaching a date.
  const DATE_INITIALS=INITIALS.replace(INITIAL,NEXT_INITIAL);
  const DATE_AUTHOR=SURNAME+"\\s*,\\s*"+DATE_INITIALS+GIVEN_NAME_SUFFIX;
  const DATE_FORWARD_AUTHOR=DATE_INITIALS+"\\s+"+SURNAME+"\\.?\\s*";
  const FORWARD_START_RE=new RegExp('^'+DATE_FORWARD_AUTHOR+'(?=[,;&]|\\band\\b|[“"]|$)','u');
  const FORWARD_TITLE_RE=new RegExp('^'+DATE_FORWARD_AUTHOR+'(?:'+AUTHOR_SEPARATOR+'(?:'+DATE_FORWARD_AUTHOR+'|'+DATE_AUTHOR+'))*[,.;]\\s*(?:[“"]|\\p{Lu})','u');
  // Align with consistency-engine's reference-only initials-last grammar.
  const LAST_INITIALS="\\p{Lu}\\p{M}*\\.?(?:\\s*(?:\\p{Pd}\\s*)?\\p{Lu}\\p{M}*\\.?){0,4}";
  const LAST_AUTHOR=SURNAME+"\\s+"+LAST_INITIALS+"\\s*";
  const LAST_AUTHOR_START_RE=new RegExp('^'+LAST_AUTHOR+'(?=[,;&]|\\band\\b|$)','u');
  const HEADER_AUTHOR="(?:"+DATE_AUTHOR+"|"+DATE_FORWARD_AUTHOR+"|"+LAST_AUTHOR+"|"+FULL_INVERTED+"|"+FULL_UNCOMMAED+")";
  // Abbreviated bibliographic lists end with et al., sometimes on the line
  // before the date. It completes the header rather than leaving it unfinished.
  const AUTHOR_HEADER="(?:"+DATE_AUTHOR+"|"+LAST_AUTHOR+"|"+FULL_INVERTED+")"+"(?:"+AUTHOR_SEPARATOR+HEADER_AUTHOR+")*(?:,?\\s+"+ETAL+")?";
  const DATE_SUFFIX="(?:\\(\\s*(?:Eds?|editors?)\\.\\s*\\)\\.?\\s*)?(?:\\(\\s*"+REFERENCE_DATE+"(?:\\s*,\\s*[^()]{1,60})?\\s*\\)|"+REFERENCE_DATE+"(?=\\s|[.,]))";
  const AUTHOR_DATE_RE=new RegExp("(^|\\s)("+AUTHOR_HEADER+"\\s*"+DATE_SUFFIX+")","gu");

  // 完整作者名单只产生一个起点，避免把 Barnett 等合作者拆成新文献。
  function referenceStartOffsets(text=""){
    const source=comparisonText(text),offsets=[];
    AUTHOR_DATE_RE.lastIndex=0;
    let match;
    while((match=AUTHOR_DATE_RE.exec(source)))offsets.push(match.index+match[1].length);
    HAN_AUTHOR_DATE_RE.lastIndex=0;
    while((match=HAN_AUTHOR_DATE_RE.exec(source)))offsets.push(match.index+match[1].length);
    // Initials-first entries can put publication dates after the title/journal.
    // Only a completed preceding entry can separate authors on the same row.
    for(const candidate of source.matchAll(/(?:^|\n|(?<=[.。])\s+)(?=\p{Lu}\.)/gu)){
      const offset=candidate.index+candidate[0].length,tail=source.slice(offset);
      if(FORWARD_TITLE_RE.test(tail)&&hasPublicationDate(tail)&&(offset===0||source[candidate.index]==='\n'||hasPublicationDate(source.slice(0,offset))))offsets.push(offset);
    }
    // A recognized coauthor/year suffix is not a new entry when the leading
    // author list is still unfinished. Keep its first author, even if a later
    // abbreviation is outside the header grammar.
    if(offsets[0]>0) {
      const prefix=source.slice(0,offsets[0]);
      if((AUTHOR_START_RE.test(source)||LAST_AUTHOR_START_RE.test(source)) && /(?:,|&|\band)\s*$/i.test(prefix) && !new RegExp(DATE_VALUE,'i').test(prefix))offsets[0]=0;
    }
    // Keep a leading bibliography marker attached to the author header.
    if(offsets[0]>0&&!referenceMarker(source.slice(offsets[0]))&&/^\s*(?:\[[\p{L}\p{N}_:.\-]+\]|\d{1,6}[.)])\s*$/u.test(source.slice(0,offsets[0])))offsets[0]=0;
    const markers=/(^|\s)(\[\s*(?:\d{1,6}|[\p{L}][\p{L}\p{N}_:.\-]{1,39})\s*\]\s*(?=\p{L}))/gu;
    while((match=markers.exec(source))){const offset=match.index+match[1].length;if(referenceMarker(source.slice(offset)))offsets.push(offset);}
    // Flattened PDF lines may finish one entry and begin an unfinished author
    // list. Its publication year can be in the next column or on the next page.
    // Require a completed DOI/URL or page range, rather than cutting coauthors.
    const completed=/(?:https?:\/\/\S+|doi:\S+|\b\d+\s*[–—-]\s*\d+\.)\s+/gi;
    while((match=completed.exec(source))){
      const offset=completed.lastIndex,tail=source.slice(offset);
      const institution=/^[\p{Lu}][\p{L}\p{M}'’\p{Pd}]+(?:\s+[\p{L}\p{M}'’\p{Pd}]+){0,16}\s*[,，]/u.exec(tail)?.[0]||'';
      if(hasPublicationDate(source.slice(0,match.index)) &&
        (AUTHOR_START_RE.test(tail)||/\b(?:academ(?:y|ies)|akademie|universit(?:y|ies)|association|federation|council|committee|commission|institute|organization|organisation|ministry)\b/i.test(institution)))offsets.push(offset);
    }
    return [...new Set(offsets)].sort((a,b)=>a-b);
  }
  // 卷号可能单独换行成“49. https://doi.org/...”，它是上一条文献的
  // 延续，不能据此把整份作者—年份列表切换成编号列表。
  const NUMBERED_REFERENCE_RE=/^[ \t]*\d{1,3}[.)]\s+(?!https?:\/\/|doi\b|10\.\d{4,9}\/)(?=\S)/i;
  const REFERENCE_HEADING_RE=/^[ \t#*0-9.)\-–—]*(?:references?|reference\s+list|works\s+cited|works\s+consulted|sources?|bibliograph(?:y|ies)|literature\s+cited|参考文献|参考资料)[ \t.:：·•0-9\-–—]*$/i;

  function normalizeBreaks(text=""){
    return String(text)
      .replace(/\r\n?/g,"\n")
      .replace(/([\p{L}\p{N}])-\n([\p{L}\p{N}])/gu,"$1-$2");
  }

  function hasPublicationDate(text=""){
    // Completing an entry must not depend on recognizing every name/suffix in
    // its author list. Ignore link paths so DOI years cannot complete a header.
    let header=comparisonText(text);
    for(const [start,end]of tokens?.linkRanges(header)||[])header=header.slice(0,start)+' '.repeat(end-start)+header.slice(end);
    // Layout grouping uses date tokens, not an APA author/date grammar. A
    // full-width comma/stop/parenthesis is the same boundary as its ASCII
    // counterpart; rejecting it can merge an entire Chinese bibliography.
    return new RegExp('(?:^|[\\s(（,，.．。;；])'+REFERENCE_DATE+'(?=[\\s(（[［)）\\]］,，.．。;；:：]|$)','i').test(header);
  }

  // A source can have a named organization instead of a personal author.
  // This checks a printed name/date boundary, not a dictionary of institutions.
  function namedSourceStart(text=""){
    const match=comparisonText(text).match(new RegExp('^([^.!?\\n]{2,260})[.．。]\\s*[（(]?\\s*'+REFERENCE_DATE+'(?=[\\s).．。,，;；:：）]|$)','iu'));
    if(!match)return false;
    const name=match[1].replace(/\s*[（(][A-Z](?=[A-Za-z0-9.&-]*[A-Z])[A-Za-z0-9.&-]{1,20}[)）]$/u,'');
    const words=name.split(/[\s,，&]+/u).filter(Boolean);
    return words.length>0&&words.length<=32&&/^[\p{Lu}\p{Script=Han}]/u.test(words[0])&&
      words.every(word=>/^[\p{Lu}\p{Script=Han}]/u.test(word)||/^(?:a|an|the|and|for|of|in|on|to|at|de|del|la|van|von)$/u.test(word));
  }

  function sourceEvidence(text=""){
    const value=comparisonText(text).trim(),date=hasPublicationDate(value);
    const start=isLikelyReferenceStart(value);
    // A year mentioned in prose is insufficient. Source detail must accompany
    // an independently recognized header or a printed name/date boundary.
    const detail=/https?:|doi\s*:|\b10\.\d{4,9}\/|\d+\s*[–—-]\s*\d+|\[[JMDCRNSP](?:\/OL)?\]|[“"][^”"]+[”"]/i.test(value)||value.split(/[.。]\s+/).length>=3;
    return {date,start,strong:date&&start&&detail};
  }

  // A completed author/title/source structure can lack a publication date.
  // Keep it distinct from an unfinished author list; missing dates are checked
  // later and must never make the next complete entry part of this one.
  function undatedReferenceStart(text=""){
    if(hasPublicationDate(text))return false;
    const header=comparisonText(text).match(new RegExp('^(?:'+AUTHOR+'(?:'+AUTHOR_SEPARATOR+AUTHOR+')*|'+CHINESE_AUTHOR_START_RE.source.slice(1)+')','u'));
    if(!header)return false;
    const tail=comparisonText(text).slice(header[0].length).replace(/^[.．。\s]+/u,'');
    return /^[\p{Lu}\p{Script=Han}]/u.test(tail)&&tail.length>=12&&
      (/https?:|doi\s*:|\b10\.\d{4,9}\/|\b\d+\s*[–—-]\s*\d+/i.test(tail)||
       /[.。]\s*[^.。]{3,}[.。]?$/.test(tail));
  }

  function isLikelyReferenceStart(line=""){
    const text=comparisonText(line).trim();
    if(!text)return false;
    // A publisher/year tail can wrap even without a visible indent. Its date
    // completes the preceding source; it does not supply a new author field.
    if(publicationTail(text))return false;
    if(undatedReferenceStart(text))return true;
    if(referenceStartOffsets(text)[0]===0)return true;
    if(namedSourceStart(text))return true;
    // A short Chinese title continuation can resemble a person's name. Require
    // a publication date or a document-type marker before starting a new entry.
    if(CHINESE_AUTHOR_START_RE.test(text)&&(/(?:1[5-9]\d{2}|20\d{2}|21\d{2})/.test(text)||/\[[JMDCRNSP](?:\/OL)?\]/i.test(text)))return true;
    if(referenceMarker(text)||NUMBERED_REFERENCE_RE.test(text))return true;
    // DOI 和 URL 路径中的四位数字不是作者后的出版年份。
    // 例如“System, 109. doi:10.1016/j.system.2022.102870”是期刊续行。
    if(!hasPublicationDate(text))return false;
    return FORWARD_TITLE_RE.test(text) || AUTHOR_START_RE.test(text) || /^(?:[A-Z\p{Lu}][\p{L}\p{M}'’.\p{Pd}]+(?:\s+[A-Z\p{Lu}][\p{L}\p{M}'’.\p{Pd}]+){0,5}\s*,\s*[\p{Lu}][\p{L}\p{M}'’\p{Pd}]+|[A-Z\p{Lu}][\p{L}\p{M}'’.\p{Pd}]+\s+(?:[A-Z]\.?\s*){1,4}(?:,|\s)|[^.!?\n]{2,120}\.\s*\((?:1[5-9]\d{2}|20\d{2}|21\d{2})|[\p{Script=Han}]{2,}(?:[，,、]|\s))/u.test(text);
  }

  function publicationTail(text=''){
    return new RegExp('^[^.!?。\\n]{0,100}(?:出版社|出版公司|出版集团|University\\s+Press|Publishing|Verlag|Press)\\s*[,，.．。:：]\\s*[（(]?\\s*'+REFERENCE_DATE+'\\s*[)）]?[.．。]?\\s*$','iu').test(comparisonText(text));
  }

  // A normalized comparison view, never a rewritten source string. Every
  // variant maps each compared character back to the original offset.
  function headingVariants(line){
    return tokens?.headingView?.(line)?.variants||[{text:String(line||'').trim(),offsets:[]}];
  }

  function referenceHeadingMatch(line=""){
    if(tokens?.referenceHeading)return tokens.referenceHeading(line);
    const source=String(line||''),view=tokens?.headingView?.(source)||{text:source.trim(),range:[0,source.length],variants:[{text:source.trim(),offsets:[],compacted:false}]};
    for(const variant of view.variants){
      const text=variant.text;
      if(text.length>80||!REFERENCE_HEADING_RE.test(text))continue;
      const offsets=variant.offsets;
      return {view,variant,text,compacted:variant.compacted,range:offsets.length?[offsets[0],offsets[offsets.length-1]+1]:view.range};
    }
    return null;
  }

  function isReferenceHeading(line=""){
    const text = String(line || "").trim();
    const runtime=global.CitationRuleRuntime;
    // A custom rule owns its heading keywords. Only the apa7 built-in uses the
    // shared vocabulary; normalized variants are still offered to custom rules
    // so letter-spaced titles are not lost.
    if(runtime&&runtime.activeID&&runtime.activeID!=='apa7')return headingVariants(line).some(variant=>runtime.isHeading(variant.text.trim()))||Boolean(runtime.isHeading(text));
    return Boolean(referenceHeadingMatch(line));
  }

  function isReferenceHeadingCandidate(line=""){
    for(const variant of headingVariants(line)){
      const text=variant.text.trim();
      if(text.length>80||!/\breferences?\b|参考文献/i.test(text))continue;
      if(isLikelyReferenceStart(text.replace(/^\d+[.)]\s*/,'')))continue;
      if(/(?:1[5-9]\d{2}|20\d{2}|21\d{2})/.test(text))continue;
      if(/[。！？!?;；]/.test(text))continue;
      if(/\b(?:are|were|is|was|include|included|refer|see)\b|(?:本文|上述|详见|参见|参考文献(?:中|的|所|有|如下所))/i.test(text))continue;
      return true;
    }
    return false;
  }

  function hasFollowingReference(items,index,getText){
    // A table column label or a wrapped prose word has no section eligibility.
    // Check its physical neighbors before allowing later author/year text to
    // lend evidence to it (the same ordering used by the original Wn/Kj path).
    const line=items[index],r=lineGeometry(line),raw=String(getText(line)||'').trim();
    const cell=line?.tablePath?.findLast(p=>p.type==='cell'),tableRow=line?.tablePath?.findLast(p=>p.type==='row');
    if(cell&&tableRow){
      const otherCells=items.filter(item=>item?.tablePath?.some(p=>p.type==='row'&&p.path===tableRow.path)&&item.tablePath.findLast(p=>p.type==='cell')?.path!==cell.path);
      const localList=items.slice(index+1).some(item=>item?.tablePath?.findLast(p=>p.type==='cell')?.path===cell.path&&sourceEvidence(getText(item)).strong);
      if(!localList&&otherCells.some(item=>{const text=String(getText(item)||'').trim();return text&&text.length<100&&!isLikelyReferenceStart(text)&&!hasPublicationDate(text);}))return false;
    }
    const previousFragment=items[index-1];
    if(line?.paragraphID&&line.paragraphID===previousFragment?.paragraphID&&raw===raw.toLowerCase()&&!/[.!?。！？:]$/.test(String(getText(previousFragment)||'').trim()))return false;
    if(r){
      const peers=items.filter((item,i)=>{const p=lineGeometry(item);return i!==index&&p&&item.page===line.page&&Math.abs(p.y-r.y)<r.height*.65&&Math.abs(p.x-r.x)>r.height*2&&String(getText(item)||'').trim().length<100;});
      if(peers.length>=2)return false;
      const previous=items[index-1],p=lineGeometry(previous),before=previous?String(getText(previous)||'').trim():'';
      if(raw===raw.toLowerCase()&&p&&previous.page===line.page&&p.y>r.y&&p.y-r.y<r.height*1.6&&Math.abs(p.x-r.x)<r.height*3&&!/[.!?。！？:]$/.test(before))return false;
    }
    const following=[],followingItems=[];
    for(let i=index+1;i<items.length&&following.length<32;i++){
      const text=String(getText(items[i])||"").trim();
      if(isReferenceHeading(text)||isReferenceEndHeading(text)||postReferenceNoticeStart(items,i,getText))break;
      following.push(text);followingItems.push(items[i]);
    }
    if(referenceHeadingMatch(raw)?.evidence==='scholar-alias'){
      // The original title table also contains OCR mistakes and publisher
      // sentences. They need a nearby run of independently structured entries,
      // rather than one familiar word or a date somewhere later in the text.
      const entries=groupReferenceLines(following,text=>text).map(group=>group.join(' '));
      return entries.filter(source=>sourceEvidence(source).strong).length>=2&&following.slice(0,4).some(text=>sourceEvidence(text).strong||referenceStartOffsets(text)[0]===0);
    }
    // Try each local start. An unreadable first entry must not hide the second
    // one; a wrapped author header may still require a few following rows.
    const textualSupport=following.some((text,i)=>{
      const header=text.replace(/^[*†‡∗]\s*/u,'');
      if(referenceStartOffsets(header)[0]===0||namedSourceStart(header)||CHINESE_AUTHOR_START_RE.test(header)||/^\s*(?:\[[^\]]+\]|\d+[.)])\s+/.test(header))return true;
      if(!text||/^https?:|^doi\s*:/i.test(text))return false;
      const tail=[];
      for(let j=i;j<Math.min(i+8,following.length);j++){
        if(j>i&&isLikelyReferenceStart(following[j]))break;
        tail.push(following[j]);
        if(sourceEvidence(tail.join(' ')).strong)return true;
      }
      return false;
    });
    if(textualSupport)return true;
    // A maintained bibliography heading plus a repeated local entry pattern
    // can confirm the region even when every author/date field is unfamiliar.
    // OCR aliases and table/prose labels have already failed stricter gates.
    if(!isReferenceHeading(raw))return false;
    const layouts=referenceLineLayouts(followingItems),groups=groupReferenceLines(followingItems,getText);
    const patterned=layouts.filter(layout=>layout?.hanging&&layout.patternSupport).length>=6&&groups.length>=3;
    const sourceDetails=group=>/(?:https?:|doi\s*:|\[[JMDCRNSP](?:\/OL)?\])/iu.test(group.map(getText).join(' '));
    if(patterned&&groups.filter(sourceDetails).length>=2)return true;
    const styled=followingItems.filter(item=>item?.paragraphID&&item.wordLayout?.textIndent<0&&/bibliograph|reference|参考/i.test(item.wordLayout.styleName||''));
    return new Set(styled.map(item=>item.paragraphID)).size>=3;
  }

  function isReferenceEndHeading(line=""){
    const text=comparisonText(line).replace(/\s+/g," ").trim();
    if(!text||text.length>90)return false;
    if(global.CitationRuleRuntime?.isEndHeading(text)) return true;
    // Independent author-information headings start post-reference material.
    // Match the whole heading, so mentions in titles or prose do not end a list.
    if(/^(?:\d+[.)]\s*)?(?:about\s+(?:the\s+)?authors?|notes\s+on\s+(?:the\s+)?contributors?|author\s+(?:biograph(?:y|ies)|bios?|information)|biographical\s+notes|作者简介|作者介绍|作者信息|作者简历)\s*[.:：]?$/i.test(text))return true;
    if(/^(?:收稿日期|修回日期|接受日期|录用日期|通讯作者|通信作者|corresponding author)\s*[:：]/i.test(text))return true;
    // 附录编号后可直接接标题，如“Appendix A Interview protocol”。
    if(/^(?:\d+[.)]\s*)?(?:appendix|appendices|appendixes)(?:\s+(?:[A-Z]|\d+|[IVX]+)(?:\s+[^.!?]{1,60})?)?(?:\s*[:.\-–—]\s*[^.!?]{1,60})?$/i.test(text))return true;
    return /^(?:\d+[.)]\s*)?附录(?:\s*[A-Z0-9IVX一二三四五六七八九十]+(?:\s+[^。！？]{1,60})?)?(?:\s*[:：.\-–—]\s*[^。！？]{1,60})?$/.test(text);
  }

  // Independently maintained heading families, rather than a publisher/brand
  // blacklist. Whole headings may terminate a bibliography; inline headings
  // also require a statement appropriate to that family. Source text is intact.
  const NOTICE_PROFILES=[
    {kind:'publisher',heading:/^publisher(?:['’ʼ＇]s|s|\s+s)?\s+(?:note|disclaimer)|^disclaimer\s+publisher(?:['’ʼ＇]s|s|\s+s)?\s+note|^出版(?:商|者)(?:声明|说明)/i,
      statement:/\b(?:remain|stay)s?\s+neutral\b.{0,120}\bjurisdictional\s+claims\b|\b(?:statements?|opinions?|data)\b.{0,160}\b(?:solely|exclusively)\b.{0,100}\b(?:authors?|contributors?)\b|\b(?:publishers?|editors?|journal)\b.{0,120}\b(?:disclaims?|not\s+(?:responsible|liable)|no\s+(?:responsibility|liability))\b/i},
    {kind:'interests',heading:/^(?:declarations?\s+of\s+(?:competing\s+)?(?:financial\s+)?interests?|conflicts?\s+of\s+interests?(?:\s+(?:statement|disclosure))?|competing\s+(?:financial\s+)?interests?(?:\s+statement)?|利益冲突(?:声明)?|竞争性利益声明)/i,
      statement:/\b(?:authors?|we|researchers?)\b.{0,100}\b(?:declare|report|have|has)\b.{0,100}\b(?:conflicts?|competing|interests?)\b|\b(?:no|none|nothing)\b.{0,60}\b(?:conflicts?|competing|disclose)\b|(?:作者|我们).{0,40}(?:声明|不存在|没有).{0,40}(?:利益|冲突)/i},
    {kind:'funding',heading:/^(?:funding(?:\s+(?:statement|declaration|information|sources?|support))?|financial\s+support(?:\s+and\s+sponsorship)?|role\s+of\s+(?:the\s+)?fund(?:ing\s+sources?|ers?)|资金支持|基金项目|资助(?:信息|声明)?)/i,
      statement:/\b(?:this\s+(?:work|research|study)|the\s+(?:work|research|study|authors?)|we)\b.{0,120}\b(?:funded|supported|received|no\s+funding)\b|\b(?:no|not|without)\b.{0,40}\b(?:funding|financial\s+support)\b|(?:本研究|本文|本工作).{0,100}(?:资助|支持|系.{0,40}(?:基金|项目))/i},
    {kind:'contributions',heading:/^(?:(?:credit\s+)?authorship\s+contribution\s+statement|authors?(?:['’]s|s['’]|\s+s)?\s+contributions?(?:\s+statement)?|credit\s+(?:statement|authorship)|contributorship\s+statement|作者贡献(?:声明)?)/i,
      statement:/\b(?:conceptualization|methodology|formal\s+analysis|investigation|writing\s*[–—-]?\s*(?:original\s+draft|review)|all\s+authors?\s+(?:contributed|read|approved))\b|(?:概念化|研究设计|方法设计|论文撰写|所有作者)/i},
    {kind:'availability',heading:/^(?:(?:data\s+and\s+code|code\s+and\s+data|data|code|software|artifact|materials?)\s+(?:availability|accessibility|access)(?:\s+statement)?|availability\s+of\s+(?:data\s+and\s+materials|data|materials)|data\s+sharing(?:\s+statement)?|数据(?:与代码)?(?:可用性|可获取性|可得性|共享)(?:声明)?|代码可用性(?:声明)?)/i,
      statement:/\b(?:data|datasets?|code|software|materials?)\b.{0,140}\b(?:available|accessed|deposited|provided|shared|included|upon\s+request|not\s+applicable)\b|\bnot\s+applicable\b|(?:数据|代码|材料).{0,60}(?:获取|提供|公开|可用|共享|不适用)/i},
    {kind:'ethics',heading:/^(?:(?:ethical|ethics)\s+(?:approval|statement|declarations?|clearance)(?:\s+and\s+(?:informed\s+)?consent\s+to\s+participate)?|research\s+ethics\s+approval|(?:irb|iacuc)\s+approval|伦理(?:审批|批准|声明)|研究伦理声明)/i,
      statement:/\b(?:this\s+(?:study|research)|the\s+(?:study|research|protocol)|approval)\b.{0,140}\b(?:approved|obtained|waived|committee|board|not\s+required)\b|\bnot\s+applicable\b|(?:研究|伦理).{0,50}(?:批准|审批|豁免|不适用)/i},
    {kind:'consent',heading:/^(?:(?:informed\s+|patient\s+)?consent(?:\s+(?:to\s+participate|for\s+publication|statement))?|知情同意(?:声明)?|发表同意(?:声明)?)/i,
      statement:/\b(?:consent|permission)\b.{0,120}\b(?:obtained|provided|waived|written|participants?|patients?|not\s+required)\b|\bnot\s+applicable\b|(?:同意|许可).{0,50}(?:获得|取得|豁免|不适用)/i},
    {kind:'acknowledgements',heading:/^(?:acknowledg(?:e)?ments?|致谢|鸣谢)/i,
      statement:/\b(?:we|authors?)\b.{0,100}\b(?:thank|grateful|acknowledge)\b|(?:感谢|致以谢意)/i},
    {kind:'disclosures',heading:/^(?:disclosure\s+statements?|financial\s+disclosures?|transparency\s+(?:statements?|declarations?)|responsibility\s+statement|guarantor(?:['’]s)?\s+statement|披露声明|透明度声明)/i,
      statement:/\b(?:authors?|we)\b.{0,100}\b(?:declare|disclose|report|affirm|confirm)\b|\bno\b.{0,60}\b(?:conflicts?|disclosures?|interests?)\b/i},
    {kind:'ai',heading:/^(?:declaration\s+of\s+generative\s+ai(?:\s+and\s+ai[ -]assisted\s+technologies)?(?:\s+in\s+(?:the\s+writing\s+process|scientific\s+writing))?|(?:generative\s+ai|ai[ -]assisted\s+writing)\s+(?:use\s+)?statement|人工智能使用声明|生成式人工智能使用声明)/i,
      statement:/\b(?:authors?|we)\b.{0,140}\b(?:used|use|reviewed|edited|did\s+not)\b|\bduring\s+the\s+preparation\b|(?:作者|我们).{0,50}(?:使用|审核|未使用)/i},
    {kind:'copyright',heading:/^(?:copyright\s+(?:statement|notice)|open\s+access(?:\s+statement)?|licen[cs]e\s+(?:statement|for\s+publication(?:\s+statement)?)|版权声明|开放获取(?:声明)?)/i,
      statement:/\b(?:this\s+(?:article|work)|the\s+(?:article|work|authors?))\b.{0,120}\b(?:licensed|distributed|copyright|creative\s+commons)\b|\bcreative\s+commons\s+attribution\b|(?:本文|本作品).{0,40}(?:许可|版权|授权)/i},
    {kind:'declarations',heading:/^(?:declarations?(?:\s+section)?|声明)/i,
      statement:/\b(?:authors?|we)\b.{0,100}\b(?:declare|disclose|report|confirm)\b|\bnot\s+applicable\b/i},
    {kind:'author-information',heading:/^(?:authors?\s+(?:information|details|affiliations|biograph(?:y|ies)|bios?|bionotes?)|about\s+(?:the\s+)?authors?|notes\s+on\s+(?:the\s+)?contributors?|biographical\s+notes|作者(?:简介|介绍|信息|简历))/i,
      statement:/\b(?:is|was)\s+(?:an?\s+)?(?:(?:senior|assistant|associate|full|emeritus)\s+)*(?:professor|lecturer|researcher|doctoral|ph\.?d)|(?:大学|学院|研究院).{0,60}(?:教授|研究员|讲师|博士|硕士|研究生)/i},
    {kind:'supplement',heading:/^(?:supplementary\s+(?:information|materials?|data)|supporting\s+information|electronic\s+supplementary\s+material|abbreviations|缩略语|补充(?:信息|材料|数据))/i,
      statement:/\b(?:supplementary|supporting|additional)\s+(?:information|materials?|data|files?)\b.{0,100}\b(?:available|found|provided|included)\b/i},
    {kind:'disclaimer',heading:/^disclaimers?(?:\s+statement)?|^免责声明/i,
      statement:/\b(?:views?|opinions?|statements?)\b.{0,120}\b(?:authors?|not\s+necessarily|do\s+not\s+reflect)\b|\b(?:publishers?|editors?)\b.{0,100}\b(?:disclaim|responsibility|liability)\b/i},
    // A citation instruction is not a declaration and never a reference
    // entry. It is accepted only with a complete citation statement nearby.
    {kind:'cite-this-article',heading:/^(?:(?:how\s+to|to)\s+)?cite\s+(?:this\s+)?(?:article|paper|chapter|work)\b/i,
      statement:/(?:https?:\/\/|doi\s*:|10\.\d{4,9}\/|\b(?:1[5-9]\d{2}|20\d{2}|21\d{2})[a-z]?\b.{0,220}\b(?:journal|review|press|proceedings|quarterly|education|learning|science|nature|springer|routledge|wiley|taylor|informa)\b|[\p{Lu}][\p{L}\p{M}'’.-]+,\s*[\p{Lu}][\p{L}\p{M}'’.-]*\.?.{0,120}\(\s*(?:1[5-9]\d{2}|20\d{2})[a-z]?\s*\))/iu}
  ];
  function noticeHeadingText(text){
    let best=null;
    for(const profile of NOTICE_PROFILES){
      const match=profile.heading.exec(text);
      if(match&&(!best||match[0].length>best.length)&&(!text[match[0].length]||/[\s:：.．–—\-;,，；&/]/.test(text[match[0].length])))best={profile,length:match[0].length};
    }
    return best;
  }
  function noticeHeadingInView(view){
    let best=null;
    for(const variant of view?.variants||[]){
      const match=noticeHeadingText(variant.text);
      if(match&&(!best||match.length>best.length))best={...match,variant};
    }
    return best;
  }
  function noticeHeading(text){
    const view=tokens?.headingView?.(text);
    return view?noticeHeadingInView(view):null;
  }

  // Declaration matching is a classification of a bounded heading. It never
  // deletes PDF content, and auxiliary containers retain their child headings.
  function inspectNoticeHeading(raw,childCount=0){
    const source=String(raw),view=tokens?.headingView?.(source)||{text:source,range:[0,source.length],variants:[{text:source,offsets:[]}]};
    const text=view.variants[0].text.replace(/\s+/g,' ').trim(),first=noticeHeadingInView(view);
    if(!first)return null;
    const variant=first.variant||view.variants[0];
    const families=[first.profile.kind];let consumed=first.length,remainder=variant.text.slice(consumed).replace(/^[\s:：.．–—\-;,，；&/]+/,'');
    while(remainder){
      const before=remainder;remainder=remainder.replace(/^(?:and|及|与)\s*/i,'');
      const next=noticeHeading(remainder);if(!next||families.includes(next.profile.kind)){remainder=before;break;}
      families.push(next.profile.kind);const nextVariant=next.variant||{text:remainder};
      remainder=nextVariant.text.slice(next.length).replace(/^[\s:：.．–—\-;,，；&/]+/,'');consumed=variant.text.length-remainder.length;
    }
    const whole=!remainder,mode=whole?'whole':'prefix-with-statement';
    const titleEnd=variant.offsets?.length&&consumed?Math.max(view.range[0],variant.offsets[Math.min(consumed,variant.offsets.length)-1]+1):view.range[0]+consumed;
    return {families:[...new Set(families)],kind:first.profile.kind,mode,whole,statement:first.profile.statement.test(remainder),
      input:text,range:view.range,titleRange:[0,titleEnd],childCount,action:first.profile.kind==='supplement'&&childCount>1?'retain-container':'classify-section',purpose:'document-structure'};
  }

  // A post-reference statement can share its first row with its heading,
  // and need not use a larger font. Never use missing author/year as a filter.
  function citationInstructionAt(items,index,getText=item=>item?.text||''){
    const raw=String(getText(items[index])||'').trim();
    const label=/^(?:(?:how\s+to|to)\s+)?cite\s+(?:this\s+)?(?:article|paper|chapter|work)\s*(?:[:：]|$)/i.exec(raw);
    if(!label)return null;
    const before=index?String(getText(items[index-1])||'').trim():'';
    if(new RegExp('^'+AUTHOR_HEADER+'\\s*'+DATE_SUFFIX+'[.。]?\\s*$','u').test(before))return null;
    let text=raw.slice(label[0].length),end=index+1;
    for(;end<Math.min(items.length,index+9);end++){
      const next=items[end],previous=items[end-1],tail=String(getText(next)||'').trim();
      if(!tail||next?.page!==items[index]?.page||isReferenceHeading(tail)||isReferenceEndHeading(tail))break;
      const nextHeading=tokens?.heading?.(tail).text||tail;
      if(wordOutlineLevel(next)!=null||tokens?.matchPhrase?.(nextHeading.replace(/[.:：]\s*$/,''),GENERAL_HEADINGS,{mode:'whole'}))break;
      if(next?.paragraphID&&next.paragraphID!==previous?.paragraphID&&/(?:https?:\/\/(?:dx\.)?doi\.org\/|doi\s*:)\s*10\.\d{4,9}\/\S+/i.test(text))break;
      if(hasPublicationDate(text)&&isLikelyReferenceStart(tail))break;
      if(Number.isFinite(previous?.y)&&Number.isFinite(next?.y)&&(previous.y-next.y>(next.height||8)*2.4||next.y>previous.y+(next.height||8)))break;
      text+=' '+tail;
    }
    const identity=referenceStartOffsets(text)[0]===0||namedSourceStart(text)||/(?:https?:\/\/(?:dx\.)?doi\.org\/|\bdoi\s*:)\s*10\.\d{4,9}\//i.test(text);
    return hasPublicationDate(text)&&identity?{start:index,end,kind:'cite-this-article'}:null;
  }

  function authorBiographyStart(items,index,getText=item=>item?.text||''){
    if(index<0||index>=items.length)return false;
    const line=items[index],raw=comparisonText(getText(line)||'').trim();
    // A side panel is excluded row by row, not a terminal bibliography boundary.
    if(line?.biographyPanel)return false;
    // A journal's affiliation block is post-reference matter. Require the
    // explicit field label plus an institution, not a university in a title.
    if(/^作者单位\s*[:：]\s*(?:\d+[.、]\s*)?.*(?:大学|学院|研究院|研究所|实验室|中心)/u.test(raw)&&!hasPublicationDate(raw)&&!/\[\s*(?:[JMDCRNSPZA]|EB)\s*(?:\/\s*OL)?\s*\]/i.test(raw))return true;
    const next=items[index+1],description=comparisonText(next?getText(next)||'':'').trim();
    const chinese=/^[\p{Script=Han}]{2,4}$/u.test(raw)&&
      /^[\p{Script=Han}\s·（）()]{2,90}(?:大学|学院|研究院|研究所|实验室|中心)[^。.!?\n]{0,90}(?:本科生|研究生|博士生|硕士生|教授|研究员|讲师|博士|硕士)[，,、\s博士硕士]*[。.]?$/u.test(description)&&
      !hasPublicationDate(description.replace(/(?:19|20)\d{2}\s*级/g,''))&&
      !/\[\s*(?:[JMDCRNSPZA]|EB)\s*(?:\/\s*OL)?\s*\]|https?:|doi\s*:/i.test(description);
    const name=raw.match(/^(?:[\p{Lu}][\p{L}\p{M}’'.-]*\s+){1,6}(?:is|was)\s+(.+)$/u);
    if(!chinese&&(!name||!/^(?:an?\s+)?(?:(?:assistant|associate|emeritus|distinguished|senior|full)\s+)*(?:professor|researcher|lecturer|research\s+(?:assistant|fellow|associate)|doctoral\s+(?:student|candidate)|ph\.?d\.?\s+(?:student|candidate)|post-?doctoral\s+(?:research\s+)?(?:researcher|fellow|associate))\b/i.test(name[1])))return false;
    if(chinese&&lineGeometry(line)&&lineGeometry(next)){
      const x=line.sourceSpans[0].x,nx=next.sourceSpans[0].x,height=Math.max(line.height,next.height);
      if(line.page!==next.page||Math.abs(x-nx)>height||line.y-next.y<0||line.y-next.y>height*3)return false;
    }
    const previous=items[index-1];
    const before=previous?String(getText(previous)||''):'';
    if(new RegExp('^'+AUTHOR_HEADER+'\\s*'+DATE_SUFFIX+'[.。]?\\s*$','u').test(before.trim()))return false;
    if(line?.paragraphID&&line.paragraphID===previous?.paragraphID)return false;
    if(!lineGeometry(line)||!lineGeometry(previous))return true;
    if(line.page===previous.page)return previous.y-line.y>Math.max(line.height,previous.height)*1.6;
    const top=Math.max(...items.filter(item=>item.page===line.page&&!item.rotated).map(item=>item.y||0));
    return line.page===previous.page+1&&top-line.y<line.height*3&&/(?:https?:|doi\s*:|\d+\s*[–—-]\s*\d+|[.。]$)/i.test(before);
  }

  function postReferenceNoticeStart(items,index,getText=item=>item?.text||''){
    const raw=String(getText(items[index])||''),view=tokens?.headingView?.(raw);
    const text=(view?.variants[0]?.text||raw).replace(/\s+/g,' ').trim();
    const heading=view?noticeHeadingInView(view):null;
    if(!heading)return false;
    // The instruction may share its row with a full citation. Only a row that
    // begins with a reference header is disqualified, not one whose statement
    // happens to contain an author-year.
    if(isLikelyReferenceStart(text)&&referenceStartOffsets(text)[0]===0)return false;
    const before=String(getText(items[index-1])||'').replace(/\s+/g,' ').trim().replace(/^(?:\[[^\]]+\]|\d+[.)])\s*/,'');
    // A wrapped reference title may itself be "Publisher's Note". An author
    // header waiting for its title is not the end of the bibliography.
    if(new RegExp('^'+AUTHOR_HEADER+'\\s*'+DATE_SUFFIX+'[.。]?\\s*$','u').test(before))return false;
    if(heading.profile.kind==='cite-this-article')return Boolean(citationInstructionAt(items,index,getText));
    const line=items[index],previous=items[index-1];
    const x=line?.sourceSpans?.[0]?.x,px=previous?.sourceSpans?.[0]?.x;
    if(Number.isFinite(x)&&Number.isFinite(px)&&isLikelyReferenceStart(before)&&x>px+Math.max(3,(line.height||8)*.4)&&x-px<(line.height||8)*4)return false;
    const variant=heading.variant||{text};
    let statement=variant.text.slice(heading.length).replace(/^[\s:：.．–—\-;,，；&/]+/,'');
    // Composite headings are accepted only when every remaining part is a
    // known heading (optional conjunction/separator), not arbitrary prose.
    let remainder=statement;
    for(let count=0;remainder&&count<12;count++){
      remainder=remainder.replace(/^(?:and|及|与)\s*/i,'');
      const part=noticeHeading(remainder);if(!part)break;
      const partVariant=part.variant||{text:remainder};
      remainder=partVariant.text.slice(part.length).replace(/^[\s:：.．–—\-;,，；&/]+/,'');
    }
    if(!remainder)return true;
    for(let next=index+1;next<Math.min(items.length,index+5)&&statement.length<650;next++){
      const tail=String(getText(items[next])||'').replace(/\s+/g,' ').trim();
      if(isLikelyReferenceStart(tail)||isReferenceEndHeading(tail))break;
      statement+=' '+tail;
    }
    return heading.profile.statement.test(statement);
  }

  function referenceEndOffset(text=""){
    const source=String(text),lines=source.split("\n");
    let offset=0;
    for(let index=0;index<lines.length;index++){
      const line=lines[index];
      if(isReferenceEndHeading(line)||editorialHistoryStart(lines,index,line=>line)||postReferenceNoticeStart(lines,index,line=>line)||authorBiographyStart(lines,index,line=>line))return offset;
      offset+=line.length+1;
    }
    return source.length;
  }

  // A sequence of dated received/revised/accepted notices is editorial
  // history. A title merely mentioning those words is still a reference.
  function editorialHistoryStart(items,index,getText){
    const month='(?:January|February|March|April|May|June|July|August|September|October|November|December)';
    const date='(?:'+month+'\\s+\\d{1,2},?\\s+(?:1[5-9]\\d{2}|20\\d{2}|21\\d{2})|\\d{1,2}\\s+'+month+'\\s+(?:1[5-9]\\d{2}|20\\d{2}|21\\d{2})|(?:1[5-9]\\d{2}|20\\d{2}|21\\d{2})[-/]\\d{1,2}[-/]\\d{1,2})';
    const notice=new RegExp('^(?:(?:revision\\s+)?received(?:\\s+in\\s+revised\\s+form)?|revised|accepted)\\s*[:：]?\\s*'+date+'[.\\s\\u0000-\\u001f]*$','i');
    if(!notice.test(String(getText(items[index])||'').trim()))return false;
    const next=items.slice(index+1,index+4).map(getText).map(text=>String(text||'').trim()).find(Boolean);
    return Boolean(next&&notice.test(next));
  }

  function markerSequence(texts){
    const markers=texts.map((text,index)=>{
      const m=String(text).match(/^\s*(?:\[\s*([^\]]+?)\s*\]\s*|(\d{1,6})[.)]\s+)(.+)/u);
      if(!m)return null;
      const tail=m[3];
      if(!hasPublicationDate(tail)||!(isLikelyReferenceStart(tail)||/[“"]|\[[JMDCRNSP](?:\/OL)?\]/i.test(tail)))return null;
      return {index,label:(m[1]||m[2]).trim(),numeric:/^\d+$/.test((m[1]||m[2]).trim())};
    }).filter(Boolean);
    const numeric=markers.filter(m=>m.numeric);
    const ordered=numeric.length>=2&&numeric.every((m,i)=>!i||Number(m.label)>Number(numeric[i-1].label));
    return {numbered:ordered,labelled:markers.filter(m=>!m.numeric).length>=2,markers};
  }

  // A new entry needs its own printed header and must not continue the
  // preceding prose paragraph. This is stricter than isLikelyReferenceStart,
  // which intentionally accepts several ambiguous in-row candidates.
  function referenceEntryStart(items,getText,index,texts,rows,layouts){
    const text=texts[index];
    if(!text||text.length>500||isReferenceHeading(text)||isReferenceEndHeading(text))return false;
    const window=[text,...texts.slice(index+1,index+4).filter(Boolean)].join(' ').slice(0,1400);
    const dated=hasPublicationDate(window);
    const undated=undatedReferenceStart(text);
    if(!dated&&!undated)return false;
    const header=referenceStartOffsets(window);
    const marked=/^(?:\[[\p{L}\p{N}_:.\-]+\]|\d{1,3}[.)])\s+/u.test(text);
    const named=namedSourceStart(text);
    const chinese=CHINESE_AUTHOR_START_RE.test(text);
    const unfinishedAuthors=(AUTHOR_START_RE.test(text)||LAST_AUTHOR_START_RE.test(text)||FORWARD_START_RE.test(text))&&/(?:[,;&]|\band)\s*$/i.test(text);
    if(!(header[0]===0||marked||named||chinese||unfinishedAuthors||undated))return false;
    // A continuation row never starts a new entry, even when its title looks
    // like an author-year header.
    if(layouts?.[index]?.indented)return false;
    const previous=index?texts[index-1]:'';
    if(index&&previous){
      const priorUnfinished=(AUTHOR_START_RE.test(previous)||LAST_AUTHOR_START_RE.test(previous)||FORWARD_START_RE.test(previous))&&/(?:[,;&]|\band)\s*$/i.test(previous);
      if(priorUnfinished)return false;
      const tail=previous.trim();
      const terminal=/[.!?。！？)）:：]$/.test(tail)||/^(?:https?:\/\/|doi\s*:|10\.\d{4,9}\/)/i.test(tail)||/\b\d+\s*[–—-]\s*\d+$/.test(tail)||Boolean(layouts?.[index-1]?.indented);
      if(!terminal&&!isReferenceHeading(previous)&&!isReferenceEndHeading(previous))return false;
    }
    return true;
  }

  function pageFolio(item,text){
    const row=lineGeometry(item),height=item?.pageHeight;
    if(!row||!Number.isFinite(height)||row.y>height*.09&&row.y<height*.91)return false;
    // A folio plus its publisher links is page furniture, even when the final
    // page uses a different footer. A bare numbered reference is insufficient.
    return /^(?:\d+\s+(?:of|\/)\s+\d+|\d+(?=\s+https?:\/\/))(?:\s+(?:https?:\/\/\S+|[\w.-]+\.(?:org|com|edu|net)(?:\/\S*)?))*\s*$/i.test(text.trim());
  }

  // Without a heading, discover a locally aligned sequence from the end of
  // the document. Each numbered entry supplies its own author/date evidence;
  // never borrow a following entry's date or the whole page's leftmost margin.
  function numberedReferenceRegions(list,getText,texts,rows){
    const markers=texts.flatMap((text,index)=>{
      const match=text.match(/^(?:\[(\d{1,6})\]|(\d{1,6})[.)])\s+(?=\S)/u);
      return match?[{index,number:Number(match[1]||match[2]),length:match[0].length}]:[];
    });
    const runs=[];
    for(let i=markers.length-1;i>=0;){
      const run=[markers[i--]];
      while(i>=0&&markers[i].number===run[0].number-1&&run[0].index-markers[i].index<=24&&
        !texts.slice(markers[i].index+1,run[0].index).some(text=>isReferenceHeading(text)||isReferenceEndHeading(text)))run.unshift(markers[i--]);
      runs.push(run);
    }
    const forward=new RegExp('^'+DATE_INITIALS+'\\s*'+SURNAME+'\\s*(?:[,;]|'+ETAL+'(?=[,;\\s]|$))','u');
    const candidates=[];
    for(const run of runs){
      if(run.length<3)continue;
      const start=run[0].index,last=run.at(-1).index;
      let end=list.length;
      for(let i=last+1;i<list.length;i++)if(pageFolio(list[i],texts[i])||isReferenceHeading(texts[i])||isReferenceEndHeading(texts[i])||postReferenceNoticeStart(list,i,getText)||authorBiographyStart(list,i,getText)){end=i;break;}
      if(markers.some(m=>m.index>last&&m.index<end)||end-last>24)continue;
      // A genuine final bibliography may be followed by publisher furniture
      // or a recognized declaration/appendix, but not an unrelated heading.
      const terminal=end===list.length||pageFolio(list[end],texts[end])||isReferenceEndHeading(texts[end])||postReferenceNoticeStart(list,end,getText)||authorBiographyStart(list,end,getText);
      if(!terminal)continue;
      const evidence=run.map((marker,k)=>{
        const value=texts.slice(marker.index,run[k+1]?.index??end).join(' ').slice(marker.length).trim();
        const header=AUTHOR_START_RE.test(value)||forward.test(value)||namedSourceStart(value)||CHINESE_AUTHOR_START_RE.test(value)||
          /^[\p{Lu}][\p{L}\p{M}'’\p{Pd} ]{2,120},\s*[“"]/u.test(value);
        const detail=/https?:|doi\s*:|\b10\.\d{4,9}\/|\d+\s*[–—-]\s*\d+|\([^()]*\b(?:1[5-9]\d{2}|20\d{2}|21\d{2})\)/i.test(value);
        return {index:marker.index,number:marker.number,strong:header&&hasPublicationDate(value)&&detail};
      });
      const strong=evidence.filter(e=>e.strong).length,coverage=strong/run.length;
      const local=run.map(m=>rows[m.index]).filter(Boolean);
      const consistent=!local.length||local.every(row=>local.some(other=>other!==row&&other.page===row.page&&Math.abs(other.x-row.x)<=Math.max(1.5,row.height*.8)&&Math.abs(other.height-row.height)<=row.height*.2));
      const ordinary=run.every(m=>!list[m.index]?.tableCell&&!list[m.index]?.tablePath);
      const confirmed=strong>=3&&coverage>=.75&&consistent&&ordinary;
      candidates.push({start,end,status:confirmed?'confirmed':'uncertain',evidence:{kind:'numbered-entry-run',entries:run.length,structured:strong,coverage,numberSequence:true,layoutConsistent:consistent,terminal:true,entryMarkers:evidence}});
    }
    return candidates;
  }

  // Infer only a substantial terminal run of structured entries. Each entry
  // must stand on its own header; a later bibliography never reaches backwards
  // to turn an earlier prose candidate into the start of the region.
  function inferReferenceRegion(list,getText){
    const texts=list.map(item=>comparisonText(getText(item)||'').trim());
    const rows=list.map(item=>lineGeometry(item));
    const layouts=referenceLineLayouts(list);
    const starts=[];
    for(let index=0;index<list.length;index++)if(referenceEntryStart(list,getText,index,texts,rows,layouts))starts.push(index);
    const runs=[];
    for(const index of starts){
      const run=runs.at(-1),last=run?.starts.at(-1);
      let join=Boolean(run)&&index-last<=24;
      if(join)for(let i=last+1;i<index;i++){
        if(isReferenceHeading(texts[i])||isReferenceEndHeading(texts[i])||postReferenceNoticeStart(list,i,getText)||authorBiographyStart(list,i,getText)){join=false;break;}
      }
      if(join)run.starts.push(index);
      else runs.push({starts:[index]});
    }
    const candidates=numberedReferenceRegions(list,getText,texts,rows);
    for(let runIndex=0;runIndex<runs.length;runIndex++){
      const run=runs[runIndex],first=run.starts[0],lastStart=run.starts.at(-1);
      // A run cannot silently swallow the body up to the next genuine
      // bibliography. Its ceiling is the next run, and only a real end
      // heading/notice can make it terminal.
      const ceiling=runs[runIndex+1]?.starts[0]??list.length;
      let end=ceiling;
      for(let i=lastStart+1;i<ceiling;i++){
        if(pageFolio(list[i],texts[i])||isReferenceHeading(texts[i])||isReferenceEndHeading(texts[i])||postReferenceNoticeStart(list,i,getText)||authorBiographyStart(list,i,getText)){end=i;break;}
      }
      const terminal=end===list.length||pageFolio(list[end],texts[end])||isReferenceEndHeading(texts[end])||postReferenceNoticeStart(list,end,getText)||authorBiographyStart(list,end,getText);
      if(!terminal)continue;
      // Extend only over a wrapped, still-unfinished author header.
      let start=first;
      for(let count=0;count<2&&start>0;count++){
        const previous=texts[start-1];
        if(!previous||isReferenceHeading(previous)||isReferenceEndHeading(previous)||postReferenceNoticeStart(list,start-1,getText))break;
        if(hasPublicationDate(previous))break;
        const joined=previous+' '+texts[start];
        if(referenceStartOffsets(joined)[0]!==0||!hasPublicationDate(joined))break;
        if(layouts?.[start-1]?.indented)break;
        start--;
      }
      const entries=run.starts.filter(index=>index>=start&&index<end);
      if(entries.length<2)continue;
      // Evaluate logical entries, not PDF row count. Long wrapped entries must
      // not lose their evidence just because a page has a narrow text column.
      const groups=groupReferenceLines(list.slice(start,end),getText);
      const evidence=groups.map(group=>sourceEvidence(group.map(getText).join(' ')));
      const strong=evidence.filter(e=>e.strong).length;
      const coverage=strong/Math.max(1,groups.length);
      const sequence=markerSequence(texts.slice(start,end));
      const startRows=entries.map(index=>rows[index]).filter(Boolean);
      // Compare each entry with another entry in the same page column. A
      // global median would reject every two-column bibliography.
      const consistent=!startRows.length||startRows.every(row=>startRows.some(other=>other!==row&&other.page===row.page&&Math.abs(other.x-row.x)<=Math.max(1.5,(row.height||8)*.8)));
      const numbered=candidates.find(candidate=>candidate.start===start&&candidate.end===end&&candidate.evidence.kind==='numbered-entry-run');
      const ordinary=list.slice(start,end).every(item=>!item?.tableCell&&!item?.tablePath?.some(p=>p.type==='cell'));
      const confirmed=entries.length>=3&&(strong>=3||sequence.numbered)&&coverage>=.6&&consistent&&ordinary&&(!numbered||numbered.status==='confirmed');
      candidates.push({start,end,status:confirmed?'confirmed':'uncertain',evidence:{entries:entries.length,coverage,structured:strong,numberSequence:sequence.numbered,layoutConsistent:consistent,terminal:true}});
    }
    return candidates.sort((a,b)=>Number(b.status==='confirmed')-Number(a.status==='confirmed')||a.start-b.start)
      .filter((candidate,index,all)=>!all.slice(0,index).some(prior=>prior.start===candidate.start&&prior.end===candidate.end&&prior.status===candidate.status));
  }

  const GENERAL_HEADINGS=['Abstract','Summary','Reporting Summary','Introduction','Background','Literature review','Theoretical framework','Research questions','Methods','Method','Methodology','Materials and methods','Participants','Procedure','Measures','Data analysis','Results','Findings','Discussion','Limitations','Conclusion','Conclusions','Implications','Future research','摘要','引言','绪论','文献综述','理论框架','研究方法','方法','研究结果','结果','讨论','结论','局限性','参考文献','References','Bibliography','Works cited'];
  const median=values=>{const sorted=values.filter(Number.isFinite).sort((a,b)=>a-b);return sorted[Math.floor(sorted.length/2)]||0;};
  function lineGeometry(item){
    const spans=item?.sourceSpans||[];if(!spans.length||spans.some(s=>![s.x,s.y,s.width,s.height].every(Number.isFinite)))return null;
    return {x:Math.min(...spans.map(s=>s.x)),right:Math.max(...spans.map(s=>s.x+s.width)),y:Math.max(...spans.map(s=>s.y)),height:median(spans.map(s=>s.height)),page:item.page};
  }
  function headingNumbers(marker,kind){
    const value=String(marker).replace(/[.)、]$/,'');
    if(kind==='decimal')return value.split('.').map(Number);
    if(kind==='letter')return [value.toUpperCase().charCodeAt(0)-64];
    if(kind==='roman'){let n=0,last=0;const values={I:1,V:5,X:10,L:50,C:100,D:500,M:1000};for(const ch of value.toUpperCase().split('').reverse()){const v=values[ch]||0;n+=v<last?-v:v;last=v;}return [n];}
    if(kind==='chinese'){const digits={'一':1,'二':2,'三':3,'四':4,'五':5,'六':6,'七':7,'八':8,'九':9,'零':0};let n=0,d=0;for(const ch of value){if(ch==='十'||ch==='百'){n+=(d||1)*(ch==='十'?10:100);d=0;}else d=digits[ch]||0;}return [n+d];}
    return [];
  }
  function wordOutlineLevel(item){const level=item?.wordLayout?.outlineLevel;return Number.isInteger(level)&&level>=0&&level<9?level:null;}
  // A heading's numbering can use a different face from its title. Select the
  // dominant face over title content, retaining the untouched source spans.
  function structureFace(item,text){
    const start=tokens?.heading?.(text).range[0]||0,weights=new Map();
    for(const span of item?.sourceSpans||[]){
      const coverage=Math.max(0,Math.min(text.length,span.end)-Math.max(start,span.start));
      const font=(span.fontName||'').replace(/^[A-Z]{6}\+/,'');
      if(coverage&&font)weights.set(font,(weights.get(font)||0)+coverage);
    }
    return {font:[...weights].sort((a,b)=>b[1]-a[1])[0]?.[0]||'',
      bold:(Array.isArray(item?.bolds)?item.bolds:[]).reduce((n,[a,b])=>n+Math.max(0,b-Math.max(a,start)),0)/Math.max(1,text.length-start),
      italic:(Array.isArray(item?.italics)?item.italics:[]).reduce((n,[a,b])=>n+Math.max(0,b-Math.max(a,start)),0)/Math.max(1,text.length-start)};
  }
  function abstractTitle(raw){
    const match=/^\s*(Abstract|Summary|摘要|提要|内容摘要)(?:\s*[:：]\s*|\s*$)/iu.exec(raw);
    if(!match)return null;
    const inline=Boolean(raw.slice(match[0].length).trim());
    return {end:inline?raw.indexOf(match[1])+match[1].length:raw.trimEnd().length,inline};
  }
  function typographicHeading(item,row,model,gap){return Boolean(wordOutlineLevel(item)!=null||row&&(row.height>=model.height*1.18||Array.isArray(item?.bolds)&&item.bolds.some(([s,e])=>s===0&&e>=String(item.text||'').length*.8)&&gap>=model.lineGap*1.25));}
  // Contents are a layout model, not all short text on a page bearing that
  // heading. Use original row rectangles to associate detached page labels.
  function contentsRoles(items,texts,rows,pages,models,roles){
    const title=/^\s*(?:table\s+of\s+contents|contents|list\s+of\s+(?:figures|tables|boxes)|目录|目次|图目录|表目录)\s*[:：]?\s*$/iu;
    const label=/^(?:\d{1,4}|[ivxlcdm]{1,8})$/iu;
    const titleLength=text=>text.length>=3||/^\p{Script=Han}{2}$/u.test(text);
    const result=new Map(),records=[];
    const eligible=i=>!items[i]?.tableCell&&!items[i]?.manuscriptLineNumber&&!['table','line-number','page-furniture'].includes(roles[i]?.kind);
    for(const [page,indexes]of pages){
      const headings=indexes.filter(i=>title.test(texts[i])),entries=[],claimed=new Set(),model=models.get(page);
      for(const i of indexes){
        if(!eligible(i)||!rows[i]||headings.includes(i))continue;
        const text=texts[i].trim(),tail=text.match(/(?:\.{2,}|…+|·{3,}|\s+)\s*(\d{1,4}|[ivxlcdm]{1,8})\s*$/iu);
        if(!tail||isLikelyReferenceStart(text))continue;
        const heading=text.slice(0,tail.index).trim();
        if(!titleLength(heading)||heading.length>180||/[.!?。！？;；]$/.test(heading))continue;
        entries.push({indexes:[i],text:heading,label:tail[1],right:rows[i].right,y:rows[i].y,height:rows[i].height});claimed.add(i);
      }
      for(const i of indexes){
        if(claimed.has(i)||!eligible(i)||!rows[i]||!label.test(texts[i].trim()))continue;
        const target=indexes.filter(j=>j!==i&&!claimed.has(j)&&eligible(j)&&rows[j]&&!headings.includes(j)&&titleLength(texts[j].trim())&&texts[j].length<180&&!label.test(texts[j].trim())&&!isLikelyReferenceStart(texts[j])&&Math.abs(rows[j].y-rows[i].y)<=Math.min(rows[j].height,rows[i].height)*.5&&rows[i].x-rows[j].right>=model.height*2).sort((a,b)=>rows[b].right-rows[a].right)[0];
        if(target==null)continue;
        entries.push({indexes:[target,i],text:texts[target].trim(),label:texts[i].trim(),right:rows[i].right,y:rows[i].y,height:rows[i].height});claimed.add(i);claimed.add(target);
      }
      const columns=[];
      for(const entry of entries){let group=columns.find(g=>Math.abs(g[0].right-entry.right)<=Math.max(g[0].height,entry.height)*1.5);if(!group)columns.push(group=[]);group.push(entry);}
      for(const column of columns)column.sort((a,b)=>b.y-a.y);
      const coherent=column=>{
        let comparisons=0,ordered=0;
        for(let i=1;i<column.length;i++){
          const a=column[i-1].label,b=column[i].label;
          if(/^\d+$/.test(a)!==/^\d+$/.test(b))continue;
          comparisons++;if(/^\d+$/.test(a)?Number(b)>=Number(a):headingNumbers(b,'roman')[0]>=headingNumbers(a,'roman')[0])ordered++;
        }
        return comparisons>0&&ordered>=comparisons*.8;
      };
      const supported=entry=>{
        const view=tokens?.heading?.(entry.text),text=(view?.text||entry.text).trim();
        return Boolean(view?.marker&&entry.text.length<100&&!/[.!?。！？;；]$/.test(entry.text)||isReferenceHeading(text)||tokens?.matchPhrase?.(text,GENERAL_HEADINGS,{mode:'whole'}));
      };
      const selected=columns.filter(c=>c.length>=3&&coherent(c));
      const occupied=new Set(selected.flatMap(c=>c.flatMap(e=>e.indexes)));
      const available=indexes.filter(i=>eligible(i)&&titleLength(texts[i].trim())&&texts[i].length<200&&!headings.includes(i));
      const coverage=available.length?available.filter(i=>occupied.has(i)).length/available.length:0;
      const semantic=selected.flat().filter(supported).length;
      const count=selected.reduce((n,c)=>n+c.length,0);
      const strong=count>=(headings.length?3:4)&&coverage>=.6&&(headings.length>0||semantic>=Math.ceil(count*.6));
      records.push({page,headings,selected,count,coverage,semantic,strong,accepted:strong});
    }
    // A continuation page still needs its own aligned, ordered label column;
    // being next to a contents page cannot exclude arbitrary following prose.
    for(const record of records){
      const previous=records.find(r=>r.page===record.page-1&&r.accepted);
      if(!record.accepted&&previous&&record.count>=3&&record.coverage>=.7&&record.semantic>=Math.ceil(record.count*.6))record.accepted=true;
      if(record.accepted){
        for(const i of record.headings)result.set(i,{kind:'contents',evidence:['contents-heading']});
        for(const column of record.selected)for(const entry of column)for(const i of entry.indexes)result.set(i,{kind:'contents',evidence:['aligned-page-labels','ordered-page-sequence',...(record.strong?[]:['contents-continuation'])]});
        models.get(record.page).contents=true;
      }else for(const i of record.headings)result.set(i,{kind:'contents',evidence:['contents-heading']});
    }
    return result;
  }
  // Build a structural view before proposing headings. Original rows and their
  // UTF-16 ranges remain authoritative; joining is only a comparison/display view.
  function structureBlocks(items,texts,rows,models,roles){
    const style=structureFace;
    const boundary=text=>{const view=tokens?.heading?.(text);return Boolean(view?.marker||tokens?.matchPhrase?.((view?.text||text).trim().replace(/[.:：]$/,''),GENERAL_HEADINGS,{mode:'whole'})||inspectNoticeHeading(text)||isReferenceEndHeading(text)||isLikelyReferenceStart(text));};
    const sentenceEnd=text=>/[.!?。！？;；][”’"'）)\]]*$/u.test(text.trim());
    const blocks=[],rowToBlock=[];
    for(let i=0;i<items.length;i++){
      const r=rows[i],previous=blocks.at(-1),last=previous?.endIndex,p=rows[last],model=models.get(items[i]?.page??0),face=style(items[i],texts[i]);
      let join=false;
      if(previous&&r&&p&&items[i]?.page===previous.page&&roles[i].kind===previous.role&&roles[i].kind==='body'&&wordOutlineLevel(items[i])==null&&wordOutlineLevel(items[last])==null){
        const gap=p.y-r.y,aligned=Math.abs(p.x-r.x)<=model.height*1.8;
        const sameFace=face.font===previous.face.font&&Math.abs(face.bold-previous.face.bold)<.3&&Math.abs(face.italic-previous.face.italic)<.3&&Math.abs(p.height-r.height)<=Math.max(.25,model.height*.025);
        const standalone=tokens?.matchPhrase?.((tokens?.heading?.(texts[last]).text||texts[last]).trim().replace(/[.:：]$/,''),GENERAL_HEADINGS,{mode:'whole'})||inspectNoticeHeading(texts[last])?.whole;
        const wrapped=p.right-p.x>=model.columnWidth*.65||/\b(?:and|of|in|on|the|to|for|with|between)\s*$/i.test(texts[last]);
        join=!standalone&&aligned&&sameFace&&gap>=model.height*.55&&gap<=Math.min(model.lineGap*1.25,model.height*1.65)&&wrapped&&!boundary(texts[i]);
        // A long numbered title can share the body face and fill the column.
        // A complete prose sentence is independent boundary evidence; do not
        // let it inflate the title block until the heading is rejected. Keep
        // sentence-shaped numbered paragraphs intact, and retain short title
        // continuations with their original rows and rectangles.
        const leading=tokens?.heading?.(texts[previous.startIndex]);
        if(join&&leading?.marker&&['decimal','chinese'].includes(leading.numbering)&&leading.text.length<130&&previous.text.length<300&&!sentenceEnd(previous.text)&&texts[i].trim().length>=40&&sentenceEnd(texts[i])){
          previous.endEvidence=['numbered-title-before-prose'];join=false;
        }
      }
      let block=previous;
      if(!join){block={id:'block-'+blocks.length,index:blocks.length,startIndex:i,endIndex:i,page:items[i]?.page??0,role:roles[i].kind,face,height:r?.height||null,lineIndexes:[],sourceRanges:[],sourceSpans:[],text:'',neighbors:[]};blocks.push(block);}
      block.endIndex=i;block.lineIndexes.push(i);block.sourceRanges.push({index:i,range:[0,texts[i].length]});block.sourceSpans.push(...(items[i]?.sourceSpans||[]));block.text+=(block.text?' ':'')+texts[i].trim();rowToBlock[i]=block.index;
    }
    // Only adjacent blocks in the same physical column qualify as local
    // neighbors. Heading-sequence support is calculated separately, later.
    for(let i=1;i<blocks.length;i++){
      const a=blocks[i-1],b=blocks[i],p=rows[a.endIndex],r=rows[b.startIndex],model=models.get(b.page);
      if(!p||!r||a.page!==b.page||Math.abs(p.x-r.x)>model.height*2||p.y-r.y<model.height*.5||p.y-r.y>model.lineGap*2.3)continue;
      a.neighbors.push(b.index);b.neighbors.push(a.index);
    }
    return {blocks,rowToBlock};
  }
  function analyzeDocumentStructure(items=[],getText=item=>item?.text||''){
    const texts=items.map(item=>comparisonText(getText(item)||'')),rows=items.map(lineGeometry),pages=new Map();
    items.forEach((item,i)=>{const page=item?.page??0;if(!pages.has(page))pages.set(page,[]);pages.get(page).push(i);});
    // Explicit table cells and page furniture must not vote for the body
    // baseline. Sparse pages may borrow a same-face profile corroborated on
    // multiple pages; well-supported local typography remains independent.
    const prose=i=>rows[i]&&texts[i].length>=30&&!items[i]?.tableCell&&!items[i]?.rotated&&!items[i]?.manuscriptLineNumber&&wordOutlineLevel(items[i])==null&&
      !/^(?:table|figure|fig\.?|chart|表|图)\s*(?:[A-Z]?\d+|[IVX]+)[.:：\s]/iu.test(texts[i])&&!pageFolio(items[i],texts[i])&&
      !/\.{3,}|·{3,}/.test(texts[i])&&(texts[i].match(/\p{L}/gu)||[]).length>=texts[i].length*.3;
    const fontAt=i=>structureFace(items[i],texts[i]).font,facePages=new Map(),pageProse=new Map();
    for(const [page,indexes]of pages){
      const eligible=indexes.filter(prose);pageProse.set(page,eligible);const faces=new Map();
      for(const i of eligible){const face=fontAt(i);if(!face)continue;if(!faces.has(face))faces.set(face,[]);faces.get(face).push(rows[i].height);}
      for(const [face,heights]of faces){if(heights.length<3)continue;if(!facePages.has(face))facePages.set(face,[]);facePages.get(face).push({page,height:median(heights)});}
    }
    const models=new Map();
    for(const [page,indexes]of pages){
      const eligible=pageProse.get(page);let height=median(eligible.map(i=>rows[i].height)),source='page-prose',support=[];
      if(eligible.length<3){
        const faces=[...new Set(eligible.map(fontAt).filter(Boolean))],candidates=faces.flatMap(face=>{const evidence=(facePages.get(face)||[]).filter(v=>v.page!==page);return evidence.length>=2?[{height:median(evidence.map(v=>v.height)),evidence}]:[];});
        if(candidates.length===1){height=candidates[0].height;source='document-face';support=candidates[0].evidence.map(v=>v.page);}
      }
      if(!height){height=median(indexes.filter(i=>rows[i]&&!items[i]?.tableCell&&!items[i]?.rotated).map(i=>rows[i].height))||median(indexes.map(i=>rows[i]?.height))||10;source='page-fallback';}
      const voters=eligible.length?eligible:indexes.filter(i=>rows[i]&&!items[i]?.tableCell&&!items[i]?.rotated);
      const gaps=voters.slice(1).map((i,k)=>{const p=rows[voters[k]],r=rows[i];return p&&r&&Math.abs(p.x-r.x)<height*3&&p.y>r.y?p.y-r.y:null;}).filter(n=>n>height*.5&&n<height*3);
      models.set(page,{height,columnWidth:median(voters.filter(i=>texts[i].length>=50&&Math.abs(rows[i].height-height)<height*.1).map(i=>rows[i].right-rows[i].x)),lineGap:median(gaps)||height*1.3,typography:{source,samples:eligible.length,supportPages:support},contents:indexes.some(i=>/^\s*(?:table\s+of\s+contents|contents|目录|目次)\s*[:：]?\s*$/i.test(texts[i]))});
    }
    const roles=texts.map(()=>({kind:'body',evidence:[]})),headings=[],candidates=[];
    // A caption alone does not establish all the following text as a table.
    // Require repeated compact numeric rows and stop before ordinary prose.
    for(let i=0;i<items.length;i++){
      const text=texts[i].trim(),model=models.get(items[i]?.page??0),r=rows[i];
      if(pageFolio(items[i],text)){roles[i]={kind:'page-furniture',evidence:['margin-folio-and-publisher-links']};continue;}
      if(items[i]?.manuscriptLineNumber){roles[i]={kind:'line-number',evidence:items[i].manuscriptLineNumber.evidence};continue;}
      if(/\.{3,}|…|·{3,}/.test(text)&&/\d+\s*$/.test(text)&&!isLikelyReferenceStart(text))roles[i]={kind:'contents',evidence:['contents-leaders']};
      const caption=/^(?:table|figure|fig\.?|chart|表|图)\s*(?:[A-Z]?\d+|[IVX]+)[.:：\s]/iu.test(text);
      if(!caption)continue;
      roles[i]={kind:'caption',evidence:['caption-label']};const found=[];
      for(let j=i+1;j<Math.min(items.length,i+50);j++){
        if(items[j]?.page!==items[i]?.page)break;
        const t=texts[j].trim(),cells=(t.match(/(?:^|\s)[-−]?\d*\.?\d+(?=\s|$)/g)||[]).length;
        const compact=t.length<150&&(cells>=2||/^(?:[A-Z]\d+|F\d+)\b/.test(t)&&cells>=1||/^(?:[A-Z]\d+\s+){2,}/.test(t));
        if(compact){found.push(j);continue;}
        if(found.length&&/^Note[.:]/i.test(t)&&t.length<180){found.push(j);break;}
        if(j>i+2||t.length>100)break;
      }
      if(found.filter(j=>!/^Note[.:]/i.test(texts[j])).length>=3)for(const j of found)roles[j]={kind:'table',evidence:['caption','repeated-numeric-rows']};
      if(r&&model&&r.height<model.height*.8)roles[i].evidence.push('small-type');
    }
    for(const [i,role]of contentsRoles(items,texts,rows,pages,models,roles))roles[i]=role;
    // Consecutive manuscript numbers need a stable narrow left column. Merely
    // seeing digits, superscripts or numbered references is insufficient.
    for(const [page,indexes]of pages){
      const model=models.get(page),numbered=indexes.filter(i=>/^\d{1,5}$/.test(texts[i].trim())&&rows[i]&&rows[i].x<(items[i].pageWidth||0)*.12&&rows[i].right-rows[i].x<model.height*3);
      const run=numbered.filter((i,k)=>!k||Number(texts[i])===Number(texts[numbered[k-1]])+1);
      if(run.length>=5&&run.length>=numbered.length*.8&&Math.max(...run.map(i=>rows[i].x))-Math.min(...run.map(i=>rows[i].x))<model.height)for(const i of run)roles[i]={kind:'line-number',evidence:['consecutive-left-column']};
    }
    // Establish the title/byline-to-body transition before heading detection.
    // A familiar opening heading needs following ordinary prose; front matter
    // is retained as source content, with a separate structural role.
    const opening=['Introduction','Background','引言','绪论'];
    const followedByProse=i=>texts.slice(i+1,i+9).filter((text,k)=>{const r=rows[i+k+1];return r&&text.length>=40&&!isLikelyReferenceStart(text)&&/\p{Ll}|\p{Script=Han}/u.test(text);}).length>=2;
    let bodyStart=items.findIndex((item,i)=>rows[i]&&tokens?.matchPhrase?.(tokens.heading(texts[i]).text.replace(/[.:：]\s*$/,''),opening,{mode:'whole'})&&followedByProse(i));
    if(bodyStart<0)bodyStart=items.findIndex((item,i)=>rows[i]&&abstractTitle(texts[i])&&followedByProse(i));
    // Bilingual title/byline material can occur between two abstracts and the
    // introduction. Keep abstract entries within that front matter explicitly.
    const abstracts=new Map();
    for(let i=0;i<items.length&&(bodyStart<0||i<=bodyStart);i++){const title=abstractTitle(texts[i]);if(title&&roles[i].kind==='body')abstracts.set(i,title);}
    if(bodyStart>=0)for(let i=0;i<bodyStart;i++)if(rows[i]&&wordOutlineLevel(items[i])==null&&!/^\s*(?:chapter|part)\s+|^\s*第.+[章节]/iu.test(texts[i])&&roles[i].kind==='body')roles[i]={kind:'front-matter',evidence:['before-confirmed-body-opening'],bodyStart};
    const {blocks,rowToBlock}=structureBlocks(items,texts,rows,models,roles);
    for(let index=0;index<items.length;index++){
      const block=blocks[rowToBlock[index]];if(block.startIndex!==index)continue;
      const raw=texts[index],text=raw.replace(/\s+/g,' ').trim(),item=items[index],r=rows[index],model=models.get(item?.page??0);
      if(!text||text.length>300)continue;
      // Fragmented front-page bylines can begin with an affiliation marker
      // and end with another; they are not numbered section titles.
      if(item?.page===1&&/^\d+\s*[,&]\s*\p{Lu}[\p{L}'’.-]+\s+\p{Lu}[\p{L}'’.-]+\s*\d+\s*$/u.test(text))continue;
      if(roles[index].kind!=='body'&&!abstracts.has(index)){if(roles[index].kind==='front-matter')candidates.push({index,status:'front-matter-candidate',evidence:roles[index]});continue;}
      const view=tokens?.headingView?.(raw)||{text,range:[0,raw.length],marker:'',depth:null,numbering:null,variants:[{text,offsets:[],compacted:false}]};
      const content=view.variants[0].text.replace(/\s+/g,' ').trim(),before=texts[index-1]||'',p=rows[index-1];
      const referenceMatch=referenceHeadingMatch(raw);
      const gap=r&&p&&r.page===p.page&&Math.abs(p.x-r.x)<model.height*4?p.y-r.y:0;
      const bold=(item?.bolds||[]).reduce((n,[s,e])=>n+e-s,0)/Math.max(1,raw.length);
      const italic=(Array.isArray(item?.italics)?item.italics:[]).reduce((n,[s,e])=>n+e-s,0)/Math.max(1,raw.length);
      const face=structureFace(item,raw),previousFace=structureFace(items[index-1],before);
      const fontChanged=Boolean(face.font&&previousFace.font&&face.font!==previousFace.font);
      const family=[view.numbering,face.font,r?Math.round(r.height*2)/2:0,Math.round(face.bold),Math.round(face.italic),view.marker?'':content===content.toUpperCase()?'upper':'mixed',view.marker?.match(/[.)、]$/)?.[0]||''].join('|');
      const typographyFamily=[face.font,Math.round(face.bold),Math.round(face.italic)].join('|');
      const evidence={blockID:block.id,lineCount:block.lineIndexes.length,blockLength:block.text.length,blockEndEvidence:block.endEvidence||[],neighborBlockIDs:block.neighbors.map(i=>blocks[i].id),family,typographyFamily,numberPath:headingNumbers(view.marker,view.numbering),numbering:view.numbering,marker:view.marker,depth:view.depth,height:r?.height||null,baseline:model.height,gap,bold,italic,fontChanged,wordLevel:wordOutlineLevel(item)??null};
      if(isLikelyReferenceStart(text)&&!view.marker||/^https?:|^doi\s*:|^10\.\d{4,9}\//i.test(text)||hasPublicationDate(content))continue;
      const notice=inspectNoticeHeading(raw),known=tokens?.matchPhrase?.(content.replace(/[.:：]\s*$/,''),GENERAL_HEADINGS,{mode:'whole'})||abstracts.has(index);
      evidence.semanticHeading=Boolean(known);
      evidence.baselineEvidence=model.typography;
      evidence.referenceHeading=referenceMatch?{compacted:referenceMatch.compacted,text:referenceMatch.text}:null;
      let kind=null,inline=false,titleEnd=raw.trimEnd().length;
      const customHeading=Boolean(global.CitationRuleRuntime?.activeID&&global.CitationRuleRuntime.activeID!=='apa7');
      if(abstracts.has(index)){kind='section';inline=abstracts.get(index).inline;titleEnd=abstracts.get(index).end;evidence.semanticHeading=true;evidence.abstract=true;}
      else if((isReferenceHeading(raw)||!customHeading&&isReferenceHeadingCandidate(content)&&content.length<80&&!/[.!?。！？]/.test(content)&&(view.marker||typographicHeading(item,r,model,gap)))&&hasFollowingReference(items,index,getText))kind='references';
      else if(isReferenceEndHeading(raw))kind=/appendi|annex|附录/i.test(raw)?'appendix':'declaration';
      else if(notice&&postReferenceNoticeStart(items,index,getText)){kind=notice.kind==='supplement'?'auxiliary':'declaration';inline=!notice.whole;if(inline)titleEnd=notice.titleRange[1];}
      else if(wordOutlineLevel(item)!=null)kind='section';
      else if(known&&(index===bodyStart||!r||view.marker||wordOutlineLevel(item)!=null||bold>=.8||gap>model.lineGap*1.4))kind='section';
      const isChapter=/^\s*(?:chapter|part)\s+(?:\d+|[IVXLCDM]+|[A-Z])(?=\s|[.:：)–—-]|$)|^\s*第[一二三四五六七八九十百\d]+[章节部分]/iu.test(raw);
      evidence.neighborContrast=block.neighbors.filter(n=>{const b=blocks[n];return b.role==='body'&&b.face.bold<.4&&bold>=.8&&b.face.font!==block.face.font;}).map(n=>blocks[n].id);
      // At a page start or after a figure, the previous-row gap is unavailable.
      // Contrasting adjacent prose can propose the same heading face; later
      // format-family selection must still corroborate an unknown title.
      const typography=Boolean(r&&(r.height>=model.height*1.18&&gap>=model.height*.5||r.height>=model.height*1.3&&block.lineIndexes.length<=2&&face.italic<.4||bold>=.8&&gap>=model.lineGap*1.25||evidence.neighborContrast.length));
      evidence.typographicHeading=typography;
      const numbered=view.marker&&/\p{L}/u.test(content)&&content.length<130&&!/[!?。！？;]/.test(content)&&!/[.]\s*\p{Lu}/u.test(content);
      // A chapter/part must stand on its own typography and be followed by
      // ordinary prose. A reference continuation such as "Part I. Springer..."
      // shares the bibliography face and is followed by another entry.
      const chapterSupport=Boolean(evidence.wordLevel!=null||r&&model&&(r.height>=model.height*1.15||bold>=.6));
      let chapterProse=false;
      if(isChapter&&chapterSupport){
        for(let next=index+1;next<Math.min(items.length,index+8);next++){
          const tail=texts[next].trim();
          if(!tail)continue;
          if(isReferenceHeading(tail)||isReferenceEndHeading(tail)||postReferenceNoticeStart(items,next,getText))break;
          if(isLikelyReferenceStart(tail))continue;
          if(tail.length>=20&&/\p{Ll}|\p{Script=Han}/u.test(tail)){chapterProse=true;break;}
        }
      }
      evidence.chapterSupport=chapterSupport;
      evidence.chapterFollowingProse=chapterProse;
      if(!kind&&numbered)kind='section';
      if(!kind&&isChapter&&chapterSupport&&chapterProse)kind='chapter';
      if(!kind&&typography&&content.length<110&&content.split(/\s+/).length<=14&&!/[.!?。！？;]/.test(content)&&/^[('“‘\[]*[\p{Lu}\p{Script=Han}\d]/u.test(content))kind='section';
      // Inline headings need a real run boundary, not a familiar word at the
      // beginning of a sentence. The rest of this row remains body text.
      if(!kind&&item?.bolds?.some(([s])=>s===0)){
        const end=item.bolds.filter(([s])=>s===0).at(-1)[1],prefix=raw.slice(0,end).trim().replace(/[.:：]$/,'');
        if(end<raw.length&&tokens?.matchPhrase?.(tokens.heading(prefix).text,GENERAL_HEADINGS,{mode:'whole'})){kind='section';inline=true;titleEnd=end;}
      }
      if(!kind)continue;
      if(kind==='section'&&!inline&&!view.marker&&!typography&&!known&&evidence.wordLevel==null)continue;
      if(!inline&&kind==='section'&&evidence.wordLevel==null&&(block.text.length>300||block.lineIndexes.length>=3&&!typography&&!known||['letter','roman'].includes(view.numbering)&&block.lineIndexes.length>1&&!typography&&!known)){
        candidates.push({index,status:'rejected-body-block',kind,evidence});continue;
      }
      if(!inline&&kind==='section'&&view.marker&&evidence.wordLevel==null){
        const path=evidence.numberPath;
        const adjacent=block.neighbors.filter(n=>{
          const other=blocks[n],v=tokens?.heading?.(other.text),numbers=headingNumbers(v?.marker,v?.numbering);
          return other.role==='body'&&v?.numbering===view.numbering&&numbers.length===path.length&&path.length&&path.slice(0,-1).every((n,k)=>n===numbers[k])&&Math.abs(path.at(-1)-numbers.at(-1))===1&&other.face.font===block.face.font&&Math.abs(other.face.bold-block.face.bold)<.3&&Math.abs(other.face.italic-block.face.italic)<.3&&Math.abs((other.height||0)-(block.height||0))<.6;
        });
        if(adjacent.length){evidence.localListNeighbors=adjacent.map(n=>blocks[n].id);candidates.push({index,status:'rejected-local-numbered-list',kind,evidence});continue;}
      }
      // An unfinished bibliography header protects a wrapped reference title.
      if(new RegExp('^'+AUTHOR_HEADER+'\\s*'+DATE_SUFFIX+'[.。]?\\s*$','u').test(before.trim()))continue;
      const h={id:'section-'+index,index,kind,title:String(getText(item)||'').slice(0,titleEnd),displayTitle:kind==='references'?referenceMatch?.text||null:null,titleRange:[0,titleEnd],inline,numbering:view.numbering,marker:view.marker,numberDepth:view.depth,evidence,level:1,parentID:null,children:[],sourceSpans:[...(item?.sourceSpans||[])],outlineVisible:!(kind==='declaration'&&isReferenceEndHeading(raw)),weakNumbering:kind==='section'&&!inline&&!known&&!typography&&!chapterSupport&&evidence.wordLevel==null&&Boolean(view.marker)};
      headings.push(h);candidates.push({index,status:'accepted',kind,evidence});
    }
    // A title consumes its already formed block, never another candidate's row.
    for(const h of headings){
      const block=blocks[rowToBlock[h.index]];h.headingEndIndex=h.inline?h.index:block.endIndex;
      h.titleSourceRanges=h.inline?[{index:h.index,range:h.titleRange.slice()}]:block.sourceRanges.map(r=>({index:r.index,range:r.range.slice()}));
      if(!h.inline&&block.lineIndexes.length>1){h.title=block.lineIndexes.map(i=>String(getText(items[i])||'')).join(' ');h.sourceSpans=[...block.sourceSpans];}
      if(h.kind==='references'){const match=referenceHeadingMatch(h.title||raw);h.displayTitle=match?.text||h.displayTitle;}
      if(h.inline)h.sourceSpans=h.sourceSpans.flatMap(span=>{
        const start=Math.max(span.start,h.titleRange[0]),end=Math.min(span.end,h.titleRange[1]);if(end<=start)return [];
        const fraction=(end-start)/(span.end-span.start);
        return [{...span,start,end,x:span.x+span.width*(start-span.start)/(span.end-span.start),width:span.width*fraction}];
      });
    }
    // Establish the numbering graph before filtering body-sized candidates.
    // Siblings share a format family; a parent/child path can change face (for
    // example, Chinese third-level headings in a different typeface). Local
    // lists and prose blocks have already been kept outside this graph.
    for(const h of headings){
      const path=h.evidence.numberPath;
      h.evidence.sequenceSupport=headings.filter(other=>other!==h&&h.numbering===other.numbering&&path.length&&other.evidence.numberPath.length&&(
        other.evidence.family===h.evidence.family&&path.length===other.evidence.numberPath.length&&path.slice(0,-1).every((n,i)=>n===other.evidence.numberPath[i])&&Math.abs(path.at(-1)-other.evidence.numberPath.at(-1))===1||
        Math.abs(path.length-other.evidence.numberPath.length)===1&&path.slice(0,Math.min(path.length,other.evidence.numberPath.length)).every((n,i)=>n===other.evidence.numberPath[i])
      )).map(other=>other.index);
    }
    const anchored=new Set(headings.filter(h=>h.evidence.semanticHeading||h.evidence.typographicHeading||h.evidence.wordLevel!=null||h.kind==='chapter').map(h=>h.index));
    // An independently coherent multi-level sequence also supports unknown
    // section names. Isolated flat numbering still needs other evidence.
    for(const h of headings)if(h.numberDepth>1&&h.evidence.sequenceSupport.some(i=>headings.find(n=>n.index===i)?.numberDepth===h.numberDepth)&&h.evidence.sequenceSupport.some(i=>headings.find(n=>n.index===i)?.numberDepth===h.numberDepth-1))anchored.add(h.index);
    let added=true;
    while(added){added=false;for(const h of headings)if(!anchored.has(h.index)&&h.evidence.sequenceSupport.some(i=>anchored.has(i))){anchored.add(h.index);added=true;}}
    for(let i=headings.length-1;i>=0;i--){
      const h=headings[i],e=h.evidence;
      e.numberingConfirmed=Boolean(h.marker&&anchored.has(h.index));
      const bodyNumber=h.kind==='section'&&h.marker&&e.height&&e.height<=e.baseline+.1&&e.bold<.5&&e.italic<.5&&!e.semanticHeading&&e.wordLevel==null;
      const supported=anchored.has(h.index)||headings.some(other=>other!==h&&other.kind==='section'&&other.evidence.semanticHeading&&other.evidence.typographyFamily===e.typographyFamily&&Math.abs((other.evidence.height||0)-e.height)<=.6);
      if(bodyNumber&&!supported){candidates.find(c=>c.index===h.index).status='numbered-body-candidate';headings.splice(i,1);}
    }
    for(let i=headings.length-1;i>=0;i--)if(headings[i].weakNumbering&&!headings[i].evidence.sequenceSupport.length){const h=headings[i];candidates.find(c=>c.index===h.index).status='rejected-numbering-only';headings.splice(i,1);}
    // Unnumbered generic typography is a proposal. Corroborate it with an
    // independent heading using the same font/style family and close size.
    // This mirrors the original candidate/family-selection separation, rather
    // than treating every large short line as an accepted chapter.
    const compatible=(h,other)=>other!==h&&h.evidence.typographyFamily===other.evidence.typographyFamily&&Math.abs((h.evidence.height||0)-(other.evidence.height||0))<=.6;
    for(let i=headings.length-1;i>=0;i--){const h=headings[i];if(h.kind==='section'&&!h.marker&&!h.inline&&!h.evidence.semanticHeading&&h.evidence.wordLevel==null&&h.evidence.height&&!headings.some(other=>compatible(h,other))){candidates.find(c=>c.index===h.index).status='unconfirmed-format-family';headings.splice(i,1);}}
    const scales=[];for(const h of [...headings].filter(h=>['section','chapter','references'].includes(h.kind)&&!h.evidence.abstract&&!/^Abstract$|^Summary$|^摘要$/i.test(h.title)).sort((a,b)=>(b.evidence.height||0)-(a.evidence.height||0)))if(h.evidence.height&&!scales.some(n=>Math.abs(n-h.evidence.height)<Math.max(.2,h.evidence.baseline*.025)))scales.push(h.evidence.height);
    const stack=[];let chapter=false;
    for(const h of headings){
      if(h.kind==='chapter'){h.level=1;chapter=true;}
      else if(h.evidence.abstract||/^Abstract$|^Summary$|^摘要$/i.test(h.title.trim()))h.level=chapter?2:1;
      else if(h.evidence.wordLevel!=null)h.level=h.evidence.wordLevel+1;
      else if(h.numberDepth)h.level=h.numberDepth+(chapter?1:0);
      else h.level=Math.max(chapter?2:1,h.evidence.height?scales.findIndex(n=>Math.abs(n-h.evidence.height)<Math.max(.2,h.evidence.baseline*.025))+1:1);
      while(stack.length&&stack.at(-1).level>=h.level)stack.pop();
      const parent=stack.at(-1);if(parent){h.parentID=parent.id;parent.children.push(h.id);}stack.push(h);
    }
    for(let i=0;i<headings.length;i++){const h=headings[i];h.endIndex=headings.slice(i+1).find(n=>n.level<=h.level)?.index??items.length;}
    const byID=new Map(headings.map(h=>[h.id,h])),referenceRegions=[];
    const inheritsReferences=node=>{let parent=byID.get(node?.parentID);while(parent){if(parent.kind==='references')return true;parent=byID.get(parent.parentID);}return false;};
    for(const h of headings.filter(h=>h.kind==='references')){
      let parent=byID.get(h.parentID),inherited=false;while(parent){if(parent.kind==='references')inherited=true;parent=byID.get(parent.parentID);}
      if(inherited)continue;
      let end=h.endIndex;
      const headingCell=items[h.index]?.tablePath?.findLast(p=>p.type==='cell');
      if(headingCell){
        const outside=items.findIndex((item,i)=>i>h.index&&item?.tablePath?.findLast(p=>p.type==='cell')?.path!==headingCell.path);
        if(outside>h.index&&items.slice(h.index+1,outside).some(item=>sourceEvidence(getText(item)).strong))end=Math.min(end,outside);
      }
      for(const next of headings.filter(n=>n.index>h.index&&n.index<end)){
        const structural=['declaration','appendix','auxiliary'].includes(next.kind)||
          next.kind==='chapter'&&next.evidence.chapterSupport&&next.evidence.chapterFollowingProse||
          next.evidence.wordLevel!=null&&h.evidence.wordLevel==null;
        if(structural){end=next.index;break;}
      }
      for(let i=h.index+1;i<end;i++)if(editorialHistoryStart(items,i,getText)||postReferenceNoticeStart(items,i,getText)||authorBiographyStart(items,i,getText)||isReferenceEndHeading(texts[i])){end=i;break;}
      const excludedHeadings=headings.filter(n=>n.index>h.index&&n.index<end&&!n.inline&&(
        ['declaration','appendix','auxiliary'].includes(n.kind)||inheritsReferences(n)||n.evidence.wordLevel!=null
      )).flatMap(n=>Array.from({length:n.headingEndIndex-n.index+1},(_,k)=>n.index+k));
      // Keep the works in a recommended-reading list, excluding only its
      // standalone heading between a completed work and a new author header.
      for(let i=h.index+2;i+1<end;i++){
        if(/^(?:suggested|further|recommended)\s+readings?\s*[:：]?$/iu.test(texts[i])&&
          /[.。)]$|https?:\/\/\S+$/iu.test(texts[i-1])&&isLikelyReferenceStart(texts[i+1])&&!excludedHeadings.includes(i))excludedHeadings.push(i);
      }
      referenceRegions.push({found:true,headingIndex:h.index,referenceStart:h.index+1,referenceEnd:end,appendixIndex:end,sectionID:h.id,excludedHeadings,status:'confirmed',evidence:{kind:'section-tree',parentID:h.parentID,level:h.level}});
    }
    // A column can end with references while the neighboring column contains
    // declarations. Physical left-to-right order puts that notice between the
    // first fragment and the next page. Resume only an already confirmed
    // bibliography, after the notices or at the next page's beginning, with repeated entry evidence.
    for(const region of [...referenceRegions]){
      const page=items[region.headingIndex]?.page,stop=items[region.referenceEnd]?.page;
      if(!Number.isFinite(page)||stop!==page||!headings.some(h=>h.index===region.referenceEnd&&['declaration','auxiliary'].includes(h.kind)))continue;
      const lastNotice=headings.filter(h=>h.index>=region.referenceEnd&&items[h.index]?.page===page&&['declaration','auxiliary'].includes(h.kind)).at(-1)?.index??region.referenceEnd;
      const start=items.findIndex((item,i)=>i>lastNotice&&item?.page<=page+1&&isLikelyReferenceStart(texts[i]));
      if(start<0||items[start]?.page>page&&items.findIndex((item,i)=>i>lastNotice&&item?.page>page)!==start||referenceRegions.some(r=>start>=r.headingIndex&&start<r.referenceEnd))continue;
      let end=headings.find(h=>h.index>=start)?.index??items.length;
      for(let i=start;i<end;i++)if(editorialHistoryStart(items,i,getText)||postReferenceNoticeStart(items,i,getText)||isReferenceEndHeading(texts[i])){end=i;break;}
      const groups=groupReferenceLines(items.slice(start,end),getText),evidence=groups.map(g=>sourceEvidence(g.map(getText).join(' ')));
      if(evidence.length<2||!evidence[0].strong||evidence.filter(e=>e.strong).length/evidence.length<.8)continue;
      referenceRegions.push({found:true,headingIndex:start,referenceStart:start,referenceEnd:end,appendixIndex:end,sectionID:region.sectionID,excludedHeadings:[],evidence:{kind:'continued-section',continuedFrom:region.headingIndex,structuredEntries:evidence.filter(e=>e.strong).length}});
    }
    referenceRegions.sort((a,b)=>a.referenceStart-b.referenceStart);
    // Explicit self-citation instructions also occur on download covers and
    // after author biographies, independently of the bibliography's end.
    const citationNotices=[];
    for(let i=0;i<items.length;i++){
      const notice=citationInstructionAt(items,i,getText);
      if(notice){citationNotices.push(notice);for(let j=i;j<notice.end;j++)roles[j]={kind:'citation-notice',evidence:['explicit-instruction','bibliographic-identity']};i=notice.end-1;}
    }
    for(const region of referenceRegions){
      const start=region.referenceEnd;
      if(!authorBiographyStart(items,start,getText))continue;
      for(let j=start;j<items.length;j++){
        if(roles[j].kind==='citation-notice'||j>start&&headings.some(h=>h.index===j&&['references','chapter','appendix'].includes(h.kind)))break;
        roles[j]={kind:'author-biography',evidence:['named-person','professional-role','separated-paragraph']};
      }
    }
    for(let i=0;i<items.length;i++)if(/^[*†‡∗]\s*(?:studies|articles|publications|sources|references)\s+(?:included|used|marked)\b/i.test(texts[i])&&!hasPublicationDate(texts[i])&&texts.slice(Math.max(0,i-2),i).some(isReferenceHeading))roles[i]={kind:'reference-note',evidence:['bibliography-marker-legend']};
    for(const h of headings){
      const parent=byID.get(h.parentID);h.referenceInherited=h.kind==='references'||Boolean(parent?.referenceInherited);
      if(h.kind==='declaration'||h.kind==='auxiliary')h.notice=inspectNoticeHeading(h.title,h.children.length);
    }
    for(const h of headings)for(let i=h.index+1;i<=h.headingEndIndex;i++)roles[i]={kind:'heading-continuation',evidence:['structural-block'],headingIndex:h.index};
    return {version:'20261025-scholar-depth1',bodyStart,blocks,rowToBlock,headings,candidates,referenceRegions,citationNotices,roles,pageModels:[...models].map(([page,m])=>({page,...m}))};
  }

  function markBiographyTail(region,structure,items,getText){
    const start=region.referenceEnd;
    if(!authorBiographyStart(items,start,getText))return;
    for(let j=start;j<items.length;j++){
      if(structure.roles[j].kind==='citation-notice'||j>start&&structure.headings.some(h=>h.index===j&&['references','chapter','appendix'].includes(h.kind)))break;
      structure.roles[j]={kind:'author-biography',evidence:['named-person','professional-role','separated-paragraph']};
    }
  }

  // 对纯文本行、Word 段落和 PDF 行统一返回分段边界。
  function findDocumentSectionBounds(items=[],getText=item=>item&&item.text||""){
    const list=Array.isArray(items)?items:[];
    const structure=analyzeDocumentStructure(list,getText);
    // Discover a terminal bibliography inside each independently supported
    // chapter, before returning already headed regions elsewhere in the file.
    // A chapter's prose is never joined to the following chapter's references.
    const chapters=structure.headings.filter(h=>
      /^(?:\s*(?:chapter|part)\s+(?:\d+|[IVXLCDM]+|[A-Z])\b|\s*第[一二三四五六七八九十百\d]+[章节部分])/iu.test(h.title)&&
      (h.evidence.chapterSupport||!lineGeometry(list[h.index])&&h.evidence.sequenceSupport.length));
    for(let k=0;k<chapters.length;k++){
      const chapter=chapters[k],start=chapter.headingEndIndex+1,end=chapters[k+1]?.index??list.length;
      if(structure.referenceRegions.some(r=>r.headingIndex>=start&&r.headingIndex<end))continue;
      const hasProse=list.slice(start,Math.min(start+8,end)).some(item=>{
        const text=String(getText(item)||'');return text.length>=40&&!isLikelyReferenceStart(text)&&/\p{Ll}|\p{Script=Han}/u.test(text);
      });
      if(!hasProse)continue;
      const candidates=inferReferenceRegion(list.slice(start,end),getText);
      const confirmed=candidates.find(c=>c.status==='confirmed'&&
        structure.roles.slice(start+c.start,start+c.end).every(role=>!['contents','table','line-number','caption'].includes(role.kind)));
      if(!confirmed)continue;
      const region={found:true,inferred:true,status:'confirmed',headingIndex:start+confirmed.start,referenceStart:start+confirmed.start,
        referenceEnd:start+confirmed.end,appendixIndex:start+confirmed.end,sectionID:chapter.id,
        evidence:{...confirmed.evidence,kind:'chapter-terminal-entries',chapterIndex:chapter.index}};
      markBiographyTail(region,structure,list,getText);structure.referenceRegions.push(region);
    }
    structure.referenceRegions.sort((a,b)=>a.referenceStart-b.referenceStart);
    if(structure.referenceRegions.length){const first=structure.referenceRegions[0];return {...first,referenceRegions:structure.referenceRegions,structure};}
    let headingIndex=-1;
    for(let i=list.length-1;i>=0;i--){
      const text=String(getText(list[i])||"").trim();
      if(text.length<=80&&(isReferenceHeading(text)||isReferenceHeadingCandidate(text))&&hasFollowingReference(list,i,getText)){headingIndex=i;break;}
    }
    if(headingIndex<0){
      const first=list.findIndex(item=>String(getText(item)||'').trim());
      if(first>=0&&isLikelyReferenceStart(getText(list[first]))&&hasPublicationDate(getText(list[first]))){
        let end=list.length;
        for(let i=first+1;i<list.length;i++)if(isReferenceEndHeading(getText(list[i]))||editorialHistoryStart(list,i,getText)||postReferenceNoticeStart(list,i,getText)||authorBiographyStart(list,i,getText)){end=i;break;}
        const region={found:true,referenceOnly:true,headingIndex:first,referenceStart:first,referenceEnd:end,appendixIndex:end};
        markBiographyTail(region,structure,list,getText);structure.referenceRegions=[region];
        return {...region,referenceRegions:[region],structure};
      }
      const candidates=inferReferenceRegion(list,getText),confirmed=candidates.find(c=>c.status==='confirmed');
      if(confirmed){const region={found:true,inferred:true,headingIndex:confirmed.start,referenceStart:confirmed.start,referenceEnd:confirmed.end,appendixIndex:confirmed.end,candidates};
        markBiographyTail(region,structure,list,getText);structure.referenceRegions=[region];return {...region,referenceRegions:[region],structure};}
      return{found:false,headingIndex:-1,referenceStart:-1,referenceEnd:list.length,appendixIndex:-1,candidates};
    }
    let appendixIndex=list.length;
    for(let i=headingIndex+1;i<list.length;i++){
      if(isReferenceEndHeading(getText(list[i]))||editorialHistoryStart(list,i,getText)||postReferenceNoticeStart(list,i,getText)||authorBiographyStart(list,i,getText)){appendixIndex=i;break;}
    }
    return{found:true,headingIndex,referenceStart:headingIndex+1,referenceEnd:appendixIndex,appendixIndex};
  }

  function splitReferences(text=""){
    const source=normalizeBreaks(text),view=comparisonText(source);
    if(source===view)return splitReferenceView(source);
    const original=source.replace(/\s+/g,' ').trim(),comparison=comparisonText(original);
    let cursor=0;
    return splitReferenceView(view).map(entry=>{
      const needle=entry.replace(/\s+/g,' ').trim(),start=comparison.indexOf(needle,cursor);
      if(start<0)throw new Error('Reference comparison lost its source range');
      cursor=start+needle.length;return original.slice(start,cursor);
    });
  }

  function splitReferenceView(text=""){
    const normalized=normalizeBreaks(text),source=normalized.slice(0,referenceEndOffset(normalized));
    const sequence=markerSequence(source.split('\n'));
    const labelled=sequence.labelled;
    if(labelled)return source.split(/(?=^[ \t]*\[\s*[\p{L}\p{N}_:.\-]+\s*\]\s*)/mu).map(x=>x.trim()).filter(x=>x.length>=MIN_REFERENCE_LENGTH);
    const bracketed=source.match(/(?:^|\n|\s)\[\s*\d+\s*\]\s*/g);
    if(bracketed&&bracketed.length>=2&&sequence.numbered){
      return source.split(/(?=(?:^|\n|\s)\[\s*\d+\s*\]\s*)/).map(x=>x.trim()).filter(x=>x.length>=MIN_REFERENCE_LENGTH);
    }
    const numbered=source.match(new RegExp(NUMBERED_REFERENCE_RE.source,"gim"));
    if(numbered&&numbered.length>=2&&sequence.numbered){
      return source.split(/(?=^[ \t]*\d{1,6}[.)]\s+)/m).map(x=>x.trim()).filter(x=>x.length>=MIN_REFERENCE_LENGTH);
    }
    const out=[];
    let current=null,blankBefore=false;
    const sourceLines=source.split('\n').flatMap(raw=>{
      const cuts=[0,...confirmedLineStartOffsets({text:raw}).filter(offset=>offset>0),raw.length];
      return cuts.slice(0,-1).map((start,index)=>raw.slice(start,cuts[index+1]));
    });
    for(const rawLine of sourceLines){
      const line=rawLine.trim();
      if(!line){blankBefore=true;continue;}
      if(/^(?:\[\s*\d+\s*\]|\d{1,6}[.)]?)\s*$/.test(line)){
        if(current!==null&&!/^\[/.test(line)&&hasPublicationDate(current)&&!/^\s*(?:\[|\d+[.)])/.test(current))current+=" "+line;
        else {if(current!==null)out.push(current);current=line;}
        blankBefore=false;continue;
      }
      if(current===null){current=line;blankBefore=false;continue;}
      const indented=/^\s/.test(rawLine);
      const wordContinues=/\p{L}[\p{Pd}-]\s*$/u.test(current)&&/^\p{Ll}/u.test(line);
      const authorListContinues=!hasPublicationDate(current)&&!undatedReferenceStart(current)&&(AUTHOR_START_RE.test(current)||FORWARD_START_RE.test(current));
      if(!wordContinues&&!authorListContinues&&!publicationTail(line)&&((!indented&&isLikelyReferenceStart(line))||blankBefore&&hasPublicationDate(current))){out.push(current);current=line;}
      else current+=" "+line;
      blankBefore=false;
    }
    if(current!==null)out.push(current);

    let result=out.filter(x=>x.length>=MIN_REFERENCE_LENGTH);
    if(result.length<=1&&source.length>250){
      const cuts=[];
      const startRe=/([\s>\]})"']|^)((?:\d{1,3}[.)]\s|\[\s*\d+\s*\]\s)?[A-Z][a-z'’.-]+(?:-[A-Z][a-z]+)?,\s+(?:[A-Z]|\())/g;
      let match;
      while((match=startRe.exec(source))){
        const position=match.index+match[1].length;
        if(position>0)cuts.push(position);
      }
      if(cuts.length){
        const parts=[];
        let start=0;
        for(const cut of cuts){parts.push(source.slice(start,cut).trim());start=cut;}
        parts.push(source.slice(start).trim());
        const candidates=parts.filter(x=>x.length>=MIN_REFERENCE_LENGTH);
        if(candidates.length>1)result=candidates;
      }
    }
    return result;
  }

  function splitDocumentSections(text=""){
    const source=normalizeBreaks(text);
    const lines=source.split("\n");
    const bounds=findDocumentSectionBounds(lines,line=>line);
    if(!bounds.found){
      const notesOnly=/（(?:脚注|尾注)\s*[^：]+：/.test(source)||/(?:^|\n)\s*(?:footnotes|endnotes|notes|脚注|尾注|注释)\s*[:：]?\s*\n/i.test(source);
      return{found:notesOnly,body:source.trim(),references:'',heading:'',appendix:'',bounds};
    }
    const lineOffset=index=>lines.slice(0,index).reduce((n,line)=>n+line.length+1,0);
    const regions=bounds.referenceRegions||[bounds],bodyParts=[],referenceParts=[];let cursor=0;
    for(const region of regions){
      bodyParts.push(source.slice(cursor,lineOffset(region.headingIndex)).trim());
      referenceParts.push(lines.slice(region.referenceStart,region.referenceEnd).filter((line,i)=>!(region.excludedHeadings||[]).includes(region.referenceStart+i)).join('\n').trim());
      cursor=lineOffset(region.referenceEnd);
    }
    bodyParts.push(source.slice(cursor).trim());
    return{
      found:true,
      body:bodyParts.filter(Boolean).join("\n\n"),
      references:referenceParts.filter(Boolean).join('\n\n'),
      appendix:source.slice(cursor).trim(),
      heading:bounds.inferred||bounds.referenceOnly?'':lines[bounds.headingIndex].trim(),
      bounds
    };
  }

  // Compare indentation inside each PDF column, never across the whole page.
  // Missing coordinates or an absent hanging indent leave text detection active.
  function referenceLayouts(prepared){
    const layouts=new Map(),pages=new Map();
    let previousModels=[];
    for(const entry of prepared){
      const item=entry.item,spans=item?.sourceSpans,x=spans?.[0]?.x,y=item?.y,height=item?.height;
      if(pageFolio(item,entry.text))continue;
      if(!Number.isFinite(x)||!Number.isFinite(y)||!Number.isFinite(height)||height<=0||
        !Number.isFinite(item?.pageWidth)||!spans?.length||spans.some(s=>s.page!==item.page||Math.abs(s.y-spans[0].y)>height*.6))continue;
      const rows=pages.get(item.page)||[];rows.push({entry,x,y,height,width:item.pageWidth});pages.set(item.page,rows);
    }
    for(const [page,rows] of [...pages].sort((a,b)=>a[0]-b[0])){
      const columns=[];
      const models=[];
      for(const row of [...rows].sort((a,b)=>a.x-b.x)){
        let column=columns.at(-1);
        // A column's starts may differ by a hanging/first-line indent, not
        // by a fraction of the page width. Detached superscripts or short
        // line tails in the gutter must not shift the next column's margin.
        // Bound the whole cluster, so several fragments cannot bridge columns.
        if(!column||row.x-column[0].x>Math.max(1,row.height*4.5))columns.push(column=[]);
        column.push(row);
      }
      for(const column of columns){
        const base=Math.min(...column.map(r=>r.x));
        const median=values=>{const sorted=values.slice().sort((a,b)=>a-b);return sorted[Math.floor(sorted.length/2)]||0;};
        const scale=median(column.map(r=>r.height));
        // Separate repeated margin/continuation bands before classifying rows.
        // Glyph side bearings can shift real headers by 1-2 points; comparing
        // every row with the single leftmost glyph mistakes that for an indent.
        const sortedX=column.map(row=>row.x).sort((a,b)=>a-b);
        let split=null;
        for(let cut=2;cut<=sortedX.length-2;cut++){
          const gap=sortedX[cut]-sortedX[cut-1];
          if(gap>Math.max(.75,scale*.1)&&(!split||gap>split.gap))split={gap,threshold:(sortedX[cut-1]+sortedX[cut])/2-base};
        }
        const indentThreshold=split?.threshold??Math.max(.75,scale*.1);
        const side=row=>Number(row.x-base>indentThreshold);
        const hanging=column.some(r=>side(r)&&r.x-base<r.height*3.5);
        // Bibliographies also use first-line indentation: author rows move
        // right while continuations return to the left margin. Infer direction
        // from several author headers in this column, including wrapped lists.
        // A single unusual row must not reverse a hanging-indent bibliography.
        // A Chinese journal/year continuation can have the same short shape
        // as a personal name/date. Calibrate indentation with an author field
        // followed by its title, rather than with date-token recall alone.
        const headers=column.filter(r=>(!/^\p{Script=Han}/u.test(r.entry.text)&&referenceStartOffsets(r.entry.text)[0]===0)||AUTHOR_START_RE.test(r.entry.text)||LAST_AUTHOR_START_RE.test(r.entry.text)||HAN_LAYOUT_HEADER_RE.test(r.entry.text));
        const insetHeaders=headers.filter(r=>side(r)&&r.x-base<r.height*3.5);
        let firstLineIndent=hanging&&insetHeaders.length>=2&&insetHeaders.length>=headers.length*.75;
        const ys=[...column].sort((a,b)=>b.y-a.y),arrival=[[],[]];
        // Learn the direction from repeated geometric transitions too. This
        // allows unfamiliar/undated author fields to establish a local model.
        for(let i=1;i<ys.length;i++){
          const gap=ys[i-1].y-ys[i].y;
          if(side(ys[i])!==side(ys[i-1])&&gap>scale*.5&&gap<scale*4)arrival[side(ys[i])].push(gap);
        }
        const geometricDirection=arrival.every(gaps=>gaps.length>=2)&&Math.abs(median(arrival[0])-median(arrival[1]))>scale*.2;
        if(headers.length<2&&geometricDirection)firstLineIndent=median(arrival[1])>median(arrival[0]);
        const inherited=previousModels.find(model=>model.page===page-1&&model.columns===columns.length&&Math.abs(model.width-column[0].width)<scale*2&&Math.abs(model.base-base)<scale&&Math.abs(model.scale-scale)<scale*.15);
        if(headers.length<2&&!geometricDirection&&inherited)firstLineIndent=inherited.firstLineIndent;
        const insetRows=column.filter(row=>side(row)),marginRows=column.filter(row=>!side(row));
        const headerX=firstLineIndent?median((insetHeaders.length?insetHeaders:insetRows).map(row=>row.x)):base;
        const safeHeaderX=headerX;
        const gaps=ys.slice(1).map((r,i)=>ys[i].y-r.y).filter(g=>g>scale*.5&&g<scale*3);
        const lineGap=median(gaps)||inherited?.lineGap||scale*1.2;
        const patternSupport=headers.length>=2||geometricDirection||arrival.every(gaps=>gaps.length>=2)&&insetRows.length>=2&&marginRows.length>=2||Boolean(inherited?.patternSupport);
        const charWidth=median(column.flatMap(row=>(row.entry.item.sourceSpans||[]).map(span=>span.width/Math.max(1,span.end-span.start)).filter(width=>width>0)));
        if(patternSupport)models.push({page,columns:columns.length,width:column[0].width,base,scale,firstLineIndent,indent:safeHeaderX-base,lineGap,patternSupport});
        // `indented` marks the continuation side of the established pattern;
        // with first-line indentation that is the left, rather than right, side.
        for(const row of column)layouts.set(row.entry,{...row,base,hanging,lineGap,firstLineIndent,patternSupport,charWidth,inherited:headers.length<2&&Boolean(inherited),indented:hanging&&Boolean(firstLineIndent?!side(row):side(row))});
      }
      previousModels=models;
    }
    return layouts;
  }

  function referenceLineLayouts(items=[]){
    const prepared=items.map(item=>({item,text:comparisonText(item?.text||'')})),layouts=referenceLayouts(prepared);
    return prepared.map(entry=>{
      const row=layouts.get(entry);
      return row?{x:row.x,y:row.y,height:row.height,base:row.base,hanging:row.hanging,indented:row.indented,lineGap:row.lineGap,firstLineIndent:row.firstLineIndent,inherited:row.inherited,patternSupport:row.patternSupport,charWidth:row.charWidth}:null;
    });
  }

  // Repair interleaved bibliography columns locally. Body reading order and
  // original run geometry are never rewritten by this operation.
  function orderReferenceLines(items=[]){
    const layouts=referenceLineLayouts(items),pages=new Map();
    items.forEach((item,index)=>{const page=item.page||0;if(!pages.has(page))pages.set(page,[]);pages.get(page).push({item,index,layout:layouts[index]});});
    const result=[];
    for(const rows of pages.values()){
      if(rows.some(row=>!row.layout)){result.push(...rows.map(r=>r.item));continue;}
      const width=rows[0].item.pageWidth,bases=[...new Set(rows.map(r=>r.layout.base))].sort((a,b)=>a-b);
      if(bases.length!==2||bases[1]-bases[0]<width*.25||bases.some(base=>rows.filter(r=>r.layout.base===base).length<3)){result.push(...rows.map(r=>r.item));continue;}
      const switches=rows.slice(1).filter((row,i)=>row.layout.base!==rows[i].layout.base).length;
      if(switches<=1){result.push(...rows.map(r=>r.item));continue;}
      // Do not reinterpret overlapping wide blocks as two columns.
      const left=rows.filter(r=>r.layout.base===bases[0]);
      const overlapping=left.some(r=>(r.item.sourceSpans||[]).some(s=>s.x+s.width>bases[1]-r.layout.height));
      if(overlapping){result.push(...rows.map(r=>r.item));continue;}
      result.push(...[...rows].sort((a,b)=>a.layout.base-b.layout.base||b.layout.y-a.layout.y||a.index-b.index).map(row=>({...row.item,referenceReadingOrder:{originalIndex:row.index,column:bases.indexOf(row.layout.base)}})));
    }
    return result;
  }

  // A bracketed editorial insertion inside a title can look like a label.
  const titleInsertion=(prefix,tail)=>/\p{L}$/u.test(prefix)&&/^\[\p{Ll}+\]\s+\p{Ll}/u.test(tail);

  function confirmedLineStartOffsets(line,layout){
    const text=comparisonText(line?.text||''),candidates=referenceStartOffsets(text);
    return candidates.filter(offset=>{
      if(offset===0)return true;
      const prefix=text.slice(0,offset).trimEnd(),tail=text.slice(offset);
      // Text grammar proposes a boundary. Numbered markers, a completed link
      // or page range, or two complete entries on one row can confirm it.
      const marker=Boolean(referenceMarker(tail))||NUMBERED_REFERENCE_RE.test(tail);
      const completed=/(?:https?:\/\/\S+|doi:\S+|\b\d+\s*[–—-]\s*\d+\.)$/i.test(prefix);
      const completeEntry=candidates[0]===0&&hasPublicationDate(prefix)&&/[.)。]$/.test(prefix);
      // A column gap is measured between original PDF runs, not interpolated
      // coordinates inside a word. A continuation's ordinary indent is not a gap.
      const spans=line?.sourceSpans||[],next=spans.find(s=>s.start===offset);
      const previous=next&&spans.filter(s=>s.end<=offset).at(-1);
      const columnGap=previous&&next.x-previous.x-previous.width>Math.max(30,(line.pageWidth||0)*.08);
      if(!columnGap&&titleInsertion(prefix,tail))return false;
      if(layout?.indented&&!marker&&!completed&&!columnGap){
        // On an established continuation row, a title's capitals/year are
        // insufficient. Require an independent structured author header too.
        return Boolean(completeEntry&&(AUTHOR_START_RE.test(prefix)||LAST_AUTHOR_START_RE.test(prefix)||CHINESE_AUTHOR_START_RE.test(prefix)));
      }
      return Boolean(marker||completed||completeEntry||columnGap);
    });
  }

  // 富文本编辑器使用：返回原对象组成的条目组，从而保留斜体、粗体和页码。
  function groupReferenceLines(items=[],getText=item=>item&&item.text||"",options={}){
    const prepared=items.map(item=>({item,text:comparisonText((item?.listLabel?item.listLabel+" ":"")+String(getText(item)||"")).replace(/\s+/g," ").trim()}));
    const nonEmpty=prepared.filter(x=>x.text);
    if(!nonEmpty.length)return[];
    const sequence=markerSequence(nonEmpty.map(x=>x.text));
    const bracketMode=!options.mixedMarkers&&(sequence.labelled||sequence.numbered&&nonEmpty.filter(x=>/^\[\s*\d+\s*\]\s*/u.test(x.text)).length>=2);
    const numberMode=!options.mixedMarkers&&!bracketMode&&sequence.numbered;
    const layouts=referenceLayouts(prepared);
    // Import computes layout before clipping same-line candidates. A clipped
    // fragment must not establish a new column or change its original indent.
    for(const entry of prepared)if(entry.item?.referenceLayout)layouts.set(entry,{...entry.item.referenceLayout,entry});
    const groups=[];
    let current=[],blankBefore=false;
    const flush=()=>{
      if(current.length&&current.map(x=>x.text).join(" ").length>=MIN_REFERENCE_LENGTH)groups.push(current.map(x=>x.item));
      current=[];
    };
    for(let index=0;index<prepared.length;index++){
      const entry=prepared[index];
      if(!entry.text){blankBefore=true;continue;}
      if(/^(?:\[\s*\d+\s*\]|\d{1,6}[.)]?)\s*$/.test(entry.text)){
        const previousText=current.map(x=>x.text).join(" ");
        // Page/article numbers at the end of an author-date entry are continuations.
        const continuation=!/^\[/.test(entry.text)&&current.length&&(/\d\s*[-–—]\s*$/.test(previousText)||bracketMode||!numberMode&&!/^\s*(?:\[|\d+[.)])/.test(previousText)&&
          (hasPublicationDate(previousText)||referenceStartOffsets(previousText)[0]===0));
        if(!continuation)flush();
        current.push(entry);blankBefore=false;continue;
      }
      let starts=false;
      if(bracketMode)starts=Boolean(referenceMarker(entry.text));
      else if(numberMode)starts=NUMBERED_REFERENCE_RE.test(entry.text);
      else {
        starts=isLikelyReferenceStart(entry.text);
        if(!starts&&CHINESE_AUTHOR_START_RE.test(entry.text)){
          const header=prepared.slice(index,index+8).map(x=>x.text).join(" ").slice(0,1200);
          // A real wrapped Chinese entry has its own publication/type evidence
          // before the next author header, rather than borrowing the next date.
          const next=prepared.slice(index+1,index+8).findIndex(x=>isLikelyReferenceStart(x.text));
          const candidate=next<0?header:prepared.slice(index,index+next+1).map(x=>x.text).join(" ");
          starts=isLikelyReferenceStart(candidate);
        }
        if(!starts&&(AUTHOR_START_RE.test(entry.text)||LAST_AUTHOR_START_RE.test(entry.text)||FORWARD_START_RE.test(entry.text))){
          const header=prepared.slice(index,index+8).map(x=>x.text).join(" ").slice(0,1200);
          starts=referenceStartOffsets(header)[0]===0 || /(?:[,;&]|\band)\s*[\p{Lu}][\p{L}\p{M}\p{Pd}]*[\p{Pd}-]\s*$/u.test(entry.text);
        }
      }
      const previous=current.length?current[current.length-1].text:"";
      // 作者名单未读到年份时，下一行仍属于该名单。已读到年份后，
      // 题名/卷期行末的逗号不能阻止下一条参考文献开始。
      const currentText=current.map(x=>x.text).join(" ");
      // A repeated marker convention is useful evidence, not permission to
      // absorb a complete unnumbered entry into its preceding numbered item.
      if((bracketMode||numberMode)&&current.length&&hasPublicationDate(currentText)&&hasPublicationDate(entry.text)&&
        (AUTHOR_START_RE.test(entry.text)||LAST_AUTHOR_START_RE.test(entry.text)||FORWARD_START_RE.test(entry.text)||namedSourceStart(entry.text)))starts=true;
      const authorListContinues=!bracketMode&&!numberMode&&!hasPublicationDate(currentText)&&!undatedReferenceStart(currentText)&&referenceStartOffsets(currentText)[0]!==0&&
        (AUTHOR_START_RE.test(currentText)||LAST_AUTHOR_START_RE.test(currentText)||FORWARD_START_RE.test(currentText)||/(?:[,&]|\band)\s*$/i.test(previous));
      const layout=layouts.get(entry),lastLayout=layouts.get(current.at(-1));
      const lineEvidence=lineBoundaryEvidence({...current.at(-1)?.item,text:previous},{...entry.item,text:entry.text},layout,lastLayout);
      const paragraphGap=lineEvidence.evidence.spacing;
      // A lowercase fragment after a line-end hyphen remains a continuation
      // even across blank space, columns and pages (Fi- / dler, As- / sociation).
      const wordContinues=lineEvidence.evidence.hyphen||(!bracketMode&&!blankBefore&&!entry.item?.referenceBoundary&&titleInsertion(previous,entry.text));
      // In a hanging-indent bibliography the margin itself supplies a boundary,
      // including unfamiliar institution names and the first entry on a new page.
      // A date in the current entry keeps wrapped author lists together.
      const marginHeader=[entry.text];
      if(layout?.hanging&&!layout.indented){
        for(let next=index+1;next<Math.min(prepared.length,index+8);next++){
          const following=prepared[next],followingLayout=layouts.get(following);
          if(followingLayout?.hanging&&!followingLayout.indented||followingLayout&&Math.abs(followingLayout.base-layout.base)>layout.height*2)break;
          marginHeader.push(following.text);
        }
      }
      // A new date may wrap with the author field. Do not borrow a date from
      // the next margin row or interpret the digits of a DOI/URL as a date.
      const unnamedMargin=layout?.hanging&&!layout.indented&&lastLayout?.indented&&hasPublicationDate(currentText)&&
        /^[\p{Lu}\p{Script=Han}]/u.test(entry.text)&&!/^https?:|^doi\s*:/i.test(entry.text)&&
        !AUTHOR_START_RE.test(entry.text)&&!LAST_AUTHOR_START_RE.test(entry.text)&&!FORWARD_START_RE.test(entry.text);
      const marginStart=layout?.hanging&&!layout.indented&&hasPublicationDate(currentText)&&
        (hasPublicationDate(marginHeader.join(' '))||unnamedMargin);
      // Use the author/date evidence already checked above. Scanning a fresh
      // lookahead here could borrow the next entry's year for a Chinese title
      // continuation. A separated, complete author header also supplies a new
      // boundary when its first row has a different indent from earlier entries.
      const layoutStart=!bracketMode&&!numberMode&&(marginStart||paragraphGap&&starts);
      // A textual boundary already found inside a flattened PDF line is stronger
      // evidence than its clipped x-coordinate, which may resemble indentation.
      const explicitBoundary=entry.item?.referenceBoundary===true;
      if(explicitBoundary)starts=true;
      else if(layout?.indented&&!bracketMode&&!numberMode)starts=false;
      const blankStart=blankBefore&&!bracketMode&&!numberMode&&hasPublicationDate(currentText);
      const geometryStart=!bracketMode&&!numberMode&&lineEvidence.status==='new-entry'&&lineEvidence.evidence.entryMargin;
      // An unreadable date does not turn an entire, completed multi-line work
      // into an unfinished author list. Geometry can establish its next entry
      // independently; a genuinely open author list still keeps its protection.
      const unfinished=!explicitBoundary&&authorListContinues&&!(geometryStart&&current.length>=2&&
        lineEvidence.evidence.terminal&&!lineEvidence.evidence.unfinishedAuthors);
      if(current.length&&(starts||layoutStart||geometryStart||blankStart)&&!unfinished&&!wordContinues&&(!publicationTail(entry.text)||explicitBoundary)&&!/^(?:\[\s*\d+\s*\]|\d{1,6}[.)]?)\s*$/.test(currentText))flush();
      current.push(entry);
      blankBefore=false;
    }
    flush();
    return groups;
  }

  function wrappedDoiContinuation(before,after){
    // A DOI can wrap after its slash or inside its suffix. The suffix may
    // start with uppercase letters and a year, but has no author/date header.
    // Require the printed DOI prefix immediately before a single suffix token;
    // a following reference or prose line must retain its own boundary evidence.
    return /\b10\.\d{4,9}\/\S*$/i.test(String(before).trim())&&
      /^[A-Z0-9][A-Z0-9._;()/:+%\-]*$/i.test(String(after).trim())&&
      /[A-Z]/i.test(after)&&/[.\/_\-]/.test(after);
  }

  function lineBoundaryEvidence(previous,line,layout,lastLayout){
    const before=comparisonText(previous?.text||''),after=comparisonText(line?.text||'');
    const sameColumn=layout&&lastLayout&&previous.page===line.page&&Math.abs(layout.base-lastLayout.base)<layout.height;
    const gap=sameColumn?lastLayout.y-layout.y:null;
    const spacing=Boolean(gap&&gap>Math.max(layout.lineGap*1.35,layout.height*1.65));
    const hyphen=/[\p{L}][\p{Pd}-]\s*$/u.test(before)&&/^\p{Ll}/u.test(after);
    const doiContinuation=wrappedDoiContinuation(before,after);
    const link=/^https?:|^doi\s*:|^10\.\d{4,9}\//i.test(after)||doiContinuation;
    const a=previous?.sourceSpans?.at(-1),b=line?.sourceSpans?.[0];
    const fontChange=Boolean(a?.fontName&&b?.fontName&&a.fontName!==b.fontName);
    const scaleChange=Boolean(a?.height&&b?.height&&Math.abs(a.height-b.height)>a.height*.2);
    const authorHeader=AUTHOR_START_RE.test(after)||LAST_AUTHOR_START_RE.test(after)||FORWARD_START_RE.test(after)||CHINESE_AUTHOR_START_RE.test(after);
    const numbered=Boolean(referenceMarker(after))||NUMBERED_REFERENCE_RE.test(after);
    const entryMargin=Boolean(layout?.hanging&&layout.patternSupport&&!layout.indented&&
      (lastLayout?.indented||layout.firstLineIndent||spacing));
    const evidence={sameColumn:Boolean(sameColumn),gap,lineGap:layout?.lineGap||null,spacing,hyphen,link,doiContinuation,fontChange,scaleChange,authorHeader,numbered,entryMargin,layoutConfirmed:Boolean(layout?.patternSupport),continuationIndent:Boolean(layout?.indented),terminal:/[.。)]$/.test(before),unfinishedAuthors:!hasPublicationDate(before)&&/(?:[,;&]|\band)\s*$/.test(before)};
    const status=hyphen||link||evidence.unfinishedAuthors?'continuation':entryMargin||numbered||authorHeader&&hasPublicationDate(after)&&spacing?'new-entry':layout?.hanging&&layout.patternSupport&&layout.indented?'continuation':'uncertain';
    return {status,evidence};
  }

  // Revisit only uncertain internal boundaries, once, using independent
  // printed author/date evidence. Never optimize against the number of errors.
  function boundedReferenceTail(items,index,getText,layouts=[]){
    const selected=[];
    for(let i=index;i<Math.min(items.length,index+8);i++){
      const text=String(getText(items[i])||'');
      // Like the reader's line iterator, stop at the next independently
      // established entry margin. A title continuation cannot borrow that
      // entry's date just because its author syntax is still unfamiliar.
      if(i>index&&(referenceMarker(text)||isLikelyReferenceStart(text)||items[i]?.referenceBoundary||layouts[i]?.hanging&&!layouts[i].indented))break;
      selected.push(text);
      if(selected.join(' ').length>=1200)break;
    }
    return selected.join(' ').slice(0,1200);
  }
  function recalledHeader(text,recall){
    const first=tokens?.recallNameTokens(text)?.[0];
    return Boolean(first&&first.range[0]<8&&recall.some(hit=>hit.headerMatch!==false&&hit.score>=2&&hit.tokens.some(t=>t.key===first.key)));
  }
  // Recognition and identity checking have different contracts. A local break
  // plus independent printed header/year evidence can split a candidate even
  // when its author grammar is unknown or it is never cited. A body hit helps
  // only at an unresolved break; it cannot overrule a hard continuation.
  function resolveReferenceBreak(prefix,after,evidence,recall){
    const bodyHeader=recalledHeader(after,recall);
    const blocked=evidence.link||evidence.hyphen||evidence.unfinishedAuthors||publicationTail(after);
    const priorEntry=hasPublicationDate(prefix)||undatedReferenceStart(prefix);
    const separation=evidence.spacing||evidence.paragraphBreak&&!evidence.continuationIndent||
      !evidence.layoutConfirmed&&!evidence.continuationIndent;
    const independentHeader=isLikelyReferenceStart(after);
    const separate=Boolean(!blocked&&priorEntry&&
      (bodyHeader&&(separation||sourceEvidence(after).strong)||independentHeader&&evidence.spacing));
    return {separate,bodyHeader,independentHeader,blocked};
  }
  function analyzeReferenceBoundaries(items=[],getText=item=>item&&item.text||'',options={}){
    const initial=groupReferenceLines(items,getText),layouts=referenceLineLayouts(items),positions=new Map(items.map((item,index)=>[item,index]));
    const recallIndex=options.authorYearIndex||tokens?.authorYearIndex(options.body||'');
    const boundaries=[],groups=[],lineDecisions=[];
    for(const group of initial){
      let current=[];
      for(const item of group){
        const index=positions.get(item),text=comparisonText(getText(item)||'');
        const prefix=current.map(getText).join(' '),layout=layouts[index];
        let decision=null;
        const previous=index>0?items[index-1]:null;
        if(previous){const evaluated=lineBoundaryEvidence(previous,item,layout,layouts[index-1]);lineDecisions.push({index,...evaluated,sourceSpans:item.sourceSpans||[]});}
        const evaluated=previous?lineBoundaryEvidence(previous,item,layout,layouts[index-1]):null;
        const conflict=current.length&&isLikelyReferenceStart(text)&&hasPublicationDate(prefix)&&hasPublicationDate(text)&&layout?.indented;
        const weak=current.length&&hasPublicationDate(prefix)&&!isLikelyReferenceStart(text)&&/^[\p{Lu}\p{Script=Han}]/u.test(text)&&evaluated?.evidence.spacing&&(evaluated.evidence.fontChange||evaluated.evidence.scaleChange)&&!evaluated.evidence.link&&!evaluated.evidence.hyphen;
        const after=boundedReferenceTail(items,index,getText,layouts);
        const recall=current.length&&(layout?.indented||evaluated?.evidence.spacing)&&!evaluated?.evidence.link&&!evaluated?.evidence.hyphen&&!evaluated?.evidence.unfinishedAuthors?tokens?.recallReference(after,recallIndex)||[]:[];
        const recalled=current.length&&recalledHeader(text,recall);
        if((conflict||weak||recalled)&&!evaluated.evidence.link){
          const resolved=resolveReferenceBreak(prefix,after,evaluated.evidence,recall),separate=resolved.separate;
          decision={index,status:separate?'new-entry':'uncertain',range:[positions.get(group[0]),index],
            alternatives:[{kind:'merge',lines:[positions.get(group[0]),positions.get(group.at(-1))+1]},{kind:'split',at:index}],
            raw:{before:prefix,after:recall.length?after:text},sourceSpans:item.sourceSpans||[],
            evidence:{...evaluated.evidence,authorDate:Boolean(conflict),bodyAuthorDate:resolved.bodyHeader,independentHeader:resolved.independentHeader,recall,recallPasses:recallIndex?.passes||0},passes:1};
          boundaries.push(decision);
          if(separate){groups.push(current);current=[];}
        }
        current.push(item);
      }
      if(current.length)groups.push(current);
    }
    // Report the decision actually used by grouping, together with its cues.
    // A wrapped author header can look like a start in isolation.
    const membership=new Map();groups.forEach((group,index)=>group.forEach(item=>membership.set(item,index)));
    const alternatives=new Map(boundaries.map(boundary=>[boundary.index,boundary.status]));
    for(const decision of lineDecisions)decision.status=alternatives.get(decision.index)||(membership.get(items[decision.index])===membership.get(items[decision.index-1])?'continuation':'new-entry');
    return {groups,boundaries,lineDecisions};
  }

  // Word supplies paragraph properties instead of page coordinates. Keep the
  // same textual grammar and continuation safeguards, with source-specific cues.
  function analyzeWordReferenceBoundaries(items=[],options={}) {
    const recallIndex=options.authorYearIndex||tokens?.authorYearIndex(options.body||'');
    const signature=p=>JSON.stringify([p.wordLayout?.styleName,p.wordLayout?.marginStart,p.wordLayout?.textIndent]);
    const profiles=new Map();
    for(const p of items)if(p.text&&(isLikelyReferenceStart(p.text)&&hasPublicationDate(p.text)||
      p.wordLayout?.textIndent<0&&/bibliograph|reference|参考/i.test(p.wordLayout?.styleName||''))){
      const key=signature(p),profile=profiles.get(key)||{paragraphs:new Set(),layout:p.wordLayout};
      profile.paragraphs.add(p.paragraphID);profiles.set(key,profile);
    }
    const models=[...profiles.values()].filter(p=>p.paragraphs.size>=2&&p.layout&&(p.layout.textIndent<0||/bibliograph|reference|参考/i.test(p.layout.styleName||'')));
    const prepared=[],evidences=[];
    for(let i=0;i<items.length;i++){
      const p=items[i],before=items[i-1],w=p.wordLayout||{},v=before?.wordLayout||{},known=isLikelyReferenceStart(p.text);
      const sameParagraph=Boolean(before&&p.paragraphID===before.paragraphID);
      const profile=profiles.get(signature(p)),entryPattern=Boolean(profile?.paragraphs.size>=2&&(w.textIndent<0||/bibliograph|reference|参考/i.test(w.styleName||'')));
      const baseline=models.find(m=>m.layout.styleName===w.styleName)||models[0];
      const firstPosition=(w.marginStart||0)+(w.textIndent||0),modelPosition=(baseline?.layout.marginStart||0)+(baseline?.layout.textIndent||0);
      const continuationIndent=Boolean(before&&!sameParagraph&&baseline&&firstPosition>modelPosition+5&&!entryPattern&&!p.listLabel);
      const doiContinuation=wrappedDoiContinuation(before?.text||'',p.text);
      const link=/^(?:https?:|doi\s*:|10\.\d{4,9}\/)/i.test(p.text)||doiContinuation;
      const hyphen=/[\p{L}][\p{Pd}-]\s*$/u.test(before?.text||'')&&/^\p{Ll}/u.test(p.text);
      const unfinishedAuthors=Boolean(before&&!hasPublicationDate(before.text)&&/(?:[,;&]|\band)\s*$/i.test(before.text));
      const blankBefore=Boolean(before&&!before.text);
      const spacing=!sameParagraph&&((w.spaceBefore||0)+(v.spaceAfter||0)>3||blankBefore);
      const a=before?.formatRuns?.at(-1),b=p.formatRuns?.[0];
      const fontChange=Boolean(a?.fontName&&b?.fontName&&a.fontName!==b.fontName);
      const scaleChange=Boolean(a?.fontSize&&b?.fontSize&&Math.abs(a.fontSize-b.fontSize)>a.fontSize*.2);
      const cell=p.tablePath?.filter(t=>t.type==='cell').at(-1)?.path,priorCell=before?.tablePath?.filter(t=>t.type==='cell').at(-1)?.path;
      const tableCellChange=Boolean(cell&&priorCell&&cell!==priorCell);
      const structuralStart=Boolean(before&&!sameParagraph&&entryPattern&&!link&&!hyphen&&!unfinishedAuthors&&/^[\p{Lu}\p{Script=Han}]/u.test(p.text));
      evidences.push({source:'word',paragraphBreak:!!before&&!sameParagraph,entryPattern,continuationIndent,spacing,fontChange,scaleChange,tableCellChange,sectionChange:!!before&&p.sectionID!==before.sectionID,columns:p.columns?.numberOfColumns||1,authorHeader:known,numbered:!!p.listLabel,link,doiContinuation,hyphen,unfinishedAuthors});
      prepared.push({...p,referenceBoundary:p.referenceBoundary||structuralStart||Boolean(p.listLabel),
        referenceLayout:continuationIndent?{indented:true,word:true}:null});
    }
    const initial=groupReferenceLines(prepared,p=>p.text,{mixedMarkers:true}),positions=new Map(prepared.map((p,i)=>[p,i])),groups=[],boundaries=[];
    for(const group of initial){
      let current=[];
      for(const p of group){
        const index=positions.get(p),evidence=evidences[index],prefix=current.map(p=>p.text).join(' ');
        const conflict=current.length&&evidence.continuationIndent&&evidence.authorHeader&&hasPublicationDate(prefix)&&hasPublicationDate(p.text);
        const weak=current.length&&!evidence.authorHeader&&!evidence.link&&!evidence.hyphen&&!evidence.unfinishedAuthors&&hasPublicationDate(prefix)&&evidence.paragraphBreak&&(evidence.tableCellChange||evidence.spacing&&(evidence.fontChange||evidence.scaleChange))&&/^[\p{Lu}\p{Script=Han}]/u.test(p.text);
        const after=boundedReferenceTail(prepared,index,p=>p.text);
        const recall=current.length&&evidence.paragraphBreak&&(evidence.continuationIndent||evidence.spacing||evidence.tableCellChange)&&!evidence.link&&!evidence.hyphen&&!evidence.unfinishedAuthors?tokens?.recallReference(after,recallIndex)||[]:[];
        const recalled=current.length&&recalledHeader(p.text,recall);
        if((conflict||weak||recalled)&&!evidence.link){
          const resolved=resolveReferenceBreak(prefix,after,evidence,recall),separate=resolved.separate;
          boundaries.push({index,status:separate?'new-entry':'uncertain',raw:{before:prefix,after:recall.length?after:p.text},evidence:{...evidence,bodyAuthorDate:resolved.bodyHeader,independentHeader:resolved.independentHeader,recall,recallPasses:recallIndex?.passes||0},alternatives:[{kind:'merge'},{kind:'split',at:index}],passes:1,wordSourceRanges:p.wordSourceRanges||[]});
          if(separate){groups.push(current.map(p=>items[positions.get(p)]));current=[];}
        }
        current.push(p);
      }
      if(current.length)groups.push(current.map(p=>items[positions.get(p)]));
    }
    const membership=new Map();groups.forEach((g,i)=>g.forEach(p=>membership.set(p,i)));
    const decisions=new Map(boundaries.map(b=>[b.index,b.status]));
    const lineDecisions=items.map((p,i)=>({index:i,status:decisions.get(i)||(i===0||membership.get(p)!==membership.get(items[i-1])?'new-entry':'continuation'),evidence:evidences[i],wordSourceRanges:p.wordSourceRanges||[]}));
    return {groups,boundaries,lineDecisions};
  }

  global.CitationReferenceSplitter=Object.freeze({
    MIN_REFERENCE_LENGTH,
    normalizeBreaks,
    isLikelyReferenceStart,
    referenceStartOffsets,
    isReferenceHeading,
    isReferenceEndHeading,
    inspectNoticeHeading,
    postReferenceNoticeStart,
    authorBiographyStart,
    analyzeDocumentStructure,
    findDocumentSectionBounds,
    splitReferences,
    splitDocumentSections,
    referenceLineLayouts,
    lineBoundaryEvidence,
    orderReferenceLines,
    confirmedLineStartOffsets,
    analyzeReferenceBoundaries,
    analyzeWordReferenceBoundaries,
    groupReferenceLines
  });
})(window);
