/* Local citation identity and correspondence, independent of formatting rules. */
(function(root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory(require('./citation-tokens.js'));
  else root.CitationConsistency = factory(root.CitationTokens);
})(typeof window === 'object' ? window : globalThis, function(tokens) {
  'use strict';
  const comparisonText=tokens?.comparisonText||String;
  const names = { 'author-date':'作者—年份', numeric:'数字编号', 'author-title':'作者／短标题／页码', label:'文献标签', note:'脚注／尾注', unknown:'尚未确定' };
  // Embedded PDF fonts can emit acute/caron/diaeresis glyphs as U+0013,
  // U+0014 or Euro before the base letter. Fold only inside Latin names;
  // ordinary spaces, currency amounts and unrelated controls stay distinct.
  // Normalize author identities only; source text and citation coordinates stay intact.
  const PDF_ACCENT_GLYPH='[\u0013\u0014€ˇ´ˊˋ¸˛¨ˆ˚˜`^~˘˙˝¯ˉ˚]';
  const PDF_ACCENT_RUN=PDF_ACCENT_GLYPH+'(?:\\s*'+PDF_ACCENT_GLYPH+')*';
  const FINAL_NAME_ACCENT=new RegExp('(?<=\\p{Script=Latin})\\s*'+PDF_ACCENT_RUN+'(?=\\s*(?:[,，;&.)§]|$)|\\s+(?:et\\s+al\\b|and\\b|等))','gu');
  const INTERNAL_NAME_ACCENT=new RegExp('(?<=\\p{Script=Latin})\\s*'+PDF_ACCENT_RUN+'\\s*(?=\\p{Script=Latin})','gu');
  const COMPOUND_NAME_ACCENT=new RegExp('(?<=\\p{Script=Latin}\\p{Pd})\\s*'+PDF_ACCENT_RUN+'\\s*(?=\\p{Lu})','gu');
  const EMPTY_NAME_ACCENT=new RegExp('(^|[,，;&])\\s*'+PDF_ACCENT_RUN+'(?=\\s*(?:[,，;&]|$))','gu');
  const foldPdfAccents = value => String(value || '')
    // A detached final accent belongs to the surname, not the following
    // "et al."/"and" token. Fold it before joining internal accent fragments.
    .replace(FINAL_NAME_ACCENT,'')
    .replace(/(?<=\p{Script=Latin})\s*\u0013\s*ı/gu,'i')
    .replace(INTERNAL_NAME_ACCENT,'')
    // A capital after a real compound-name dash can carry its own detached
    // accent. Keep the dash, rather than splitting the surname into two people.
    .replace(COMPOUND_NAME_ACCENT,'')
    // A detached glyph between the surname comma and publication year is
    // neither a given-name initial nor another author. This view is name-only.
    .replace(EMPTY_NAME_ACCENT,'$1');
  const norm = value => foldPdfAccents(value).replace(/(?<=\p{Script=Han})\s+(?=\p{Script=Han})/gu,'').replace(/(?<=\p{L})\s+(?=\p{M})/gu,'').replace(/(\p{M})\s+(?=\p{Ll})/gu,'$1').replace(/([\p{L}])\s*[ˇ´ˊˋ¸˛¨ˆ˚˜`^~˘˙˝¯ˉ˚]\s*(?=[\p{L}])/gu,'$1').replace(/([\p{L}])\p{Pd}\s+(?=\p{Lu})/gu,'$1-').replace(/([\p{L}])[-‐‑]\s+(?=\p{L})/gu,'$1').normalize('NFKD').replace(/\p{M}/gu,'').toLowerCase().replace(/[’']/g,'').replace(/[^\p{L}\p{N}]+/gu,' ').trim();
  const space = value => String(value || '').replace(/\s+/g,' ').trim();
  // Map fields parsed from a whitespace-normalized view back to the untouched
  // source. Field ranges use the same UTF-16 offsets as PDF/DOCX source spans.
  function normalizedSource(raw){
    let text='';const positions=[];
    for(const word of String(raw).matchAll(/\S+/gu)){
      if(text){text+=' ';positions.push([positions.at(-1)[1],word.index]);}
      for(let i=0;i<word[0].length;i++){text+=comparisonText(word[0][i]);positions.push([word.index+i,word.index+i+1]);}
    }
    return {text,field(start,end){
      while(start<end&&/\s/.test(text[start]))start++;
      while(end>start&&/\s/.test(text[end-1]))end--;
      if(end<=start||!positions[start]||!positions[end-1])return null;
      const range=[positions[start][0],positions[end-1][1]];
      return {text:String(raw).slice(...range),range};
    }};
  }
  const escape = value => String(value).replace(/[.*+?^${}()|[\]\\]/g,'\\$&');
  function authorInitialDetails(authors,source,reference=false){
    const seen=new Map(),initials='(?:\\p{L}\\p{M}*\\.\\s*(?:\\p{Pd}\\s*)?)+';
    return authors.map(author=>{
      const name=author.surname||'',index=seen.get(name)||0;seen.set(name,index+1);
      const expression=reference?'(?:^|[,;&]\\s*|\\band\\s+)'+escape(name)+'\\s*,\\s*('+initials+')':'('+initials+')'+escape(name)+'(?=$|[\\s,;&])';
      const matches=[...String(source||'').matchAll(new RegExp(expression,'giu'))],printed=matches[index]?.[1]||'';
      return {surname:name,initials:printed?printed.replace(/[^\p{L}\p{M}]/gu,'').toLowerCase():author.initial||'',complete:Boolean(printed)||!author.initial};
    });
  }
  const YEAR = tokens?.YEAR || '(?:1[5-9]\\d{2}|20\\d{2}|21\\d{2})[a-z]?';
  const DATE = tokens?.DATE || YEAR + '|n\\.\\s*d\\.(?:-[a-z])?|无日期|出版中|in\\s+press(?:-[a-z])?';
  const DATE_WITH_PAIR=tokens?.DATE_WITH_PAIR || '(?:'+DATE+')(?:\\s*/\\s*'+YEAR+'|\\s*[\\[［]\\s*'+YEAR+'\\s*[\\]］]|\\s*[-–—]\\s*'+YEAR+')?';
  const authorView=value=>tokens?.authorView?tokens.authorView(value):value;
  const ETAL=tokens?.ETAL||'et\\s+al\\.?',JOIN=tokens?.JOIN||'(?:and|&)';
  const PARTICLE=tokens?.PARTICLE||'(?:de|van|von|der|den|la|del|da|dos|vanden|vander|vonder|dem|ter|ten|du|des|di|della|le)';
  const locatorRanges=value=>tokens?.locators?.(value)||[];
  const dateInLocator=(value,date)=>locatorRanges(value).some(l=>date.index>=l.range[0]&&date.index<l.range[1]);
  const dateNorm = value => {
    const text=String(value || '').toLowerCase(),suffix=text.match(/-([a-z])$/)?.[0]||'';
    return /n\.\s*d\.|无日期/i.test(text)?'n.d.'+suffix:/出版中|in\s+press/i.test(text)?'in press'+suffix:text;
  };
  function citationDateFields(dates,source){
    const fields=[];
    for(let i=0;i<dates.length;i++){
      const current=dates[i],next=dates[i+1],year=dateNorm(current[1]);
      const between=next?source.slice(current.index+current[0].length,next.index):'';
      const slash=/^\s*\/\s*$/.test(between);
      const range=/^\s*[-–—]\s*$/.test(between);
      const bracket=next&&/^\s*[\[［]\s*$/.test(between)&&/^\s*[\]］]/.test(source.slice(next.index+next[0].length));
      if(next&&new RegExp('^'+YEAR+'$','i').test(current[1])&&new RegExp('^'+YEAR+'$','i').test(next[1])&&(slash||bracket||range)){
        const second=dateNorm(next[1]);fields.push(range?{year:second,yearRange:[year,second]}:{year:slash?second:year,yearPair:[year,second]});i++;
      }else {
        fields.push({year});
        // Elided suffixes share the preceding printed year: 2020a, b, c.
        // Keep the suffix itself as the source field; never rewrite the text.
        if(/^\d{4}[a-z]$/i.test(year)){
          let rest=source.slice(current.index+current[0].length,next?.index??source.length),suffix;
          while((suffix=rest.match(/^\s*[,，]\s*([a-z])(?=\s*[,，;；)）\]］]|\s*$)/i))){
            fields.push({year:year.slice(0,4)+suffix[1].toLowerCase(),abbreviatedDate:suffix[1]});
            rest=rest.slice(suffix[0].length);
          }
        }
      }
    }
    return fields;
  }
  const stripLinks = value => String(value).replace(/(?:https?:\/\/|doi\s*:\s*|10\.\d{4,9}\/)[^\s，,]+/gi,' ');
  // Keep this grammar aligned with reference-splitter's INITIALS: lowercase
  // particles (M.d.l.) and hyphenated components (C.-h.) belong to one author.
  const SPACING_ACCENT="(?:[\u0013\u0014€ˇ´ˊˋ¸˛¨ˆ˚˜`^~˘˙˝¯ˉ˚]|\\p{M})";
  // Unicode dashes can join a compound surname; keep them in the parsed
  // identity and source span instead of starting another author after them.
  const PDF_NAME_CHAR="[\\p{L}\\p{M}'’\\u0013ˇ´ˊˋ¸˛¨ˆ˚˜`^~˘˙˝¯ˉ˚\\p{Pd}.]";
  const PDF_NAME_TAIL="(?:"+PDF_NAME_CHAR+"|\\s*"+SPACING_ACCENT+"\\s*(?=\\p{L}))*";
  const PDF_WORD="[\\p{L}]"+PDF_NAME_TAIL, PDF_CAP_NAME="[\\p{Lu}]"+PDF_NAME_TAIL;
  const INITIALS=String.raw`\p{Lu}\p{M}*\.(?:\s*(?:\p{Pd}\s*)?[\p{Lu}\p{Ll}]\p{M}*\.|\s+(?:de|van|von|der|del|da)\s+\p{Lu}\p{M}*\.){0,5}\s*`;
  // Surname-first styles omit the comma and often the dots: Plantin J-C,
  // Edwards PN. Keep this grammar in the reference author field only.
  const LAST_INITIALS=String.raw`\p{Lu}\p{M}*\.?(?:\s*(?:\p{Pd}\s*)?\p{Lu}\p{M}*\.?){0,4}`;
  // Embedded fonts can leave a private-use glyph in an initial or surname.
  // Keep its position and the complete author team, without guessing a letter.
  const REFERENCE_LAST_INITIALS=LAST_INITIALS.replaceAll('\\p{Lu}','[\\p{Lu}\\p{Co}]');
  const INITIALS_LAST_AUTHOR=new RegExp('^(.+?)\\s+('+REFERENCE_LAST_INITIALS+')$','u');
  const LAST_INITIALS_ONLY=new RegExp('^'+REFERENCE_LAST_INITIALS+'$','u');
  const referenceInitial=raw=>/\p{Co}/u.test(raw[0])?{initial:'',initialUncertain:true}:{initial:raw[0].toLowerCase()};
  // A complete initials-based author field can establish that an earlier
  // N. D. token belongs to a person, with the publication date still to come.
  // Require real author separators so "n.d. A Study about 2020" cannot move
  // the publication date into the title just because it contains a year.
  const INITIALS_FIELD_SURNAME="[\\p{L}\\p{M}'’\\p{Pd}]+(?:\\s+(?:[\\p{Lu}][\\p{L}\\p{M}'’\\p{Pd}]*|de|van|von|der|den|la|del|da|dos))*";
  // APA-like author fields can lose the final initial's dot in PDF text
  // ("Fernández, M. J & Montanero, M."). Accept that one-letter component
  // only at an explicit author separator, date, or field end. A title word
  // must never be consumed just because it starts with a capital letter.
  const FIELD_INITIALS=INITIALS.replace('\\p{Lu}','[\\p{Lu}\\p{Ll}]')+
    '(?:\\s*(?:\\p{Pd}\\s*)?[\\p{Lu}\\p{Ll}]\\p{M}*(?=\\s*(?:[,;&]|\\band\\b|[（(]?\\s*(?:'+DATE+')(?=[\\s)）.,;:]|$)|$)))?';
  // A parenthesized given name after inverted initials annotates that person:
  // "Zhang, Y. (Olivia)" and "Yuan, R. (Eric)" still precede the date.
  // Restrict this to name words, excluding editor roles and date tokens.
  const GIVEN_NAME_ANNOTATION=String.raw`\(\s*(?![Ee](?:ds?|ditors?)\.?\s*\))\p{Lu}[\p{L}\p{M}'’\p{Pd}]{1,40}(?:\s+\p{Lu}[\p{L}\p{M}'’\p{Pd}]{1,40}){0,3}\s*\)`;
  const INVERTED_INITIALS_AUTHOR=INITIALS_FIELD_SURNAME+'\\s*,\\s*'+FIELD_INITIALS;
  const INITIALS_FIELD_AUTHOR='(?:'+INVERTED_INITIALS_AUTHOR+'(?:\\s*'+GIVEN_NAME_ANNOTATION+'[.]?)?\\s*|'+FIELD_INITIALS+INITIALS_FIELD_SURNAME+'|'+INITIALS_FIELD_SURNAME+'\\s+'+FIELD_INITIALS+')';
  const COMPLETE_INITIALS_FIELD=new RegExp('^\\s*'+INITIALS_FIELD_AUTHOR+'(?:\\s*[,;&]\\s*(?:(?:and|&)\\s+)?'+INITIALS_FIELD_AUTHOR+'|\\s+(?:and|&)\\s+'+INITIALS_FIELD_AUTHOR+')*\\s*[.]?\\s*$','u');
  const INSTITUTION_WORDS=/\b(?:university|association|organization|organisation|council|department|ministry|bureau|board|commission|institute|society|committee|school|foundation|agency|hospital|consortium|cent(?:er|re))\b/i;
  const institutionName=value=>INSTITUTION_WORDS.test(value) || /大学|组织|机构|委员会|教育部|国务院|研究院/.test(value);
  // Coordinated adjectives before an institutional noun are internal name
  // punctuation, not surname/given-name or coauthor separators. Require the
  // modifier grammar as well as the final noun; "Smith and Research Council"
  // and two separate institutions must still retain their author boundaries.
  const INSTITUTION_MODIFIER="\\p{Lu}[\\p{L}\\p{M}'’\\p{Pd}]*(?:al|ic|ive|ary|ory)";
  const INSTITUTION_CAP_WORD="\\p{Lu}[\\p{L}\\p{M}'’\\p{Pd}]*";
  const COORDINATED_INSTITUTION=new RegExp('(?<![\\p{L}\\p{M}])(?:'+INSTITUTION_CAP_WORD+'\\s+){0,12}'+INSTITUTION_MODIFIER+'(?:\\s*[,，]\\s*'+INSTITUTION_MODIFIER+'){0,8}(?:\\s*[,，])?\\s+and\\s+'+INSTITUTION_MODIFIER+'(?:\\s+'+INSTITUTION_CAP_WORD+'){1,8}(?=$|\\s*(?:[,，;&]|\\band\\b))','u');
  function coordinatedInstitution(value){
    const match=value.match(COORDINATED_INSTITUTION);
    return match&&INSTITUTION_WORDS.test(match[0].split(/\s+/).at(-1))?match:null;
  }
  function authorsFrom(head, reference = false) {
    head=comparisonText(head);
    if(!reference&&institutionName(head))head=head.replace(/\s*\[[A-Z][A-Z0-9&-]{1,19}\]\s*$/,'');
    // A PDF can omit the space before dotted given-name initials. This is a
    // reference-only field: the uppercase/dot transition supplies the boundary.
    if(reference)head=head.replace(/(?<=[\p{Ll}\p{M}])(?=\p{Lu}\p{M}*\.(?:\s*\p{Lu}\p{M}*\.?){0,5}(?:\s*[,;&]|\s*$))/gu,' ');
    // Footnote/corresponding-author symbols are not part of a name. They may be
    // printed before the first author or attached to a surname/initial.
    // A line-end hyphen can duplicate a compound surname's existing dash.
    // Fold only inside this author field, retaining the compound-name boundary.
    head = space(foldPdfAccents(head)).replace(/[*∗＊†‡§¶]/gu,' ').replace(/[ \t]{2,}/g,' ').replace(/(?:\.\s*){3}|…/g,' ').replace(/(?<=\p{L})\s+(?=\p{M})/gu,'').replace(/(\p{M})\s+(?=\p{Ll})/gu,'$1').replace(/([\p{L}])\s*[ˇ´ˊˋ¸˛¨ˆ˚˜`^~˘˙˝¯ˉ˚]\s*(?=[\p{L}])/gu,'$1').replace(/([\p{L}])\p{Pd}{1,2}\s+(?=\p{Lu})/gu,'$1-').replace(/([\p{L}])[-‐‑]\s+(?=\p{L})/gu,'$1').replace(/^[\s,，.;；:：]+|[\s,，;；:：]+$/g,'').replace(/\s*\((?:eds?|editors?)\.?\)\s*/gi,'').replace(/\bet\s+al\b\.?|等(?:人)?(?=[,，\s]*$)/gi,'').replace(/[,，\s]+$/,'');
    // A detached accent glyph between PDF author fields is source typography,
    // not an additional person. Keep it in raw text and ignore only this empty
    // comparison field; letters with attached accents still take normal paths.
    if (!/\p{L}/u.test(head)) return [];
    // A bibliography may print the abbreviation first, with its expansion
    // in parentheses, including abbreviated institutional words with dots.
    const expandedAcronym=reference&&head.match(/^([A-Z][A-Z0-9-]{1,20})\s*[（(]([^()（）\d]+)[)）][.]?$/u);
    if(expandedAcronym&&expandedAcronym[2].trim().split(/\s+/).length>=2)return [{surname:expandedAcronym[1],initial:'',aliases:[expandedAcronym[2].trim()]}];
    // A declared acronym / social account annotates one institutional author.
    // Keep aliases separately; never make them part of the full-name identity.
    if(institutionName(head)){
      let name=head.replace(/[.]+$/,''),aliases=[],suffix;
      while((suffix=name.match(/\s*(?:\(([A-Z](?=[A-Za-z0-9.&-]*[A-Z])[A-Za-z0-9.&-]{1,20})\)|\[(@[A-Za-z0-9_][A-Za-z0-9_.-]{0,79})\])$/))){
        aliases.unshift(suffix[1]||suffix[2]);name=name.slice(0,suffix.index).trim();
      }
      const coordinated=coordinatedInstitution(name);
      if(coordinated?.[0]===name || aliases.length && institutionName(name) && !/[,，;&]|\band\b/.test(name))return [{surname:name,initial:'',...(aliases.length?{aliases}:{})}];
      if(coordinated){
        const prefix=head.slice(0,coordinated.index),suffix=head.slice(coordinated.index+coordinated[0].length);
        if((!prefix||/(?:[,，;&]|\band)\s*$/.test(prefix))&&(!suffix||/^\s*(?:[,，;&]|\band\b)/.test(suffix))){
          return [...authorsFrom(prefix.replace(/(?:\band\b|[,，;&\s])+$/g,''),reference),{surname:coordinated[0],initial:''},...authorsFrom(suffix.replace(/^(?:\s|[,，;&]|\band\b)+/g,''),reference)];
        }
      }
      // Explicitly separated institutions are authors in their own right,
      // never the surname/given-name fields of a personal author.
      const institutions=name.split(/\s*[,，;&]\s*|\s+and\s+/i).filter(Boolean);
      if(institutions.length>1&&institutions.every(part=>institutionName(part)))return institutions.map(surname=>({surname,initial:''}));
      // "Assessment and Support Consortium" has one final institutional
      // noun. Require a multiword left part so "Smith and Research Council"
      // still means two authors; two complete institution names also stay apart.
      if(!/[,，;&]/.test(name)){
        const internal=name.match(/^(.+?)\s+and\s+(.+)$/i);
        if(internal&&internal[1].trim().split(/\s+/).length>=2&&!institutionName(internal[1])&&institutionName(internal[2]))return [{surname:name,initial:''}];
      }
    }
    head=authorView(head).replace(/\bet\s+al\.?/gi,'').replace(/[,，\s]+$/,'');
    // Some bibliographies omit the last dot of a hyphenated given-name initial.
    // Normalize only this parsed field, preserving original text and locations.
    if(reference){
      // Remove annotations only from the parsed identity view. The author
      // field above retains its complete printed text and source offsets.
      head=head.replace(new RegExp('('+INVERTED_INITIALS_AUTHOR+')\\s*'+GIVEN_NAME_ANNOTATION+'[.]?(?=\\s*(?:[,;&]|\\band\\b|$))','gu'),'$1');
      head=head.replace(/(\p{L}\p{M}*\.\s*\p{Pd}\s*\p{L}\p{M}*)(?=\s*(?:[,，;&]|\band\b|$))/gu,'$1.');
      // Generational suffixes after an initials field belong to that person.
      // Do not turn "Reio, T. G., Jr." into a second author named Jr.
      head=head.replace(new RegExp('('+FIELD_INITIALS+')\\s*,\\s*(?:Jr|Sr)\\.?(?=\\s*(?:[,;&]|\\band\\b|$))','gu'),'$1');
    }
    // Embedded PDF fonts may lower-case capital initials. Only the reference
    // author field uses this variant; prose citation detection remains strict.
    const initials = reference ? INITIALS.replace('\\p{Lu}', '[\\p{Lu}\\p{Ll}]') : INITIALS;
    if(reference && /\p{Script=Han}/u.test(head) && /\p{Script=Latin}/u.test(head)){
      // An explicit Chinese name belongs to the preceding Roman author, not to
      // another coauthor. Keep both identities so Xu/许 and Xu/徐 stay distinct.
      const bilingual=/([\p{Script=Latin}\p{M}'’\p{Pd} ]+),\s*([\p{Script=Latin}\p{M}'’\p{Pd} .]+?)\s*[（(]\s*([\p{Script=Han}\s]{2,24})\s*[)）]/gu;
      const authors=[];let end=0,valid=true,m;
      while((m=bilingual.exec(head))){
        if(!/^[\s,，;&.]*$/.test(head.slice(end,m.index)))valid=false;
        authors.push({surname:space(m[1]).replace(/^and\s+/i,''),initial:m[2].trim()[0].toLowerCase(),aliases:[m[3].replace(/\s/g,'')]});
        end=bilingual.lastIndex;
      }
      if(valid&&authors.length&&/^[\s,，;&.]*$/.test(head.slice(end)))return authors;
      if(authors.length){
        const romanHead=head.replace(/[（(]\s*[\p{Script=Han}\s]{2,24}\s*[)）]/gu,'');
        if(!/\p{Script=Han}/u.test(romanHead)){
          const parsed=authorsFrom(romanHead,true),assigned=new Set();
          for(const author of authors){
            const index=parsed.findIndex((a,i)=>!assigned.has(i)&&norm(a.surname)===norm(author.surname)&&a.initial===author.initial);
            if(index<0)return parsed;
            parsed[index].aliases=author.aliases;assigned.add(index);
          }
          return parsed;
        }
      }
    }
    if (/\p{Script=Han}/u.test(head)) {
      const institutional=institutionName(head)||/共和国/.test(head);
      return head.split(institutional?/[,，、;&]/:/[,，、;&]|和|与|\s+and\s+/i).map(space).filter(Boolean).flatMap(part=>{
        // Spaces between complete Chinese names delimit people; spaces between
        // individual PDF glyphs belong to one printed name. Never split an
        // institution or guess boundaries inside an unseparated string.
        const words=part.split(/\s+/);
        const names=!institutional&&words.length>1&&words.every(word=>/^\p{Script=Han}{2,4}$/u.test(word))?words:[part.replace(/(?<=\p{Script=Han})\s+(?=\p{Script=Han})/gu,'')];
        return names.map(surname=>({surname,initial:''}));
      });
    }
    // Initials-first lists must be read before inverted names: "Jain, M. Murty"
    // otherwise looks like one surname followed by initials for the next author.
    if (new RegExp('^'+initials+'\\p{L}','u').test(head)) {
      const parts=head.split(/\s*(?:,|;|&|\band\b)\s*/).filter(Boolean);
      const forward=parts.map(part=>part.match(new RegExp('^('+initials+')(.+)$','u')));
      if (forward.every(Boolean)) return forward.map(m=>({surname:space(m[2]).replace(/[.,]+$/,''),initial:m[1][0].toLowerCase()}));
    }
    if (reference) {
      const parts=head.split(/\s*(?:,|;|&|\band\b)\s*/).filter(Boolean);
      // A list may mix "Blodgett SL" with "Daumé III, H". Read the
      // complete team before an inverted-name regex can consume a coauthor.
      const initialsLast=[];
      for(let i=0;i<parts.length;i++){
        const part=parts[i],next=parts[i+1];
        if(next&&LAST_INITIALS_ONLY.test(next)&&/^[\p{L}\p{M}'’\p{Pd} ]{1,80}$/u.test(part)){
          initialsLast.push({surname:part,...referenceInitial(next)});i++;
        }else{
          const m=part.match(INITIALS_LAST_AUTHOR);
          if(!m){initialsLast.length=0;break;}
          initialsLast.push({surname:m[1],...referenceInitial(m[2])});
        }
      }
      if(initialsLast.length)return initialsLast;
      // Styles may invert only the first full name and print all coauthors
      // given-name first: Kammerer, Yvonne, Steffen Gottschling, and Ivar Bråten.
      const fullWord="[\\p{Lu}][\\p{L}\\p{M}'’\\p{Pd}]+";
      // Full given names may contain dotted middle initials (Louisa H.Y.
      // Tsi, Kenneth J. Rowe). Read the whole team before inverted parsing.
      const nameWord='(?:'+fullWord+'|'+INITIALS.trim()+'|\\p{Lu}\\p{M}*)';
      const fullName=new RegExp('^'+nameWord+'(?:\\s+(?:'+nameWord+'|de|van|von|der|den|la|del|da|dos))*[.]?$','u');
      const fullForward=part=>{
        if(!fullName.test(part))return null;
        const words=part.replace(/[.]$/,'').split(/\s+/);
        if(words.length<2)return null;
        if(!new RegExp('^'+fullWord+'$','u').test(words.at(-1)))return null;
        let surnameStart=words.length-1;
        while(surnameStart>1&&new RegExp('^'+PARTICLE+'$','iu').test(words[surnameStart-1]))surnameStart--;
        return {surname:words.slice(surnameStart).join(' '),initial:words[0][0].toLowerCase()};
      };
      const coauthors=parts.slice(2).map(fullForward);
      if(parts.length>=3&&fullName.test(parts[0])&&fullName.test(parts[1])&&coauthors.every(Boolean)){
        return [{surname:parts[0],initial:parts[1][0].toLowerCase()},...coauthors];
      }
    }
    // In-text lists use commas between authors, even with compound surnames
    // and initials-first coauthors. Standalone initials keep inverted lists
    // (Smith, J., Brown, A.) on the bibliographic parsing path below.
    // A surname following particles may also be lowercase (van der veld).
    // Recognize the complete token before inverted-name parsing can mistake
    // the preceding coauthor for a given-name initial.
    const particle="(?:[Dd]e|[Vv]an|[Vv]on|[Dd]er|[Dd]en|[Ll]a|[Dd]el|[Dd]a|[Dd]os)";
    const surname="(?:"+particle+"\\s+)*[\\p{L}\\p{M}'’\\p{Pd}]+(?:\\s+(?:de|van|von|der|den|la|del|da|dos|[\\p{Lu}][\\p{L}\\p{M}'’\\p{Pd}]+))*";
    const citationParts=head.split(/\s*(?:[,，;&]|\band\b)\s*/).filter(Boolean).map(part=>reference?part:part.replace(/(?<=[\p{L}\p{M}]{2})\.$/u,''));
    if(!reference && /[,，]/.test(head) && citationParts.every(part=>(new RegExp('^(?:'+initials+')?'+surname+'$','u').test(part) || institutionName(part)&&/^[\p{L}\p{M}'’\p{Pd} ]+$/u.test(part)) && !new RegExp('^(?:'+initials+'|\\p{L}\\p{M}*)$','u').test(part))) {
      return citationParts.flatMap(part=>authorsFrom(part));
    }
    const result = [];
    const given = reference ? "(?:"+initials+"|[\\p{Lu}][\\p{L}\\p{M}'’\\p{Pd}]{0,40}(?:\\s+[\\p{Lu}][\\p{L}\\p{M}'’\\p{Pd}]{0,40}){0,3}\\s*)" : initials;
    const inverted = new RegExp("([\\p{L}][\\p{L}\\p{M}'’\\p{Pd}]*(?:\\s+(?:de|van|von|der|den|la|del|da|dos|[\\p{Lu}][\\p{L}\\p{M}'’\\p{Pd}]*)){0,4}),\\s*("+given+")",'gu');
    let m, cursor=0;
    while ((m=inverted.exec(head))) {
      // In "Bao, J., D. Feng, G. Hu", Feng is an initials-first author;
      // the comma after Feng must not turn G. into Feng's given-name initial.
      if(new RegExp(initials+'$','u').test(head.slice(cursor,m.index)))continue;
      // Some styles invert only the first author and put subsequent initials first.
      // Parse the gaps too, keeping every author in source order.
      result.push(...authorsFrom(head.slice(cursor,m.index), reference));
      result.push({surname:m[1].replace(/^(?:and|&)\s+/i,''),initial:m[2][0].toLowerCase()});
      cursor=inverted.lastIndex;
    }
    if (result.length) {result.push(...authorsFrom(head.slice(cursor), reference));return result;}
    const surnameList=/^[\p{L}\p{M}'’\p{Pd}]+(?:\s*,\s*[\p{L}\p{M}'’\p{Pd}]+)+(?:\s*,?\s*(?:and|&)\s+[\p{L}\p{M}'’\p{Pd}]+)?$/u.test(head);
    for (const part of head.split(surnameList?/\s*,\s*|\s+(?:and|&)\s+/:/\s*(?:;|&|\band\b)\s*|,\s*(?=(?:[A-Z]\.\s*)+[A-Z]|[A-Z][a-z]+\s+[A-Z]{1,4}(?:,|$))/)) {
      const s=space(part).replace(/[.,]+$/,'');
      if (!s) continue;
      const inv=s.match(/^(.+?),\s*(.+)$/);
      const forward=s.match(new RegExp('^('+initials+')(.+)$','u'));
      const vancouver=s.match(reference?INITIALS_LAST_AUTHOR:/^(.+?)\s+([A-Z]{1,5})$/);
      if (inv) result.push({surname:inv[1],initial:inv[2][0]?.toLowerCase()||''});
      else if (forward) result.push({surname:forward[2],initial:forward[1][0].toLowerCase()});
      else if (vancouver) result.push({surname:vancouver[1],initial:vancouver[2][0].toLowerCase()});
      else if (reference && /\s/.test(s)) result.push({surname:s,initial:''});
      else {
        const words=s.split(/\s+/), surname=words.length>1 && !institutionName(s) && !/\b(?:world|national)\b/i.test(s) ? words.slice((()=>{let i=words.length-1;while(i>0&&new RegExp('^'+PARTICLE+'$','iu').test(words[i-1]))i--;return i;})()).join(' ') : s;
        result.push({surname,initial:''});
      }
    }
    return result;
  }
  function parseReference(block,index=0) {
    const raw=typeof block==='string'?block:String(block.text||''), source=normalizedSource(raw),text=source.text;
    // Leading footnote/corresponding-author symbols are printed markers, not
    // part of the first author. Numbered/bracketed labels still supply `label`.
    let marker=text.match(/^\s*(?:\[([^\]]{1,40})\]|【([^】]{1,40})】|(\d{1,6})[.)、]|([*∗＊†‡§¶]+))\s*/);
    const wordMarker=block?.wordNumbering?.label&&space(block.wordNumbering.label);
    if(wordMarker&&text.startsWith(wordMarker+' ')){
      const label=wordMarker.replace(/^[\[【(（]|[\]】)）.、]$/gu,'');
      marker=[wordMarker+text.slice(wordMarker.length).match(/^\s*/)[0],label];
    }
    const label=marker ? (marker[1]||marker[2]||marker[3]||'').trim() : '';
    const content=text.slice(marker?.[0].length||0);
    // PDF runs can put spaces inside a URL/DOI. Keep offsets stable while
    // excluding its dates from bibliographic field detection.
    let clean=content;
    for(const [start,end]of tokens?.linkRanges(content)||[])clean=clean.slice(0,start)+' '.repeat(end-start)+clean.slice(end);
    // A Chinese author field ends at its printed full stop. Keep this
    // independent of the publication date, which may follow the journal.
    const chineseName='(?:\\p{Script=Han}\\s*){1,3}\\p{Script=Han}';
    const chineseInstitution='(?:\\p{Script=Han}\\s*){0,50}(?:委员会|办公厅|教育部|国务院|大学|研究院)';
    const chineseAuthor='(?:'+chineseInstitution+'|'+chineseName+')';
    const chineseHead=content.match(new RegExp('^('+chineseAuthor+'(?:(?:\\s*[、,，]\\s*|\\s+)'+chineseAuthor+'){0,12})\\s*[.．。]','u'));
    // A comma/date also closes a printed Chinese author field. Identify it
    // before considering later journal/news dates, so titles and outlets do
    // not become additional authors in an otherwise complete dated entry.
    const chineseDateHeader=clean.match(new RegExp('^([\\p{Script=Han}\\s、,，&]{2,180})\\s*[.．。,，]\\s*[（(]?\\s*('+DATE+')(?=[\\s)）,，.．。;；:：]|$)','u'));
    const chineseEnd=chineseHead?.[1].length??chineseDateHeader?.[1].trimEnd().length??null;
    // A date immediately after a complete printed author list is
    // author-adjacent evidence. Never infer the author field itself from a
    // following capitalized word: initials-first lists (and B. Brown) and
    // capitalized titles are both legitimate here.
    const headerList=INITIALS_FIELD_AUTHOR+'(?:\\s*[,;&]\\s*(?:(?:and|&)\\s+)?'+INITIALS_FIELD_AUTHOR+'|\\s+(?:and|&)\\s+'+INITIALS_FIELD_AUTHOR+')*(?:\\s*,?\\s*(?:'+ETAL+'|ET\\s+AL\\.?))?';
    // The longest complete list wins: a sentence period, a title, or a date
    // may follow. Without the period alternative, "A., and B. Brown." would
    // backtrack to the shorter "A., and B." prefix.
    const initialHeader=clean.match(new RegExp('^('+headerList+')\\s*(?=[“"‘]|[.．。](?=\\s|$)|(?!'+FIELD_INITIALS+')\\p{Lu}[\\p{L}\\p{M}]*\\b|[（(]|'+DATE+')','u'));
    // "Jones-Jang, S. Mo, and Yong Jin Park." is one full-name author list,
    // not an initial followed by a title. A capitalized word followed by a
    // list separator continues the printed author field.
    const continuesAuthor=initialHeader&&(/^\s*\p{Lu}[\p{L}\p{M}'’\p{Pd}.]+\s*(?:[,，]|\s+(?:and|&)\s+\p{Lu})/u.test(clean.slice(initialHeader[1].length))||
      new RegExp('^\\.\\s*(?:'+PARTICLE+')\\s+','iu').test(clean.slice(initialHeader[1].length)));
    let headerEnd=chineseEnd??(initialHeader&&!continuesAuthor?initialHeader[1].trimEnd().length:null)??null;
    const directHeader=clean.match(new RegExp('^('+headerList+')\\s*[.．。]?\\s*[（(]?\\s*('+DATE+')','u'))||chineseDateHeader;
    const directIndex=directHeader?directHeader.index+directHeader[0].length-directHeader[2].length:null;
    // Slash dates put the edition year last; bracketed dates put it first.
    // Only an adjacent date pair supplies aliases, never a title/access year.
    const pairSuffix='(?:\\s*/\\s*('+YEAR+')|\\s*[\\[［]\\s*('+YEAR+')\\s*[\\]］]|\\s*[-–—]\\s*('+YEAR+'))?';
    const parentDates=[...clean.matchAll(new RegExp('[（(]\\s*('+DATE+')'+pairSuffix+'(?:\\s*[-/]\\s*\\d{1,2}\\s*[-/]\\s*\\d{1,2}|\\s*,\\s*[^()（）]{1,60})?\\s*[)）]','gi'))];
    const bareDates=[...clean.matchAll(new RegExp('(?:^|[\\s,，;；.。])('+DATE+')'+pairSuffix+'(?:\\s*[-/]\\s*\\d{1,2}\\s*[-/]\\s*\\d{1,2})?(?=$|[\\s,，;；.。:：)）(（\\[])','gi'))].filter(candidate=>
      // A bare range after a completed title belongs to that title, not to
      // the publication field (e.g. a review of research from 2000–2017).
      !candidate[4]||!/[.．。]/.test(clean.slice(0,candidate.index).replace(new RegExp(FIELD_INITIALS,'gu'),'')));
    // Publication dates follow the authors. A later parenthesized issue year
    // or title date must not outrank an earlier bare publication date, or the
    // intervening title/journal text becomes part of the author field.
    const dates=[...bareDates,...parentDates].sort((a,b)=>a.index-b.index).filter((candidate,index,all)=>dateNorm(candidate[1])!=='n.d.' ||
      !all.slice(index+1).some(next=>COMPLETE_INITIALS_FIELD.test(clean.slice(0,next.index))));
    const directDate=directIndex==null?null:dates.find(candidate=>candidate.index<directIndex&&directIndex<candidate.index+candidate[0].length);
    // A complete author list reaching a date is stronger than an intermediate
    // capital inside a compound surname or a lowercase surname particle.
    if(directDate)headerEnd=directHeader[1].trimEnd().length;
    // Typed references put their publication details after the last source
    // type marker. Title/edition years before it remain title evidence only.
    const typeMarkers=[...clean.matchAll(/\[\s*(?:[JMDCRNSPZA]|EB)\s*(?:\/\s*OL)?\s*\]/gi)];
    const sourceStart=typeMarkers.at(-1)?.index;
    const sourceDate=sourceStart==null?null:dates.find(candidate=>candidate.index>sourceStart);
    // Imprint/journal context works with any type marker, or with none. A full
    // publication date can precede a bracketed access date and a URL. Treat
    // that access date as trailing metadata, never as the publication field.
    const terminalDate=dates.find(candidate=>{
      const before=clean.slice(0,candidate.index+candidate[0].indexOf(candidate[1])).trimEnd().replace(/[（(]\s*$/u,'').trimEnd();
      const after=clean.slice(candidate.index+candidate[0].length).replace(/^\s*[\[［]\s*\d{4}[-/]\d{1,2}[-/]\d{1,2}\s*[\]］]/u,'');
      return /[,，:：.。]$/.test(before)&&/^(?:\s*[,，;；]?\s*[(（]\s*\d|\s*[:：,，;；]\s*\d|\s*[.。]?\s*$)/.test(after);
    });
    // A year inside a title cannot become a publication field simply because
    // it was the first number recalled. With a known author boundary, the
    // fallback date must still be adjacent to that printed field.
    const adjacentDate=dates.find(candidate=>headerEnd==null||candidate.index<=headerEnd||/^[\s.．。,，]*(?:[（(]\s*(?:eds?|editors?|主编|编者|编)\.?\s*[)）]\s*\.?\s*)?[(（\s]*$/i.test(clean.slice(headerEnd,candidate.index)));
    const completeAuthorDate=dates.find(candidate=>COMPLETE_INITIALS_FIELD.test(foldPdfAccents(clean.slice(0,candidate.index))));
    const yearMatch=directDate||completeAuthorDate||(headerEnd!=null&&adjacentDate)||terminalDate||sourceDate||adjacentDate;
    const parent=parentDates.includes(yearMatch)?yearMatch:null;
    const year=dateNorm(yearMatch?.[2]||yearMatch?.[4]||yearMatch?.[1]||'');
    const yearPair=(yearMatch?.[2]||yearMatch?.[3])?[dateNorm(yearMatch[1]),dateNorm(yearMatch[2]||yearMatch[3])]:[];
    const yearRange=yearMatch?.[4]?[dateNorm(yearMatch[1]),dateNorm(yearMatch[4])]:[];
    const yearAliases=yearPair.length?[...new Set(yearPair)]:yearRange.length?[...new Set(yearRange)]:[year];
    const yearStart=yearMatch ? yearMatch.index : -1;
    const quote=content.match(/[“"]([^”"]+)[”"]/);
    // Sentence boundaries avoid dots in author initials; Chinese full stops are explicit.
    const sentence=clean.match(/。|[\p{L}]{2,}\.\s+|^[\p{L}'’\- ]+\s+[A-Z]{1,5}\.\s+/u);
    const firstSentence=sentence ? sentence.index+(sentence[0]==='。'?0:sentence[0].lastIndexOf('.')) : -1;
    let headEnd=parent ? parent.index : quote ? quote.index : firstSentence>=0 ? firstSentence : yearStart>=0 ? yearStart : content.length;
    // Dots inside a printed acronym expansion are not author/title stops.
    const expandedAcronym=content.match(/^[A-Z][A-Z0-9-]{1,20}\s*[（(][^()（）\d]+[)）][.]?\s*/u);
    if(expandedAcronym&&yearStart>=expandedAcronym[0].search(/[)）]/u)+1)headEnd=Math.max(headEnd,expandedAcronym[0].length);
    // A complete surname/undotted-initial list can end before a terminal
    // publication date. Its last initial's dot is also the author/title boundary.
    // Like Scholar's separate author-token scan, establish the printed author
    // field before looking for a year in the source details. A title must not
    // become part of a surname merely because the last font glyph is opaque.
    const lastSurname="[\\p{L}\\p{M}\\p{Co}'’\\p{Pd}]+(?:\\s+(?:[\\p{Lu}][\\p{L}\\p{M}\\p{Co}'’\\p{Pd}]*|"+PARTICLE+"))*";
    const lastAuthor=lastSurname+'\\s+'+REFERENCE_LAST_INITIALS;
    const lastHeader=clean.match(new RegExp('^('+lastAuthor+'(?:\\s*[,;&]\\s*(?:and\\s+)?'+lastAuthor+'|\\s+(?:and|&)\\s+'+lastAuthor+')*)\\.\\s+(?=\\p{Lu}(?:[\\p{L}\\p{M}]|\\s+\\p{L}))','u'));
    if(lastHeader&&!parent)headEnd=Math.min(headEnd,lastHeader[1].length);
    // A surname-comma-initial list with an explicit final conjunction ends
    // at the final initial even when the publication year is in the imprint.
    // The title may itself contain commas and must not become more authors.
    const surnameInitial="[\\p{L}\\p{M}'’\\p{Pd}]+(?:\\s+[\\p{L}\\p{M}'’\\p{Pd}]+)*,\\s*(?:[\\p{Lu}]\\.\\s*){1,4}";
    const connectedHeader=clean.match(new RegExp('^('+surnameInitial+'(?:,\\s*'+surnameInitial+')*\\s*(?:&|and)\\s*'+surnameInitial+')(?=\\p{Lu}[\\p{L}\\p{M}]{1,})','u'));
    if(connectedHeader)headEnd=Math.min(headEnd,connectedHeader[1].trimEnd().length);
    if(yearStart<0){
      const undatedHeader=clean.match(new RegExp('^('+INITIALS_FIELD_AUTHOR+'(?:\\s*[,;&]\\s*(?:(?:and|&)\\s+)?'+INITIALS_FIELD_AUTHOR+'|\\s+(?:and|&)\\s+'+INITIALS_FIELD_AUTHOR+')*)\\s*(?=\\p{Lu}[\\p{L}\\p{M}]{1,})','u'));
      if(undatedHeader)headEnd=Math.min(headEnd,undatedHeader[1].trimEnd().length);
    }
    if (yearStart>=0 && yearStart<headEnd) headEnd=yearStart;
    if(headerEnd!=null)headEnd=Math.min(headEnd,headerEnd);
    const head=content.slice(0,headEnd), authors=authorsFrom(head, true);
    // Printed names are only a prefix when the bibliography itself uses et al.
    const etal=(tokens?.abbreviatedAuthors||/\bet\s+al\.?|等(?:人)?(?=[.．。,，\s]*$)/i).test(head);
    const authorDate=parent&&headEnd<=parent.index&&/^[\s.．。,，]*$/.test(content.slice(headEnd,parent.index));
    let tail=(authorDate?content.slice(parent.index+parent[0].length):content.slice(headEnd)).replace(new RegExp('^[\\s.,，。;；:：]*[（(]?\\s*'+DATE_WITH_PAIR+'[)）]?[\\s.,，。;；:：]*','i'),'').replace(/^[\s.．,，。;；:：]+/,'');
    // A printed type marker bounds the whole title, including quotations and
    // decimal/version numbers inside it (e.g. 教育信息化 2. 0).
    const typedTitle=typeMarkers.some(marker=>marker.index>=headEnd)?tail.split(/\[\s*(?:[JMDCRNSPZA]|EB)\s*(?:\/\s*OL)?\s*\]/i)[0]:null;
    const title=space(typedTitle??quote?.[1]??tail.split(/。|\.\s+/u)[0]);
    const doi=content.match(/(?:doi\.org\/|doi\s*:\s*)?(10\.\d{4,9}\/[^\s]+)/i)?.[1]?.replace(/[.,;，。)）]+$/,'')||'';
    const number=/^\d+$/.test(label)?String(Number(label)):'';
    // Long, fully parsed lists are valid bibliographic authors, even above the
    // prose guard's length limit (e.g. APA lists with nineteen names + ellipsis).
    const structuredAuthorList=authors.length>1 && authors.every(a=>a.initial && /^[\p{L}\p{M}'’\p{Pd} ]{1,80}$/u.test(a.surname));
    const authorReliable=authors.length>0 && (head.length<180 || head.length<10000 && structuredAuthorList) && !/^https?:|^10\.|^\d|^unknown$|^待识别/i.test(head.trim()) && !/^[^\p{L}]*$/u.test(head) && !/[“”"!?]|\d{4}/u.test(head);
    const reliable=Boolean(label || authorReliable && (year || title && title!==content));
    const base=marker?.[0].length||0,titleStart=content.indexOf(title,headEnd);
    const printedDate=yearMatch?.[0].match(new RegExp(DATE_WITH_PAIR,'i'));
    const dateOffset=printedDate?yearMatch.index+printedDate.index:null;
    const fields={author:source.field(base,base+headEnd),date:printedDate?source.field(base+dateOffset,base+dateOffset+printedDate[0].length):null,
      title:titleStart>=0?source.field(base+titleStart,base+titleStart+title.length):null};
    const fieldEvidence={author:{status:authorReliable?'confirmed':'uncertain',confidence:authorReliable?'high':'low',source:fields.author},
      date:{status:year?'confirmed':'uncertain',confidence:year?'high':'low',source:fields.date,method:!yearMatch?'unresolved':yearMatch===directDate?'author-adjacent':yearMatch===sourceDate?'typed-source':yearMatch===terminalDate?'source-terminal':'author-adjacent'},
      boundary:{status:block?.boundaryCandidates?.length?'uncertain':'confirmed',confidence:block?.boundaryCandidates?.length?'low':'high',evidence:block?.boundaryCandidates||[]}};
    return {id:'ref-'+index,_idx:index,raw,text:space(raw),content:space(raw).slice(base),label,number,...(block?.noAuthor?{noAuthor:true}:{}),...(block?.authorKind?{authorKind:block.authorKind}:{}),...(block?.styleInfoAvailable!==undefined?{styleInfoAvailable:block.styleInfoAvailable}:{}),...(Array.isArray(block?.italicStyleRanges)?{italicStyleRanges:block.italicStyleRanges}:{}),authors,authorDetails:authorInitialDetails(authors,head,true),etal,surnames:authors.map(a=>a.surname),year,yearAliases,yearPair,yearRange,title:space(fields.title?.text||title),doi,head,fields,fieldEvidence,authorReliable,reliable,regionConfirmed:block?.regionConfirmed!==false,keys:['ref-'+index],page:block?.page||null,italics:Array.isArray(block?.italics)?block.italics:[],html:typeof block?.html==='string'?block.html:undefined};
  }
  function authorLeadLength(raw,refs=[]) {
    // Remove explicit discourse phrases, independently of author/year matching.
    // Protect a complete institution/surname such as Following School or To.
    let offset=0;
    while(offset<raw.length){
      const rest=raw.slice(offset);
      const first=space(rest).split(/[,，;&]|\s+and\s+|\s+et\s+al\b/i)[0].replace(/['’]s$/i,'');
      if(refs.some(r=>r.authors.some(a=>norm(a.surname)===norm(first))))break;
    // Spaced uppercase initials before a surname are author initials, not an
    // introduction (E. G. Smith). A comma after them still marks an introduction.
      if(/^\s*(?:E\.\s+G\.|I\.\s+E\.)(?=\s+\p{Lu})/u.test(rest))break;
    // A word boundary cannot follow the final dot/comma of e.g., or i.e.,.
    // Require whitespace/punctuation after abbreviations and a word boundary
    // after phrases, so Seeley and Following School keep their identities.
    // PDF line wraps can occur inside e.g./i.e.; consume original whitespace
    // here so author identity changes without rewriting source coordinates.
      // A lowercase explanatory clause can precede an explicit introduction:
      // "see again the debate about …, for an overview see Vitz 2008".
      // Require that introduction and exclude names, dates and list separators
      // from the clause so a real preceding author is never discarded.
      const explanation=rest.match(/^\s*\p{Ll}[\p{Ll}\p{M}'’\p{Pd}]*(?:\s+\p{Ll}[\p{Ll}\p{M}'’\p{Pd}]*){0,23}\s*[,，]\s*(?=for\s)/u)?.[0]||'';
      const context=rest.slice(explanation.length).match(/^\s*(?:for\s+(?:(?:(?:an?\s+)?(?:overview|review|summary)s?|(?:more\s+|further\s+)?details)\s*[,，]?\s*|(?:more|further)\s+information(?:\s+(?:about|on|regarding)\s+[^()[\];；]{1,100}?)?\s*[,，]?\s*|[^()[\];；]{1,60}?\s*[,，]\s*)see(?:\s+also)?\b[,\s:]*|(?:alpha|α|Cronbach['’]s\s+alpha)\s*[\u0000-\u001f=<>≤≥]?\s*\.?\d+(?:\.\d+)?\s*[,，]\s*replicated\s+by\b\s*)/i);
      const contextLead=context&&[explanation+context[0]];
      const instrumentLead=rest.match(/^\s*([^,，;；()]{1,100})[,，]\s*adapted\s+from\s+(?:the\s+)?[\p{L}][\p{L}\p{M} -]{1,100}?[,，]\s*/iu);
      const clauseLead=rest.match(/^\s*\p{Ll}[\p{L}\p{M}-]*(?:\s+[\p{L}\p{M}-]+){1,12}\s*:\s*(?=\p{Lu})/u);
      // Explicit discourse adverbs followed by punctuation introduce a clause,
      // not a comma-separated author. The bibliography-name guard above keeps
      // even these words when they are actually printed as an author's name.
      const lead=contextLead||clauseLead||(instrumentLead&&/\d|^[A-Z][A-Z -]{1,20}$/.test(instrumentLead[1].trim())?instrumentLead:null)||rest.match(/^\s*(?:(?:similarly|likewise|meanwhile|methodologically|theoretically|empirically|conceptually|historically|specifically|consequently|conversely|nevertheless|however|moreover|furthermore)(?=\s*[,，:])[,，:\s]*|(?:cf\.?|e\.\s*g\.?|i\.\s*e\.?)(?=[,\s:]|$)[,\s:]*|(?:see(?:\s+also)?|also|according\s+to|(?:adapted|modified|reprinted|reproduced|translated|derived|adopted|drawn|redrawn)\s+from|(?:based|building)\s+on|in\s+line\s+with|as\s+cited\s+in|(?:as\s+)?(?:shown|noted|reported|argued|discussed)\s+(?:also\s+)?by|to\s+quote|following|citing|for\s+(?:example|instance))\b[,\s:]*|(?:参见|见)\s*)/i);
      if(!lead)break;
      offset+=lead[0].length;
    }
    return offset;
  }
  function parseAuthorToken(raw,refs=[]) {
    const work=possessiveWorkAuthor(raw,refs);
    let value=space((work?work.token:raw).slice(authorLeadLength(work?work.token:raw,refs))).replace(/[,，\s]+$/,'');
    // Strip possessives only at an author boundary, never inside a name such
    // as People's Republic or King's College. Whitespace alone is insufficient.
    value=value.replace(/^.*?;\s*/,'').replace(/['’]s(?=\s*(?:$|[,，;&]|\band\b|\bet\s+al\b|等(?:人)?$))/gi,'');
    // Missing PDF word spaces can attach "etal." to the surname. Separate it
    // only when the bibliography independently supplies that abbreviated team;
    // a complete surname ending in those letters retains its own identity.
    const glued=comparisonText(value).match(/^([\p{Lu}][\p{L}\p{M}'’\p{Pd}]+)etal\.$/u);
    const lexical=glued&&!refs.some(r=>r.authors.some(a=>norm(a.surname)===norm(value)))&&
      refs.some(r=>(r.etal||r.authors.length>=3)&&(norm(r.authors[0]?.surname)===norm(glued[1])||glued[1].length>=4&&norm(r.authors[0]?.surname).length>=4&&editDistance(norm(r.authors[0]?.surname),norm(glued[1]))<=1))
      ?value.slice(0,glued[1].length)+' et al.':value;
    const colleagues=lexical.match(/\s+(?:and|&)\s+(?:colleagues|co-?authors)\s*$/i);
    const etal=Boolean(colleagues)||/等(?:人)?(?=[,，\s]*$)/.test(lexical)||new RegExp('(?<![\\p{L}])'+ETAL+'(?=[,，\\s]*$)','iu').test(lexical);
    let authors=authorsFrom(colleagues?lexical.slice(0,colleagues.index):lexical);
    const compact=value=>norm(value).replace(/\s/gu,'');
    const joinedInstitution=/(?:University|Association|Organization|Organisation|Council|Department|Ministry|Bureau|Board|Commission|Institute|Society|Committee|School|Foundation|Agency|Hospital|Consortium|Center|Centre)(?=[A-Z]|of|for|and|the|$)/u;
    // Restore only an entire single-institution field whose letters agree.
    // Never compact arbitrary personal names or choose a name from a suffix.
    const institution=!etal&&!/[,，;&、]|\band\b/u.test(lexical)&&refs.find(r=>r.authorReliable&&r.authors.length===1&&!r.authors[0].initial&&
      (institutionName(r.authors[0].surname)||joinedInstitution.test(r.authors[0].surname))&&compact(lexical)===compact(r.authors[0].surname));
    if(institution)authors=[{...institution.authors[0]}];
    // Preserve a complete multiword surname already present in the bibliography.
    const parts=authorView(lexical).replace(/\bet\s+al\b\.?|等(?:人)?(?=[,，\s]*$)/gi,'').split(/\s*(?:[,，;&]|\band\b)\s*/i);
    let authorOffset=0;
    for(const part of parts){
      // Resolve each printed member in source order before expanding its
      // surname. A later compound surname may end with an earlier coauthor's
      // entire surname (Ironsi & Solomon Ironsi); it must not rename that person.
      const parsed=authorsFrom(part);
      const index=authors.findIndex((a,i)=>i>=authorOffset&&parsed.some(p=>norm(a.surname)===norm(p.surname)&&a.initial===p.initial));
      if(index>=0)authorOffset=index+parsed.length;
      const known=refs.flatMap(r=>r.authors).find(a=>/\s/.test(a.surname)&&norm(a.surname)===norm(part));
      if(known){
        const author=index>=0?authors[index]:null;
        if(author&&norm(part).endsWith(norm(author.surname)))author.surname=known.surname;
        else if(/\s+(?:II|III|IV)$/.test(part)){
          // A verified name suffix is part of this identity, not given initials.
          const suffixed=author&&norm(part)===norm(author.surname)+' '+norm(part.match(/(?:II|III|IV)$/)[0])?author:null;
          if(suffixed){suffixed.surname=known.surname;suffixed.initial='';}
        }
      }
    }
    return {authors,etal,authorsRaw:value,...(lexical!==value?{gluedEtal:true}:{}),...(institution?{compactInstitution:true}:{})};
  }
  function possessiveWorkAuthor(raw,refs=[]) {
    // A possessive can attach an author's work to the date: Rogers’ framework
    // (2003), or Bandura’s social cognitive theory (1986). Require an explicit
    // work/research noun rather than treating arbitrary lowercase prose as a
    // removable suffix. Apostrophe-only possessives apply to s-final names.
    const owned=raw.match(/(?:['’]s|(?<=s)['’])\s+([\p{L}\p{M}\p{Pd}]+(?:\s+[\p{L}\p{M}\p{Pd}]+){0,7})\s*$/iu);
    if(!owned||!/(?:^|\s)(?:frameworks?|models?|theor(?:y|ies)|surveys?|stud(?:y|ies)|research|works?|books?|articles?|papers?|reports?|scales?|inventor(?:y|ies)|questionnaires?|experiments?|approach(?:es)?)(?:\s+(?:of|on|into|in|for)\s+[\p{L}\p{M}\p{Pd}]+(?:\s+[\p{L}\p{M}\p{Pd}]+){0,4})?$/iu.test(owned[1]))return null;
    const head=raw.slice(0,owned.index);
    const word="[\\p{Lu}][\\p{L}\\p{M}'’\\p{Pd}]*";
    const institution=head.match(new RegExp('(?<![\\p{L}\\p{M}])('+word+'(?:\\s+(?:'+word+'|of|the|for|on|in|to|by|with))*)$','u'));
    // Include complete institutions/multiword surnames in the author-list
    // grammar so an explicit preceding coauthor is never dropped.
    const complete=refs.flatMap(ref=>ref.authors).map(author=>author.surname).filter(name=>/\s/.test(name));
    if(institution&&institutionName(institution[0]))complete.push(institution[0]);
    const surname=[...new Set(complete)].sort((a,b)=>b.length-a.length).map(name=>escape(name).replace(/\s+/g,'\\s+'));
    surname.push('(?:'+PARTICLE+'\\s+)*'+PDF_CAP_NAME+'(?:[-‐‑]\\s+[\\p{L}][\\p{L}\\p{M}\'’\\p{Pd}]*)*');
    const name='(?:'+INITIALS+')?(?:'+surname.join('|')+')';
    const author=head.match(new RegExp('(?<![\\p{L}\\p{M}])('+name+'(?:\\s*,?\\s+(?:and|&)\\s+'+name+'|\\s*[,，]\\s*'+name+')*(?:\\s+et\\s+al\\.?)?)$','u'));
    if(!author)return null;
    const lead=authorLeadLength(author[0],refs);
    return {start:author.index+lead,token:author[0].slice(lead)};
  }
  function likelyAuthor(value) {
    const clean=space(value);
    return clean.length>0 && clean.length<160 && /\p{L}/u.test(clean) && !/[=<>≤≥±+*/]/.test(clean) && !/\b(?:fig(?:ure)?s?|tab(?:le)?s?|eq(?:uation)?s?|sec(?:tion)?s?|chap(?:ter)?s?|appendix|retrieved|accessed|published|born|copyright|since|from|between|january|february|march|april|may|june|july|august|september|october|november|december)\b|^\d|^第|^图|^表|^式|年$|月$|日$/i.test(clean) && (/[\p{Lu}\p{Script=Han}]/u.test(clean));
  }
  // Extraction proposes author spans. This gate is shared by parenthetical,
  // narrative, link-guided and recovery paths, before identity matching makes
  // any decision. Matching a known suffix alone never erases another author.
  function inspectAuthorBoundary(input,refs,proposal={}){
    const leadLength=token=>{
      const explicit=authorLeadLength(token,refs),chinese=token.slice(explicit).match(/^(?:根据|参见|正如|按照|例如|以及|由|据|如)/);
      return explicit+(chinese?.[0].length||0);
    };
    let offset=leadLength(input.text),text=input.text.slice(offset);
    const clean=text.trimEnd();text=clean;
    const start=input.start+offset,end=start+text.length;
    const identity=token=>{
      const parsed=parseAuthorToken(token,refs);
      const probe={...parsed,system:'author-date',authors:parsed.authors.map(a=>({...a,initial:''}))};
      // authorsFrom is intentionally permissive for recovery. Its ability to
      // find a surname is not proof that it consumed the whole author field.
      let remainder=norm(authorView(token).replace(/['’]s(?=\s*(?:$|[,，;&]|\band\b|\bet\s+al\b))/gi,'')),covered=true;
      if(parsed.compactInstitution)remainder=remainder.replace(/\s/gu,'');
      for(const author of parsed.authors){
        const name=parsed.compactInstitution?norm(author.surname).replace(/\s/gu,''):norm(author.surname),index=remainder.indexOf(name);
        if(!name||index<0){covered=false;break;}
        remainder=remainder.slice(0,index)+' '+remainder.slice(index+name.length);
      }
      remainder=remainder.replace(/\bet\s*al\b|\band\b|\b(?:colleagues|co\s*authors)\b|等人?|和|与/g,' ').trim();
      const initials=[...token.matchAll(/(\p{L})\p{M}*\./gu)].map(m=>norm(m[1]));
      for(const word of remainder.split(/\s+/).filter(Boolean)){
        const at=initials.indexOf(word);
        if(at<0){covered=false;break;}initials.splice(at,1);
      }
      return {...parsed,covered,matching:covered?refs.filter(r=>authorMatch(probe,r,true,true)||institutionCandidate(probe,r)):[]};
    };
    const shape=(token,parsed)=>{
      if(!parsed.authors.length||/[“”"!?;；:=<>]|\d{4}/u.test(token))return false;
      if(parsed.matching.length)return true;
      const institutional=author=>institutionName(author.surname)&&/^\p{Lu}/u.test(author.surname)&&/^[\p{L}\p{M}'’\p{Pd}., ]+$/u.test(author.surname)&&author.surname.split(/[\s,]+/).every(word=>!word||/^(?:of|the|for|on|in|to|by|with|and|de|van)$/i.test(word)||/^\p{Lu}/u.test(word));
      if(parsed.covered&&parsed.authors.every(a=>institutional(a)||new RegExp('^(?:'+PARTICLE+'\\s+)*'+PDF_CAP_NAME+'(?:\\s+'+PDF_CAP_NAME+')*$','u').test(a.surname)))return true;
      if(token.length>600)return false;
      const particle=PARTICLE;
      const name='(?:'+INITIALS+')?(?:'+particle+'\\s+)+(?:'+PDF_WORD+')'+'|(?:'+INITIALS+')?'+PDF_CAP_NAME+'(?:\\s+(?:'+PDF_CAP_NAME+'|'+particle+'))*';
      const personal='(?:'+name+')';
      const canonical=space(foldPdfAccents(authorView(token))).replace(/([\p{L}])[-‐‑]\s+(?=\p{L})/gu,'$1').replace(/['’]s(?=\s*(?:$|[,，;&]|\band\b|\bet\s+al\b))/gi,'');
      return new RegExp('^\\s*(?:'+personal+'|[\\p{Script=Han}]{2,8})(?:\\s*[,，、&]\\s*(?:and\\s+)?(?:'+personal+'|[\\p{Script=Han}]{2,8})|\\s+(?:and|和|与)\\s*(?:'+personal+'|[\\p{Script=Han}]{2,8}))*?(?:[,，]?\\s+et\\s+al\\.?|\\s*等(?:人)?)?[,，\\s]*$','u').test(canonical);
    };
    const candidate=(token,from)=>{
      const owned=possessiveWorkAuthor(token,refs);
      if(owned){from+=owned.start;token=owned.token;}
      return {start:from,end:from+token.length,token,...identity(token)};
    };
    const full=candidate(text,start),candidates=[full];
    full.structured=shape(full.token,full);
    const known=refs.flatMap(r=>r.authors).flatMap(a=>[a.surname,...(a.aliases||[])]).map(norm);
    const protect=prefix=>{
      if(/(?:\bde|\bvan|\bvon|\bder|\bdel)\s*$/iu.test(prefix)||/(?:^|[^\p{L}])\p{Lu}\p{M}*\.\s*$/u.test(prefix))return true;
      const connector=prefix.match(new RegExp('(?:^|[^\\p{L}])(?:'+JOIN+')\\s*$','iu'));
      if(connector){
        // A conjunction also links narrative clauses. Preserve a preceding
        // author only with name syntax or independent surname evidence;
        // lowercase descriptive lists do not extend the following author team.
        const head=prefix.slice(0,connector.index).replace(/[,，、\s]+$/,'');
        const nameTail=new RegExp('(?:^|[\\s,，、])'+PDF_CAP_NAME+'$','u');
        return shape(head,identity(head))||nameTail.test(head)||known.some(name=>norm(head)===name||norm(head).endsWith(' '+name));
      }
      const token=prefix.replace(/[,，、\s]+$/,'');
      if(!shape(token,identity(token)))return false;
      return authorsFrom(prefix).some(a=>known.some(name=>name===norm(a.surname)||name.length>=4&&norm(a.surname).length>=4&&editDistance(name,norm(a.surname))<=1));
    };
    // The caller may have strong layout/link evidence beyond the bounded
    // textual scan. Keep its proposal in the same candidate collection.
    const starts=new Set([proposal.start,...[...text.matchAll(/[,，、]\s*|\s+|(?<=\p{Script=Han})(?=\p{Script=Latin})/gu)].map(m=>start+m.index+m[0].length)]);
    const visited=new Set([start]);
    for(let candidateStart of starts){
      if(!Number.isInteger(candidateStart)||candidateStart<=start||candidateStart>=end)continue;
      candidateStart+=leadLength(text.slice(candidateStart-start));
      if(visited.has(candidateStart)||candidateStart>=end)continue;visited.add(candidateStart);
      if(new RegExp('^'+JOIN+'(?=\\s|$)','iu').test(text.slice(candidateStart-start)))continue;
      const next=candidate(text.slice(candidateStart-start),candidateStart),{token}=next;
      if(candidates.some(c=>c.start===next.start&&c.end===next.end))continue;
      if(!shape(token,next))continue;
      if(!next.matching.length&&full.structured&&candidateStart!==proposal.start)continue;
      const prefix=text.slice(0,next.start-start);
      if(protect(prefix))continue;
      candidates.push({...next,structured:true});
    }
    // Every candidate retains its source span and supporting reference IDs.
    const views=candidates.map(c=>({start:c.start,end:c.end,authorsRaw:c.token,referenceIDs:c.matching.map(r=>r.id)}));
    if(full.matching.length)return {...full,status:'confirmed',reason:'complete-author-list',candidates:views};
    if(full.structured&&full.covered&&full.authors.length===1&&institutionName(full.authors[0].surname))return {...full,status:'confirmed',reason:'complete-institution-field',candidates:views};
    const proposed=candidates.slice(1).find(c=>c.start===proposal.start&&/\p{L}{2}[.!?]\s*[^.!?]*$/u.test(text.slice(0,c.start-start)));
    const suffix=proposed||candidates.slice(1).sort((a,b)=>a.start-b.start).find(c=>c.matching.length)||(!full.covered?candidates.slice(1).sort((a,b)=>a.start-b.start)[0]:null);
    if(!suffix)return {...full,status:full.structured?'confirmed':'uncertain',reason:full.structured?'author-syntax':'unparsed-author-text',candidates:views};
    const prefix=text.slice(0,suffix.start-start),prefixToken=prefix.replace(/[,，、\s]+$/,'');
    // "Wang, Luo, et al." is one printed author list. A comma directly before
    // et al./等 continues the preceding surname, so the citation must not be
    // re-anchored at the second author merely because that surname has its own
    // bibliography entry. Google Scholar's PDF reader links the complete list.
    const continuation=/[,，]\s*(?:et\s+al\.?|等(?:人)?)[,，]?\s*$/iu.test(suffix.token);
    const preceding=continuation&&prefixToken.match(/(?:^|[\s,，、(（])((?:(?:de|van|von|der|del)\s+)*\p{Lu}[\p{L}\p{M}'’\p{Pd}]*(?:\s+\p{Lu}[\p{L}\p{M}'’\p{Pd}]*){0,2})$/u);
    if(preceding){
      const nameStart=suffix.start-prefix.length+prefixToken.length-preceding[1].length;
      const listed=candidates.find(c=>c.start===nameStart&&c.end>=suffix.end)||candidate(text.slice(nameStart-start),nameStart);
      if(listed.structured===undefined)listed.structured=shape(listed.token,listed);
      if(listed.structured)
        return {...listed,status:'confirmed',reason:'continued-author-list',
          candidates:[...views,{start:listed.start,end:listed.end,authorsRaw:listed.token,referenceIDs:listed.matching.map(r=>r.id)}]};
    }
    const prefixParsed=identity(prefixToken);
    const sentence=/\p{L}{2}[.!?]\s*[^.!?]*$|[。！？][^。！？]*$/u.test(prefix);
    // Chinese prose and a Roman author can touch without a space. Recognize
    // explicit discourse syntax, preserving actual Chinese coauthors and
    // institutions before a comma or 和/与. The suffix still needs a complete
    // bibliography-backed author team; its publication year is checked later.
    const chineseProse=suffix.matching.length&&!institutionName(prefixToken)&&(
      /^(?:虽然|尽管|然而|但是|根据|正如|例如|这(?:也|还)?[与和])\s*$/u.test(prefixToken)||
      /(?:^|[,，。！？])\s*(?:这|此|上述(?:结果|发现)?)(?:也|还)?[与和]\s*$/u.test(prefixToken)||
      /\p{Script=Han}{5,}[,，]\s*$/u.test(prefix));
    const locative=/^(?:In|From|Across|Within|Throughout|Outside)\s+[\p{L}\p{M}'’\p{Pd} ]+[,，]\s*$/u.test(prefix);
    const embeddedAuthor=/\p{Lu}[\p{L}\p{M}'’\p{Pd}]*[,，]\s*for\b/u.test(prefix)||/\d{4}/.test(prefix);
    const definition=proposal.evidence?.kind==='term-definition';
    if(!sentence&&!locative&&!definition&&!chineseProse&&(/[,，、]\s*$/.test(prefix)&&shape(prefixToken,prefixParsed)||embeddedAuthor)){
      return {...full,status:'uncertain',reason:'competing-author-boundaries',candidates:views};
    }
    return {...suffix,status:'confirmed',reason:definition?'term-definition':proposal.matchMethod==='pdf-link'?'pdf-link':'prose-boundary',candidates:views};
  }
  function publisherCitationRanges(body,options={}) {
    const ranges=[];
    // Some publishers put a self-reference in a sidebar headed CITATION,
    // after the first body column in PDF reading order. Require a bounded
    // metadata block and a complete bibliographic identity with a DOI; a
    // heading or a year alone must never exclude ordinary prose citations.
    for(const match of body.matchAll(/(?:^|\n)[ \t]*(?:CITATION|CITE THIS ARTICLE|HOW TO CITE THIS ARTICLE)[ \t]*\n/g)){
      const start=match.index+match[0].length,tail=body.slice(start,start+1800);
      const end=tail.search(/(?:^|\n)[ \t]*(?:COPYRIGHT|ABSTRACT|KEYWORDS|(?:\d+[.)]?\s+)?Introduction)[ \t]*\n/i);
      if(end<0)continue;
      const entry=parseReference(tail.slice(0,end));
      if(entry.authorReliable&&entry.year&&entry.doi)ranges.push([start,start+end]);
    }
    // A standalone journal/year/volume/pages imprint is not an author-date
    // citation. Require its full structure plus top-of-page geometry, or an
    // adjacent standalone DOI when PDF coordinates are unavailable. Preserve
    // the text and offsets, and never blacklist the apparent surname (Res).
    const journal="\\p{Lu}[\\p{L}\\p{M}'’\\p{Pd}.]*(?:[ \\t]+(?:[\\p{L}\\p{M}'’\\p{Pd}.]+|&)){1,15}";
    const imprint=new RegExp('(?:^|\\n)([ \\t]*'+journal+'[ \\t]+\\((?:19|20)\\d{2}\\)[ \\t]+\\d{1,4}(?:[ \\t]*\\([ \\t]*\\d{1,3}(?:[–-]\\d{1,3})?[ \\t]*\\))?[ \\t]*:[ \\t]*\\d{1,7}[ \\t]*[-\\p{Pd}][ \\t]*\\d{1,7}[ \\t]*)(?=\\r?$)','gmu');
    const locations=[];let cursor=0;
    for(const block of options.bodyBlocks||[]){
      if(!block?.text)continue;
      const start=body.indexOf(block.text,cursor);if(start<0)continue;
      cursor=start+block.text.length;locations.push({start,end:cursor,block});
    }
    for(const match of body.matchAll(imprint)){
      const start=match.index+match[0].length-match[1].length,end=start+match[1].length;
      const location=locations.find(b=>b.start<=start&&b.end>=end);
      const spans=location?.block.sourceSpans?.filter(s=>Number.isFinite(s.y))||[];
      if(spans.length&&Number.isFinite(location.block.page)){
        const pageSpans=locations.filter(b=>b.block.page===location.block.page).flatMap(b=>b.block.sourceSpans||[]).filter(s=>Number.isFinite(s.y));
        const top=Math.max(...pageSpans.map(s=>s.y)),y=Math.max(...spans.map(s=>s.y)),height=Math.max(...spans.map(s=>s.height||0));
        if(height>0&&top-y<=height*1.5)ranges.push([start,end]);
      }else if(/^[ \t]*\r?\n[ \t]*(?:https?:\/\/(?:dx\.)?doi\.org\/|doi:[ \t]*)10\.\d{4,9}\/\S+[ \t]*(?=\r?\n|$)/i.test(body.slice(end))){
        ranges.push([start,end]);
      }
    }
    return ranges;
  }
  function administrativeMetadata(value) {
    // Explicit administrative labels are metadata, even when their IDs and
    // calendar dates contain numbers that resemble publication years.
    return /^(?:funded|supported|financed)\s+(?:in\s+part\s+)?by\b/i.test(space(value)) || /^(?:serial\s+(?:number|no\.?|id)|(?:(?:ethics?|ethical|research|study|institutional|irb|rec)\s+){0,3}(?:approval|protocol|registration|grant|award|permit)(?:\s+(?:number|no\.?|id|code))?|(?:审批|批准|伦理审批|伦理批准|协议|登记|注册|项目|基金)(?:编号|号码|号))\s*(?:[.:：#]|\s+(?=[\p{L}\p{N}]+[-/\p{Pd}]))/iu.test(space(value));
  }
  function identifierYear(value, index, length) {
    // A year embedded between ID segments (REC-2026-003) is not a date.
    return /[\p{L}\p{N}][-\/\p{Pd}]\s*$/u.test(value.slice(0,index)) && /^\s*[-\/\p{Pd}][\p{L}\p{N}]/u.test(value.slice(index+length));
  }
  const RESEARCH_PARTICIPANT='(?:(?:P|S|T|R|I|FG)[-_]?\\d{1,4}|(?:participants?|students?|teachers?|respondents?|interviewees?|参与者|受访者|学生|教师)\\s*(?:(?:id|no\\.?|number)\\s*)?[:#-]?\\s*(?:(?:P|S|T|R|I|FG)[-_]?)?\\d{1,4})';
  const RESEARCH_SOURCE='(?:interviews?|focus[ -]groups?|field[ -]notes?|observations?|diar(?:y|ies)|reflections?|questionnaires?|访谈(?:记录)?|焦点小组|田野笔记|观察(?:记录)?|反思(?:日志)?|学习日志|问卷)';
  const RESEARCH_DATA_MARKER=new RegExp('^'+RESEARCH_SOURCE+'\\s*[,;:，；：]\\s*'+RESEARCH_PARTICIPANT+'(?:\\s*[,;，；]\\s*'+RESEARCH_PARTICIPANT+')*$','iu');
  const RESEARCH_PROVENANCE='(?:translated\\s+from\\s+[\\p{L}\\p{M}][\\p{L}\\p{M} -]{0,60}|(?:[a-z]+[ -]round\\s+|open[ -]ended\\s+)?'+RESEARCH_SOURCE+')';
  const RESEARCH_CONTEXT_BEFORE=new RegExp('[（(]\\s*'+RESEARCH_PROVENANCE+'\\s*[)）][ \\t]*(?:\\r?\\n[ \\t]*)?$','iu');
  const RESEARCH_CONTEXT_AFTER=new RegExp('^[ \\t]*(?:\\r?\\n[ \\t]*)?[（(]\\s*'+RESEARCH_PROVENANCE+'\\s*[)）]','iu');
  function bracketMetadata(value, body, start, refs=[]) {
    const content=space(value);
    if(administrativeMetadata(content))return true;
    // Qualitative data attributions name a source type plus participant IDs.
    // Their letters/digits alone cannot establish bibliographic labels. Keep
    // explicit bibliography evidence, and never exclude a bare code such as P1.
    if(RESEARCH_DATA_MARKER.test(content)){
      const labels=content.split(/[,;，；]/).map(norm);
      if(!labels.every(label=>refs.some(ref=>ref.label&&norm(ref.label)===label)))return true;
    }
    // A bare code needs an immediately adjacent provenance annotation. Do not
    // blacklist code prefixes or infer a data source from distant prose.
    if(/^[A-Z]{1,4}[-_]?\d{1,4}$/.test(content)&&!refs.some(ref=>ref.label&&norm(ref.label)===norm(content))){
      const end=start+value.length+2;
      if(RESEARCH_CONTEXT_BEFORE.test(body.slice(Math.max(0,start-240),start))||RESEARCH_CONTEXT_AFTER.test(body.slice(end,end+240)))return true;
    }
    // Explicit grant/project labels identify metadata without a section heading.
    if(/^(?:grant|award|funding|project)\s+(?:numbers?|nos?|ids?|codes?)(?=[\s.:：#]|\d)[\s.:：#]*[\p{L}\p{N}]|^(?:基金(?:项目)?|资助(?:项目)?|项目)(?:编号|号码|号)[\s.:：#]*[\p{L}\p{N}]/iu.test(content))return true;
    // "No." and "number" alone also occur in real reference labels. Only
    // exclude them when the nearby paragraph establishes funding context.
    const compactCode=/^(?:\d{2,}[A-Z][A-Z0-9:/.\-]*|[A-Z]{2,}[-:/]\d[A-Z0-9:/.\-]*)(?:\s*[,;]\s*(?:\d{2,}[A-Z][A-Z0-9:/.\-]*|[A-Z]{2,}[-:/]\d[A-Z0-9:/.\-]*))*$/.test(content);
    if(!compactCode&&!/^(?:numbers?|nos?)(?=[\s.:：#]|\d)[\s.:：#]*[\p{L}\p{N}]/iu.test(content))return false;
    const preceding=body.slice(Math.max(0,start-1200),start);
    const paragraphs=preceding.split(/\n\s*\n/);
    let local=paragraphs.pop()||'';
    const boundaries=[...local.matchAll(/(?:^|\n)[ \t]*(?:references?|bibliography|introduction|methods?|results?|discussion|conclusions?|declaration(?:\s+of[^\n]*)?|appendix(?:\s+[^\n]*)?|参考文献|引言|方法|结果|讨论|结论)[ \t]*\n/gi)];
    if(boundaries.length){const last=boundaries.at(-1);local=local.slice(last.index+last[0].length);}
    if(/\b(?:funding|funded|grants?|awards?|supported\s+by|financial\s+support|foundation)\b|基金|资助|经费|资金支持/iu.test(local))return true;
    if(boundaries.length)return false;
    const heading=(paragraphs.at(-1)||'').trim().split('\n').at(-1)||'';
    return /^(?:funding(?:\s+(?:statement|information))?|financial\s+support|基金(?:项目)?|资助(?:信息|声明)?|经费支持)[ \t]*[:：]?[ \t]*$/i.test(heading);
  }
  function expandNumbers(value) {
    const out=[];
    for (const part of value.replace(/[，、；;]/g,',').split(',')) {
      const m=part.trim().match(/^(\d{1,6})(?:\s*[-–—~～−‐‑‒]\s*(\d{1,6}))?$/);
      if(!m) return [];
      const start=Number(m[1]),end=m[2]?Number(m[2]):start;
      if(start<1 || end<start || end-start>200) return [];
      for(let n=start;n<=end;n++)out.push(String(n));
    }
    return [...new Set(out)];
  }
  function affiliationSuperscripts(body, superscripts) {
    // A superscript is only typography. Author affiliations need both a
    // complete name-list structure and front-matter/affiliation context.
    // Return source ranges rather than deleting text or shifting PDF offsets.
    if(!superscripts.length)return [];
    const lines=Array.from(body.matchAll(/[^\n]+/g),m=>({text:m[0],start:m.index,end:m.index+m[0].length}));
    const heading=/^\s*(?:\d+(?:\.\d+)*[.)]?\s+)?(?:abstract\b|摘要|摘\s+要|introduction\b|引言|绪论|keywords\b|key\s+words\b|关键词)/i;
    const boundary=lines.findIndex(line=>heading.test(line.text));
    const limit=Math.min(boundary<0?lines.length:boundary,80),excluded=[];
    const word="\\p{Lu}[\\p{L}\\p{M}'’\\p{Pd}]*\\.?";
    const name='(?:'+word+'(?:\\s+(?:'+word+'|de|van|von|der|del|da|dos|den|la)){1,5}|[\\p{Script=Han}]{2,4})';
    const author=name+'\\s*(?:§(?:\\s*[,，]\\s*§)*|[*†‡])*\\s*';
    const authorList=new RegExp('^\\s*(?:and\\s+)?'+author+'(?:[,，、;&]\\s*(?:and\\s+)?'+author+'|\\s+and\\s+'+author+')*[,，、;]?\\s*$','u');
    const affiliation=/^\s*(?:[\d⁰¹²³⁴⁵⁶⁷⁸⁹]+(?:[,，]\d+)*[.)、]?\s*|[*†‡]\s*)?(?:(?:department|division|faculty|school|university|institute|institution|hospital|cent(?:er|re))\b|[^。\n]{0,40}(?:大学|学院|研究所|研究院|医院))|^\s*(?:correspond(?:ing author|ence)|通讯作者|通信作者)\s*[:：]/i;
    for(let i=0;i<limit;i++) {
      // PDF author lists may wrap after a comma or "and". Keep the strict
      // whole-list grammar when considering up to four adjacent source lines.
      for(let j=i;j<Math.min(i+4,limit);j++) {
        const start=lines[i].start,end=lines[j].end;
        const markers=superscripts.filter(([s,e])=>s>=start&&e<=end);
        if(!markers.length)continue;
        let text=body.slice(start,end);
        for(const [s,e] of markers.slice().sort((a,b)=>b[0]-a[0]))text=text.slice(0,s-start)+'§'+text.slice(e-start);
        text=foldPdfAccents(text.replace(/\biD\b|\bORCID\b/g,'').replace(/\uF02A/g,'*')).replace(/\s+/g,' ').trim();
        if(!authorList.test(text))continue;
        const nearby=lines.slice(j+1,Math.min(j+9,boundary<0?lines.length:boundary)).some(line=>affiliation.test(line.text));
        if(boundary<0&&!nearby)continue;
        // Never infer an author region after the first abstract/body heading.
        excluded.push(...markers);
      }
    }
    return excluded;
  }
  function parentheticalGroups(body,interruptions=[]){
    const pairs={'(':')','（':'）','[':']','【':'】'},stack=[],groups=[];
    for(let index=0;index<body.length;index++){
      const char=body[index];
      if(pairs[char]){stack.push({index,close:pairs[char],children:[]});continue;}
      if(stack.at(-1)?.close!==char)continue;
      const group=stack.pop();group.end=index+1;
      if(stack.length)stack.at(-1).children.push(group);
      if(index-group.index>4000)continue;
      const start=group.index+1,end=index;
      const masks=[...group.children.filter(child=>!(body[child.index]==='['&&new RegExp('^\\s*'+YEAR+'\\s*$','i').test(body.slice(child.index+1,child.end-1)))).map(child=>[child.index,child.end]),
        ...interruptions.filter(gap=>gap.start>group.index&&gap.end<group.end).map(gap=>[gap.start,gap.end])];
      let content=body.slice(start,end);
      // Mask only the parsing view, retaining every original UTF-16 offset.
      // Nested groups are parsed independently, including genuine footnote
      // citations inside an interrupted outer citation.
      for(const [a,b] of masks.sort((a,b)=>b[0]-a[0]))content=content.slice(0,a-start)+content.slice(a-start,b-start).replace(/[^\r\n]/g,' ')+content.slice(b-start);
      const match=[body.slice(group.index,group.end),content];match.index=group.index;match.end=group.end;groups.push(match);
    }
    return groups;
  }
  function extract(body,refs,options={}) {
    const originalBody=body;
    // Restore a lowercase PDF surname only at a citation boundary, with
    // first-author and year evidence. Keep UTF-16 positions in both views.
    const known=new Set(refs.filter(r=>r.authorReliable&&r.year&&r.authors.length)
      .map(r=>r.authors[0].surname.toLowerCase()+':'+r.year));
    const citationView=text=>comparisonText(text).replace(
      /([(;；]\s*|^|\s)(\p{Ll})([ \t]?)(\p{Ll}{2,})(\s+et\s+al\.?)?(\s*(?:[,(]\s*)?)((?:18|19|20)\d{2}[a-z]?)(?=[\s,;:.)]|$)/gu,
      (raw,prefix,first,gap,rest,team,sep,year)=>{
        if(!/[(;；]/.test(prefix)&&!team)return raw;
        if(!known.has(first+rest+':'+year))return raw;
        const upper=first.toUpperCase();
        return upper.length===first.length?prefix+upper+rest+gap+(team||'')+sep+year:raw;
      });
    body=citationView(body);
    if(body!==originalBody&&options.bodyBlocks){
      // A surname and its year may occupy separate PDF rows. Reuse the
      // whole-document comparison so each row keeps its links and position.
      let cursor=0;
      options={...options,bodyBlocks:options.bodyBlocks.map(block=>{
        const start=originalBody.indexOf(block.text,cursor);
        if(start<0)return block;
        cursor=start+block.text.length;
        return {...block,text:body.slice(start,cursor)};
      })};
    }
    const cites=[],noteRanges=[], occupied=[];
    const typographicSuperscripts=[],bodyLocations=[],pdfLinks=[];let blockBase=0;
    for(const b of options.bodyBlocks||[]) {
      const pos=body.indexOf(b.text,blockBase);if(pos<0)continue;
      bodyLocations.push({start:pos,end:pos+b.text.length,page:b.page,block:b});
      for(const link of [...(b.pdfLinks||[]),...(b.wordLinks||[]).filter(l=>l.anchor&&l.referenceIndexes?.length).map(l=>({...l,target:l.anchor,source:'word'}))]){
        if(!link.target||!Number.isInteger(link.start)||!Number.isInteger(link.end)||link.start<0||link.end>b.text.length||link.end<=link.start)continue;
        const next={...link,start:pos+link.start,end:pos+link.end},last=pdfLinks.at(-1);
        if(last&&last.target===next.target&&last.source===next.source&&/^\s*$/.test(body.slice(last.end,next.start))&&!/\n[ \t]*\n/.test(body.slice(last.end,next.start)))last.end=Math.max(last.end,next.end);
        else pdfLinks.push(next);
      }
      for(const [s,e] of b.superscripts||[])if(expandNumbers(body.slice(pos+s,pos+e)).length)typographicSuperscripts.push([pos+s,pos+e]);
      blockBase=pos+b.text.length;
    }
    const cells=new Map();
    if(!options.tableCellParsing)for(const location of bodyLocations){
      const cell=location.block.tableCell?.id||location.block.tablePath?.findLast(p=>p.type==='cell')?.path;
      if(!cell)continue;
      if(!cells.has(cell))cells.set(cell,[]);cells.get(cell).push(location);
    }
    const cellRanges=[...cells.values()].map(locations=>({locations,start:locations[0].start,end:locations.at(-1).end}));
    const interruptions=[];
    for(const next of bodyLocations){
      if(!next.block.pdfContinuation)continue;
      const before=bodyLocations.find(b=>b.block.sourceLineIndex===next.block.pdfContinuation.from&&b.block.pdfParagraphID===next.block.pdfParagraphID);
      if(!before||before.end>=next.start)continue;
      const between=bodyLocations.filter(b=>b.start>=before.end&&b.end<=next.start);
      if(between.length&&between.every(b=>['table','figure','caption','line-number'].includes(b.block.regionRole)))interruptions.push({start:before.end,end:next.start,reason:'paragraph-layout-continuation'});
    }
    for(let i=0;i<bodyLocations.length;i++){
      const first=bodyLocations[i];if(!/\p{L}[-‐‑]$/u.test(first.block.text)||!first.block.sourceSpans?.length||!Number.isFinite(first.page))continue;
      const next=bodyLocations.find(location=>location.page===first.page+1);
      if(!next||!/^\p{Ll}/u.test(next.block.text)||!next.block.sourceSpans?.length)continue;
      const ends=[first.block.sourceSpans.at(-1),next.block.sourceSpans[0]];
      if(ends.some(span=>!['x','y','height'].every(key=>Number.isFinite(span[key]))||span.height<=0))continue;
      const prior=body.slice(Math.max(0,first.end-500),first.end),cut=Math.max(prior.lastIndexOf(';'),prior.lastIndexOf('；'),prior.lastIndexOf('('),prior.lastIndexOf('（'));
      if(cut<0)continue;
      const tail=body.slice(next.start,next.start+250).match(new RegExp('^([^;；()]{1,180}?)[,，]?\\s+('+DATE_WITH_PAIR+')','iu'));
      if(!tail)continue;
      const author=parseAuthorToken(prior.slice(cut+1)+' '+tail[1],refs);
      // Confirm the whole author field, independently of its date. A known
      // trailing coauthor cannot erase an explicit preceding author.
      if(!refs.some(ref=>authorMatch({...author,system:'author-date'},ref)))continue;
      if(next.start>first.end)interruptions.push({start:first.end,end:next.start});
    }
    // An already complete group member can resume after a floating table too;
    // no unfinished surname or bibliography match is required. Source roles,
    // adjacent pages, a printed separator and an independently structured tail
    // are all required before masking the floating rows in the parsing view.
    for(let i=1;i<bodyLocations.length;i++){
      const next=bodyLocations[i],prior=bodyLocations[i-1];
      if(!Number.isFinite(next.page)||next.page!==prior.page+1)continue;
      let at=i-1;
      while(at>=0&&bodyLocations[at].page===prior.page&&['table','caption','footnote','line-number'].includes(bodyLocations[at].block.regionRole))at--;
      const before=bodyLocations[at];if(!before||at===i-1||before.page!==prior.page)continue;
      const prefix=body.slice(Math.max(0,before.end-2000),before.end),open=Math.max(prefix.lastIndexOf('('),prefix.lastIndexOf('（'));
      if(open<0||/[)）]/.test(prefix.slice(open))||!new RegExp('(?:'+DATE_WITH_PAIR+')[;；,，]\\s*$','iu').test(prefix))continue;
      const tail=next.block.text.match(new RegExp('^\\s*([^;；()（）]{1,180}?)[,，]?\\s+('+DATE_WITH_PAIR+')(?:\\s*[,，]\\s*(?:p{1,2}\\.?\\s*)?\\d+(?:[–-]\\d+)?)?\\s*[)）]','iu'));
      if(!tail||!likelyAuthor(tail[1]))continue;
      const boundary=inspectAuthorBoundary({text:tail[1],start:next.start},refs);
      if(!boundary.structured)continue;
      interruptions.push({start:before.end,end:next.start,reason:'floating-source-region'});
    }
    interruptions.sort((a,b)=>a.start-b.start);
    // Ordinary PDF rows are joined by one newline. Recover a paragraph break
    // only with two-sided layout evidence: an indented first line, followed
    // by a return to the previous left margin, with a shorter preceding line.
    // Do not infer paragraph breaks from a newline or an initial by itself.
    const paragraphStarts=[...body.matchAll(/\r?\n[ \t]*\r?\n[ \t]*/g)].map(m=>m.index+m[0].length);
    const rowLayout=location=>{
      const spans=location.block.sourceSpans||[];
      if(!spans.length||spans.some(s=>![s.x,s.y,s.width,s.height].every(Number.isFinite)))return null;
      return {x:Math.min(...spans.map(s=>s.x)),right:Math.max(...spans.map(s=>s.x+s.width)),y:spans[0].y,height:Math.max(...spans.map(s=>s.height))};
    };
    for(let i=0;i<bodyLocations.length;i++){
      const current=bodyLocations[i],previous=bodyLocations[i-1],next=bodyLocations[i+1];
      if(current.block.paragraphStart===true)paragraphStarts.push(current.start);
      if(!previous||!next||!Number.isFinite(current.page)||previous.page!==current.page||next.page!==current.page)continue;
      if(previous.block.text.length<20||current.block.text.length<30||next.block.text.length<30)continue;
      const p=rowLayout(previous),c=rowLayout(current),n=rowLayout(next);if(!p||!c||!n)continue;
      const h=c.height,indent=c.x-p.x;
      if(h>0&&indent>=h*.6&&indent<=h*3&&Math.abs(p.x-n.x)<=h*.35&&
        Math.abs(c.right-n.right)<=h*1.5&&n.right-p.right>=h*1.5&&
        p.y>c.y&&c.y>n.y&&p.y-c.y<=h*2.2&&c.y-n.y<=h*2.2&&
        Math.abs(p.height-h)<=h*.15&&Math.abs(n.height-h)<=h*.15)paragraphStarts.push(current.start);
    }
    paragraphStarts.sort((a,b)=>a-b);
    const paragraphStart=(start,end)=>paragraphStarts.filter(p=>p>start&&p<end).at(-1)??start;
    const unicodeSuperscripts=Array.from(body.matchAll(/[⁰¹²³⁴⁵⁶⁷⁸⁹]+(?:[,，、;；⁻–—−‐‑‒-][⁰¹²³⁴⁵⁶⁷⁸⁹]+)*/g),m=>[m.index,m.index+m[0].length]);
    const authorMarkers=affiliationSuperscripts(body,[...new Map([...unicodeSuperscripts,...typographicSuperscripts].map(r=>[r.join(':'),r])).values()]);
    const firstPage=bodyLocations.find(l=>Number.isFinite(l.page))?.page;
    const firstPageHasAffiliations=bodyLocations.some(l=>l.page===firstPage&&/\b(?:university|institute|department|hospital|school)\b/i.test(l.block.text));
    if(firstPageHasAffiliations)for(const [start,end] of typographicSuperscripts){
      const row=bodyLocations.find(l=>l.page===firstPage&&start>=l.start&&end<=l.end);if(!row)continue;
      const text=row.block.text,names=[...text.matchAll(/\b\p{Lu}[\p{L}'’.-]+\s+\p{Lu}[\p{L}'’.-]+/gu)];
      if(names.length>=2&&names.some(m=>m.index+m[0].length<=start-row.start&&start-row.start-(m.index+m[0].length)<=2))authorMarkers.push([start,end]);
    }
    // A PDF footnote needs more than a raised digit: the same-page footer must
    // repeat its number, followed by smaller explanatory text beside that label.
    // Use the retained PDF coordinates; text and offsets remain untouched.
    const footnoteMarkers=[];
    for(const [start,end] of typographicSuperscripts){
      const number=body.slice(start,end).trim();if(!/^\d{1,3}$/.test(number))continue;
      const anchor=bodyLocations.find(b=>start>=b.start&&end<=b.end);
      const spans=anchor?.block.sourceSpans||[];
      const marker=spans.find(s=>start-anchor.start>=s.start&&end-anchor.start<=s.end);
      const bodyHeight=Math.max(0,...spans.map(s=>s.height||0));
      if(!marker||!Number.isFinite(anchor.page)||marker.height>=bodyHeight*.9)continue;
      const pageTop=Math.max(...bodyLocations.filter(b=>b.page===anchor.page).flatMap(b=>(b.block.sourceSpans||[]).map(s=>s.y||0)));
      const footer=bodyLocations.some((b,i)=>{
        if(b===anchor||b.page!==anchor.page)return false;
        const label=b.block.text.match(/^\s*(\d{1,3})(?:[.)]?\s+(.+)|\s*)$/);
        if(!label||label[1]!==number)return false;
        const labelSpan=b.block.sourceSpans?.[0];
        const content=label[2]?b:bodyLocations[i+1];
        const textSpan=label[2]?b.block.sourceSpans?.find(s=>s.start>=label[0].indexOf(label[2])):content?.block.sourceSpans?.[0];
        return content?.page===anchor.page && space(label[2]||content.block.text).length>20 &&
          labelSpan&&textSpan&&labelSpan.y<pageTop*.35 && labelSpan.y<marker.y-bodyHeight*3 &&
          labelSpan.height<textSpan.height*.9 && textSpan.height<bodyHeight*.95 &&
          Math.abs(textSpan.y-labelSpan.y)<textSpan.height*1.5 && Math.abs(textSpan.x-labelSpan.x)<bodyHeight*8;
      });
      if(footer)footnoteMarkers.push([start,end]);
    }
    // Publisher cover sheets describe how to cite this document itself.
    // Preserve the cover text for navigation, but exclude its explicit metadata label.
    const publisherCitation=start=>/(?:^|\n)\s*To cite this article:\s*[^()\n]{0,200}$/i.test(body.slice(Math.max(0,start-300),start));
    const publisherRanges=publisherCitationRanges(body,options);
    const structuralRanges=tokens?.structuralReferences?.(body)||[];
    const nonCitationNumbers=[];
    // Research questions and inclusion criteria use ordered round-bracket
    // labels. Require an explicit list introduction plus consecutive members;
    // a bibliography number alone never establishes this interpretation.
    for(const first of body.matchAll(/[（(]1[)）](?=\s*\p{L})/gu)){
      const before=body.slice(Math.max(0,first.index-200),first.index);
      if(!/(?:问题|标准|条件|步骤|如下|以下|包括|questions?|criteria|following|as follows|steps?|where|message)[^。！？.!?]{0,100}[:：]\s*[“"‘']?\s*$/iu.test(before))continue;
      const members=[];let expected=1,last=first.index;
      for(const m of body.slice(first.index,first.index+1400).matchAll(/[（(](\d{1,2})[)）](?=\s*\p{L})/gu)){
        const at=first.index+m.index;
        if(Number(m[1])!==expected||at-last>600)break;
        members.push([at,at+m[0].length]);last=at;expected++;
      }
      if(members.length>=2)nonCitationNumbers.push(...members);
    }
    // Printed subsection lists can introduce themselves by repeated short
    // titles instead of a colon. Require consecutive labels, a complete title
    // sentence, and matching PDF margins/type; an isolated "research (1)"
    // remains eligible as a citation.
    let titledList=[];
    const finishList=()=>{if(titledList.length>=2)nonCitationNumbers.push(...titledList.map(row=>row.range));titledList=[];};
    for(const location of bodyLocations){
      const m=location.block.text.match(/^\s*[（(](\d{1,2})[)）]\s*\p{Script=Han}[^。！？\n]{1,35}。\s*\p{L}/u);
      if(!m)continue;
      const row=rowLayout(location),previous=titledList.at(-1),number=Number(m[1]);
      if(!row){finishList();continue;}
      if(number===1){finishList();titledList.push({number,row,page:location.page,range:[location.start+m[0].search(/[（(]/),location.start+m[0].indexOf(')')+1]});}
      else if(previous&&number===previous.number+1&&location.page>=previous.page&&location.page<=previous.page+1&&Math.abs(row.x-previous.row.x)<row.height&&Math.abs(row.height-previous.row.height)<row.height*.15){
        const marker=location.block.text.match(/^\s*[（(]\d+[)）]/)[0];
        titledList.push({number,row,page:location.page,range:[location.start+marker.search(/[（(]/),location.start+marker.length]});
      }else finishList();
    }
    finishList();
    // Frequency tables can print counts immediately after short row labels,
    // including a label/count split across PDF rows. Infer that convention
    // only within a captioned page and with several independent examples.
    for(const page of new Set(bodyLocations.map(l=>l.page).filter(Number.isFinite))){
      const rows=bodyLocations.filter(l=>l.page===page),caption=rows.findIndex(l=>/^(?:table|表)\s*\d+|^[（(]续表[)）]/iu.test(l.block.text.trim()));
      if(caption<0)continue;
      const header=rows.slice(caption,caption+5).map(l=>l.block.text).join(' '),tableText=rows.slice(caption).map(l=>l.block.text).join('\n');
      const frequency=/频数|频次|次数|样本数|\b(?:frequenc(?:y|ies)|counts?)\b/iu.test(header);
      // A continued table can repeat its column headers after a long stack of
      // row labels. The explicit continuation caption bounds that evidence.
      const continued=/^[（(]续表[)）]/.test(rows[caption].block.text.trim());
      const qualitative=/示例|例证|原话|访谈|语料|\b(?:examples?|extracts?|excerpts?|quotations?)\b/iu.test(continued?tableText:header)&&
        [...tableText.matchAll(/[（(][A-Z]{1,3}\d+(?:\s*[,，]\s*[A-Z]{1,3}\d+)+[)）]/g)].length>=2;
      if(!frequency&&!qualitative)continue;
      const labels=[];
      for(let i=caption+1;i<rows.length;i++){
        const row=rows[i],text=row.block.text;
        if(frequency){
          for(const m of text.matchAll(/[（(]\s*\d{1,4}\s*[)）](?=\s*(?:[;；]|$))/gu)){
            const prefix=text.slice(0,m.index),label=prefix.slice(Math.max(prefix.lastIndexOf(';'),prefix.lastIndexOf('；'))+1).replace(/\s/g,'');
            const priorText=rows[i-1]?.block.text||'',prior=priorText.slice(Math.max(priorText.lastIndexOf(';'),priorText.lastIndexOf('；'))+1).replace(/\s/g,'');
            if(/^\p{Script=Han}{1,60}$/u.test(label)||!label&&/^\p{Script=Han}{2,60}$/u.test(prior))labels.push([row.start+m.index,row.start+m.index+m[0].length]);
          }
        }
        for(const m of text.matchAll(/(?:^|\s)(\p{Script=Han}{1,18})[（(](\d{1,4})[)）](?=\s|$)/gu)){
          if(m[1].length<2&&!/^\p{Script=Han}{2,18}$/u.test(rows[i-1]?.block.text||''))continue;
          const at=row.start+m.index+m[0].indexOf(m[2])-1;labels.push([at,at+m[2].length+2]);
        }
        if(/^[（(]\d{1,4}[)）]$/.test(text)&&/^\p{Script=Han}{2,18}$/u.test(rows[i-1]?.block.text||''))labels.push([row.start,row.end]);
      }
      if(labels.length>=3)nonCitationNumbers.push(...labels);
    }
    const add=(start,end,system,fields={})=>{
      if((system==='numeric'||system==='label')&&structuralRanges.some(({range:[s,e]})=>start>=s&&end<=e))return;
      if(system==='numeric'&&nonCitationNumbers.some(([s,e])=>start>=s&&end<=e))return;
      if(system==='numeric'&&/^[（(]/.test(body.slice(start,end))&&/§\s*\d+(?:\.\d+)*(?:\([a-z]\))?\s*$/i.test(body.slice(Math.max(0,start-35),start)))return;
      if(system==='numeric'&&/^[（(]/.test(body.slice(start,end))&&/(?:^|[^\p{L}])(?:F|t|χ|χ²)\s*$/u.test(body.slice(Math.max(0,start-15),start))&&/^\s*[=<>≤≥]\s*[-−]?\d/.test(body.slice(end,end+30)))return;
      // Brackets and author/date fields cannot borrow text from another cell.
      if(fields.matchMethod!=='table-cell'&&cellRanges.some(cell=>start<cell.end&&end>cell.start))return;
      const location=bodyLocations.find(b=>start>=b.start&&start<b.end);
      if(system==='author-date'&&location&&/^\s*\(\s*see\b[^()]*\)\s*$/i.test(location.block.text)){
        const form=bodyLocations.some(l=>l.start<location.start&&/^\s*Reporting Summary\s*$/.test(l.block.text)&&l.page<location.page);
        const prompts=bodyLocations.filter(l=>l.page===location.page&&/^\s*(?:Specify|Describe|Provide|Report|Indicate)\b/i.test(l.block.text));
        if(form&&prompts.length>=5)return;
      }
      if(system==='author-date'&&fields.yearRange&&location&&/^(?:figure|fig\.?|chart|图)\s*\d+[.:：\s]/iu.test(location.block.text)&&/\b(?:year|period|date)\b|年份|年度/i.test(body.slice(start,end)))return;
      if(bodyLocations.some(l=>l.block.citationSearchEligible===false&&start<l.end&&end>l.start&&
        !(l.block.regionRole==='line-number'&&interruptions.some(gap=>gap.start<=l.start&&gap.end>=l.end&&start<gap.start&&end>gap.end))))return;
      if(publisherRanges.some(([s,e])=>start>=s&&end<=e))return;
      if(system==='author-date' && publisherCitation(start))return;
      if(system==='numeric' && authorMarkers.some(([s,e])=>start>=s&&end<=e))return;
      if(system==='numeric' && footnoteMarkers.some(([s,e])=>start>=s&&end<=e))return;
      if(system==='author-date'&&!fields.sourceRanges){
        const gaps=interruptions.filter(gap=>gap.start>start&&gap.end<end);
        if(gaps.length){
          const ranges=[];let cursor=start;
          for(const gap of gaps){ranges.push([cursor,gap.start]);cursor=gap.end;}ranges.push([cursor,end]);
          const sourceRanges=ranges.map(([s,e])=>{const value=body.slice(s,e);return [s+(value.match(/^\s*/)?.[0].length||0),e-(value.match(/\s*$/)?.[0].length||0)];}).filter(([s,e])=>e>s);
          const raw=sourceRanges.map(([s,e])=>body.slice(s,e)).join(' ');fields={...fields,sourceRanges,raw,quote:raw};
        }
      }
      if(system==='author-date'){
        const {authorInput,...rest}=fields;fields=rest;
        const raw=fields.raw||body.slice(start,end),view=normalizedSource(raw),needle=space(fields.authorsRaw||'');
        const authorIndex=view.text.indexOf(needle),sourceAuthor=authorIndex>=0?view.field(authorIndex,authorIndex+needle.length):null;
        let input=authorInput||{text:sourceAuthor?.text||fields.authorsRaw||'',start:start+(sourceAuthor?.range[0]||0)};
        const proposedStart=fields.secondarySource&&authorInput?input.start:sourceAuthor?start+sourceAuthor.range[0]:fields.citationType==='narrative'?start:input.start;
        if(authorInput&&proposedStart<input.start)input={text:body.slice(proposedStart,input.start+input.text.length),start:proposedStart};
        const boundary=inspectAuthorBoundary(input,refs,{start:proposedStart,matchMethod:fields.matchMethod,evidence:fields.boundaryEvidence});
        const squareDate=fields.citationType==='narrative'&&/[\[［][^\]］]*[\]］]$/u.test(raw);
        if(squareDate&&!boundary.structured&&boundary.status!=='confirmed')return;
        const bracketDates=raw.match(/[\[［]([^\]］]+)[\]］]$/u);
        const numericNumbers=bracketDates&&/^\s*\d{4}(?:\s*[,，;；–—-]\s*\d{4})*\s*$/.test(bracketDates[1])?expandNumbers(bracketDates[1]):[];
        const numericAlternatives=refs.filter(r=>r.number&&numericNumbers.includes(r.number));
        if(numericAlternatives.length){boundary.status='uncertain';boundary.reason='author-date-or-numeric';boundary.candidates.push({start,end,token:raw,referenceIDs:numericAlternatives.map(r=>r.id),system:'numeric'});}
        // Discontinuous PDF recoveries already have independent source ranges.
        // Their validated author team must not be remapped through joined text.
        if(!fields.sourceRanges){
          fields={...fields,authors:boundary.authors,authorsRaw:boundary.authorsRaw,etal:boundary.etal,authorDetails:authorInitialDetails(boundary.authors,boundary.authorsRaw)};
          if(fields.citationType==='narrative')start=boundary.start;
        }
        const dateBase=Math.max(start,boundary.end);
        const dateMatches=[...body.slice(dateBase,end).matchAll(new RegExp('(?<![\\p{L}\\p{N}])('+DATE_WITH_PAIR+')(?![\\p{L}\\p{N}])','giu'))];
        for(const date of dateMatches)date.index+=dateBase-start;
        let date=dateMatches.find(m=>[fields.year,...(fields.yearPair||[]),...(fields.yearRange||[])].includes(dateNorm(m[1])))||dateMatches[0];
        if(fields.abbreviatedDate){
          const abbreviated=new RegExp('[,，]\\s*('+escape(fields.abbreviatedDate)+')(?=\\s*[,，;；)）\\]］]|\\s*$)','i').exec(body.slice(start,end));
          if(abbreviated){date=[abbreviated[1],abbreviated[1]];date.index=abbreviated.index+abbreviated[0].lastIndexOf(abbreviated[1]);}
        }
        const dateStart=date?start+date.index:null,dateEnd=date?dateStart+date[0].length:null;
        const locator=date?tokens?.parseLocator?.(body.slice(dateEnd,end)):null;
        const field=(a,b)=>a!==null&&b>a?{text:body.slice(a,b),range:[a,b]}:null;
        fields.structure={author:field(boundary.start,boundary.end),date:date?field(dateStart,dateEnd):null,
          locator:locator?field(dateEnd,dateEnd+locator.raw.length):null,prefix:field(input.start,boundary.start),
          boundary:{status:fields.sourceRanges?'confirmed':boundary.status,reason:fields.sourceRanges?'pdf-source-ranges':boundary.reason,candidates:boundary.candidates}};
        if(fields.sourceRanges){
          const joinedField=(a,b)=>{
            const ranges=[];let offset=0;
            for(const [s,e] of fields.sourceRanges){
              const left=Math.max(a,offset),right=Math.min(b,offset+e-s);
              if(right>left)ranges.push([s+left-offset,s+right-offset]);
              offset+=e-s+1;
            }
            return ranges.length?{text:raw.slice(a,b),ranges,...(ranges.length===1?{range:ranges[0]}:{})}:null;
          };
          const joinedDates=[...raw.matchAll(new RegExp('('+DATE_WITH_PAIR+')','gi'))];
          const joinedDate=joinedDates.find(m=>[fields.year,...(fields.yearPair||[]),...(fields.yearRange||[])].includes(dateNorm(m[1])))||joinedDates[0];
          fields.structure.author=sourceAuthor?joinedField(...sourceAuthor.range):null;
          fields.structure.date=joinedDate?joinedField(joinedDate.index,joinedDate.index+joinedDate[0].length):null;
          const joinedLocator=joinedDate?tokens?.parseLocator?.(raw.slice(joinedDate.index+joinedDate[0].length)):null;
          fields.structure.locator=joinedLocator?joinedField(joinedDate.index+joinedDate[0].length,joinedDate.index+joinedDate[0].length+joinedLocator.raw.length):null;fields.structure.prefix=null;
        }
        if(boundary.status==='uncertain'&&!fields.sourceRanges){
          fields.boundaryCandidates=boundary.candidates.map(c=>({...c,authorRange:[c.start,c.end],end}));
          fields.boundaryReferenceIDs=[...new Set(boundary.candidates.flatMap(c=>c.referenceIDs))];
        }else {delete fields.boundaryCandidates;delete fields.boundaryReferenceIDs;}
      }
      cites.push({start,end,raw:body.slice(start,end),quote:body.slice(start,end),system,authors:[],year:'',...fields});occupied.push([start,end]);
    };
    // DOCX import keeps explicit note provenance; do not confuse note IDs with bibliography numbers.
    const noteRe=/（(?:脚注|尾注)\s*([^：]+)：([\s\S]*?)）/g;
    let match,previousNote=null;
    const isBibliographicNote=content=>{
      const p=parseReference(content);
      return !!p.doi || !!(p.authorReliable && p.year && p.title && p.title!==p.content) || /^\s*[\p{Lu}\p{Script=Han}][^,，]{1,70}[,，]\s*.+[,，]\s*(?:p(?:p)?\.?\s*)?\d/u.test(content);
    };
    while((match=noteRe.exec(originalBody))) {
      const content=match[2], start=match.index, end=noteRe.lastIndex;
      noteRanges.push([start,end]);
      if (/^\s*(?:ibid\.?|同上|同前)/i.test(comparisonText(content))) {
        add(start,end,'note',{noteContent:content,previousNote,ibid:true});
      } else if (isBibliographicNote(content)) {
        const parsed=parseReference(content);
        const c={noteContent:content,noteReference:parsed};
        add(start,end,'note',c);previousNote=cites.at(-1);
      }
    }
    // Plain-text notes are scoped by their heading. The note number is not a reference number.
    const notesHeading=/(?:^|\n)\s*(?:footnotes|endnotes|notes|脚注|尾注|注释)\s*[:：]?\s*\n/gi;
    while((match=notesHeading.exec(body))) {
      const region=body.slice(notesHeading.lastIndex),lineRe=/^\s*(?:\[(\d+)\]|(\d+)[.)、])\s+(.+)$/gm;let line;
      while((line=lineRe.exec(region))) {
        const start=notesHeading.lastIndex+line.index,end=start+line[0].length,content=line[3];
        if(noteRanges.some(([s,e])=>start>=s&&start<e))continue;
        noteRanges.push([start,end]);
        if(/^\s*(?:ibid\.?|同上|同前)/i.test(content)) add(start,end,'note',{noteContent:content,previousNote,ibid:true});
        else if (isBibliographicNote(content)) {add(start,end,'note',{noteContent:content,noteReference:parseReference(content)});previousNote=cites.at(-1);}
      }
    }
    const inNote=start=>noteRanges.some(([s,e])=>start>=s&&start<e);
    // PDF streams may put a floating table/footnote between parts of an author
    // list. The connector may be on either page; source offsets stay separate.
    const interruptedAuthorList=(content,base)=>{
      const firstLine=content.match(/^([^\n]+)\n/),lastLine=content.match(/\n([^\n]+)$/);
      if(!firstLine||!lastLine||lastLine.index<firstLine[0].length)return null;
      const prefix=firstLine[1].trim(),tail=lastLine[1].trim();
      const resumed=tail.match(new RegExp('^(.+?)[,，]?\\s+('+DATE_WITH_PAIR+')(?:\\s*,\\s*(?:p{1,2}\\.?\\s*)?\\d+(?:[–-]\\d+)?)?\\s*$','iu'));
      if(!resumed)return null;
      const name="(?:(?:[A-Z]\\.\\s*)+)?(?:(?:de|van|von|del|der)\\s+)*"+PDF_CAP_NAME+'(?:\\s+'+PDF_CAP_NAME+')*';
      const authorList=new RegExp('^'+name+'(?:\\s*[,，、]\\s*'+name+'|\\s*,?\\s+(?:and|&)\\s+'+name+')*[,，]?$', 'u');
      const opening=prefix.replace(/(?:&|\band|[,，、])\s*$/u,'').trim();
      const closing=resumed[1].replace(/^(?:and\b|&)\s*/u,'').trim();
      if(!/(?:&|\band|[,，、])\s*$/u.test(prefix)&&!/^(?:and\b|&)\s*/u.test(resumed[1]))return null;
      if(!authorList.test(opening)||!authorList.test(closing))return null;
      const prefixStart=base+firstLine[1].indexOf(prefix),prefixEnd=prefixStart+prefix.length;
      const tailStart=base+content.lastIndexOf(lastLine[1])+lastLine[1].indexOf(tail);
      const firstBlock=bodyLocations.find(b=>prefixStart>=b.start&&prefixEnd<=b.end);
      const lastBlock=bodyLocations.find(b=>tailStart>=b.start&&tailStart+tail.length<=b.end);
      // Neither a matching bibliography nor a stray table year proves a join.
      if(!Number.isFinite(firstBlock?.page)||!Number.isFinite(lastBlock?.page)||lastBlock.page!==firstBlock.page+1)return null;
      const sourceRanges=[[prefixStart,prefixEnd],[tailStart,tailStart+tail.length]];
      const raw=sourceRanges.map(([s,e])=>body.slice(s,e)).join(' ');
      const dateFields=citationDateFields([...resumed[2].matchAll(new RegExp('('+DATE+')','gi'))],resumed[2])[0];
      return {start:prefixStart,end:tailStart+tail.length,fields:{...parseAuthorToken(prefix+' '+resumed[1],refs),...dateFields,citationType:'parenthetical',sourceRanges,raw,quote:raw}};
    };
    // A floating PDF table can interrupt a citation across a page break.
    // Keep a bounded scan, then use individual author/year spans for long groups.
    const coordinatedName='(?:'+INITIALS+')?(?:(?:de|van|von|der|del|da)\\s+)*'+PDF_CAP_NAME+'(?:\\s+'+PDF_CAP_NAME+')*';
    const coordinatedAuthors=coordinatedName+'(?:\\s*[,，]\\s*'+coordinatedName+'|\\s*,?\\s+(?:and|&)\\s+'+coordinatedName+')*(?:\\s+et\\s+al\\.?)?';
    const coordinatedWork=new RegExp('\\s+(?:and|&)\\s+(?='+coordinatedAuthors+'[,，]?\\s+(?:'+DATE+')(?![\\p{L}\\p{N}]))','gu');
    const splitCommaWorks=(text,offset)=>{
      if(tokens?.authorDateSegments)return tokens.authorDateSegments(text,{isAuthor:(author,at)=>{
        if(!likelyAuthor(author))return false;const start=offset+at,boundary=inspectAuthorBoundary({text:author,start},refs);
        return Boolean(boundary.structured&&boundary.start<=start+(author.match(/^\s*/)?.[0].length||0));
      }}).map(part=>({text:part.text,start:offset+part.range[0]}));
      const dates=[...text.matchAll(new RegExp('(?<![\\p{L}\\p{N}])('+DATE_WITH_PAIR+')(?![\\p{L}\\p{N}])','giu'))].filter(date=>!dateInLocator(text,date));
      const cuts=[];
      // Work backwards from each date to its complete author field. A comma
      // followed by another date continues the same author's date list; a
      // comma followed by a new author/date field starts a separate work.
      // Bibliography matches are not required: unknown and incorrect authors
      // must be split and checked independently too.
      for(let i=dates.length-1;i>0;i--){
        const previousEnd=dates[i-1].index+dates[i-1][0].length;
        const between=text.slice(previousEnd,dates[i].index);
        for(const separator of between.matchAll(/[,，、]/g)){
          const author=between.slice(separator.index+separator[0].length);
          if(!likelyAuthor(author))continue;
          const start=offset+previousEnd+separator.index+separator[0].length;
          const boundary=inspectAuthorBoundary({text:author,start},refs);
          if(!boundary.structured||boundary.start>start+(author.match(/^\s*/)?.[0].length||0))continue;
          cuts.push({end:previousEnd+separator.index,next:previousEnd+separator.index+separator[0].length});
          break;
        }
      }
      cuts.sort((a,b)=>a.end-b.end);
      const chunks=[];let start=0;
      for(const cut of cuts){chunks.push({text:text.slice(start,cut.end),start:offset+start});start=cut.next;}
      chunks.push({text:text.slice(start),start:offset+start});
      return chunks;
    };
    // APA 7 §8.6: the work after "as cited in" is the consulted source.
    // Keep the complete printed expression and both sides as evidence, but
    // resolve only the consulted authors/date. Do this before generic work
    // splitting, which can otherwise split its coauthors at an ampersand or
    // assign the original year to the consulted author team.
    const secondaryCitation=(text,offset)=>{
      const markers=[...text.matchAll(/\bas\s+cited\s+in/giu)].filter(m=>{
        const next=text[m.index+m[0].length];
        return !next||/\s|\p{Lu}|\p{Script=Han}/u.test(next);
      });
      if(markers.length!==1)return null;
      const marker=markers[0],tailStart=marker.index+marker[0].length,tail=text.slice(tailStart);
      const dates=[...tail.matchAll(new RegExp('(?<![\\p{L}\\p{N}])('+DATE+')(?![\\p{L}\\p{N}])','giu'))]
        .filter(date=>!dateInLocator(tail,date)&&!identifierYear(tail,date.index,date[0].length));
      const authorText=tail.slice(0,dates[0]?.index??tail.length),author=parseAuthorToken(authorText,refs);
      const primary=text.slice(0,marker.index).replace(/[,，\s]+$/u,'');
      const primaryDates=[...primary.matchAll(new RegExp('('+DATE+')','giu'))].filter(date=>!dateInLocator(primary,date));
      const primaryAuthor=primary.slice(0,primaryDates[0]?.index??primary.length).replace(/[,，\s]+$/u,'');
      const dateFields=citationDateFields(dates,tail);
      const complete=likelyAuthor(authorText)&&author.authors.length&&dateFields.length===1;
      return {...author,...(complete?dateFields[0]:{year:''}),citationType:'parenthetical',
        authorInput:{text:authorText,start:offset+tailStart},
        secondarySource:{
          marker:{text:marker[0],range:[offset+marker.index,offset+tailStart]},
          original:{text:primary,range:[offset,offset+primary.length],authors:parseAuthorToken(primaryAuthor,refs).authors,year:primaryDates[0]?dateNorm(primaryDates[0][1]):''},
          consulted:{text:tail,range:[offset+tailStart,offset+text.length]},
          complete:Boolean(complete)
        }};
    };
    for(const cell of cellRanges){
      // Do not join across interleaved cells from older importers.
      if(bodyLocations.some(b=>b.start>=cell.start&&b.end<=cell.end&&!cell.locations.includes(b)))continue;
      const text=body.slice(cell.start,cell.end),chunks=text.split(/[;；]/).filter(s=>s.trim());
      const list=chunks.length>0&&chunks.every(chunk=>{
        const date=new RegExp('(?<![\\p{L}\\p{N}])('+DATE_WITH_PAIR+')(?![\\p{L}\\p{N}])','iu').exec(chunk);
        if(!date)return false;
        const before=chunk.slice(0,date.index).replace(/[,，\s]+$/u,'').trim();
        const boundary=inspectAuthorBoundary({text:before,start:0},refs);
        return boundary.structured&&boundary.start===0;
      });
      const virtual=list?'('+text+')':text,offset=list?1:0;
      for(const proposal of extract(virtual,refs,{tableCellParsing:true})){
        const from=Math.max(offset,proposal.start),to=Math.min(offset+text.length,proposal.end);
        if(to<=from)continue;
        const author=proposal.structure?.author;
        const authorStart=author?Math.max(offset,author.range[0]):from,authorEnd=author?Math.min(offset+text.length,author.range[1]):from;
        const {start,end,system,structure,groupID,groupRange,groupSourceRanges,groupRaw,sourceRanges,raw,quote,...fields}=proposal;
        add(cell.start+from-offset,cell.start+to-offset,proposal.system,{...fields,matchMethod:'table-cell',
          raw:body.slice(cell.start+from-offset,cell.start+to-offset),quote:body.slice(cell.start+from-offset,cell.start+to-offset),
          authorInput:{text:virtual.slice(authorStart,authorEnd),start:cell.start+authorStart-offset}});
      }
    }
    for(const group of parentheticalGroups(body,interruptions)) {
      match=group;
      if(inNote(match.index))continue;
      const recovered=interruptedAuthorList(match[1],match.index+1);
      if(recovered){add(recovered.start,recovered.end,'author-date',recovered.fields);continue;}
      const chunks=[];let offset=match.index+1;
      for(const text of match[1].replace(new RegExp('[;；](?=\\s*(?:'+DATE+')\\s*$)','i'),',').split(/[;；]/)){
        const secondary=secondaryCitation(text,offset);
        if(secondary){
          const single=!/[;；]/u.test(match[1]);
          const left=text.search(/\S|$/u),right=text.trimEnd().length;
          add(single?match.index:offset+left,single?match.end:offset+right,'author-date',secondary);
          offset+=text.length+1;continue;
        }
        // "Smith, 2020 and Brown, 2021" contains two complete works.
        // Split only after a printed date and before a complete author/date
        // field; ordinary coauthor conjunctions and multiple years stay intact.
        let start=0;
        for(const separator of text.matchAll(coordinatedWork)){
          if(!new RegExp('(?:'+DATE_WITH_PAIR+')\\s*[,，]?\\s*$','iu').test(text.slice(start,separator.index)))continue;
          chunks.push(...splitCommaWorks(text.slice(start,separator.index),offset+start));
          start=separator.index+separator[0].length;
        }
        chunks.push(...splitCommaWorks(text.slice(start),offset+start));offset+=text.length+1;
      }
      for(const {text:chunk,start:chunkStart} of chunks) {
        if(administrativeMetadata(chunk))continue;
        // In a mixed citation group, recover only the interrupted entry; the
        // preceding entries keep their own author/year identities and offsets.
        const recovered=interruptedAuthorList(chunk,chunkStart);
        if(recovered){add(recovered.start,recovered.end,'author-date',recovered.fields);continue;}
        const dates=[...chunk.matchAll(new RegExp('(?<![\\p{N}])('+DATE+')(?![\\p{Script=Latin}\\p{N}])','giu'))].filter(date=>{
          // In a bounded parenthetical author/date field, a missing space can
          // give "Wang2022". Require a complete author team before accepting a
          // date attached to Latin text; identifiers and locators stay excluded.
          if(identifierYear(chunk,date.index,date[0].length)||dateInLocator(chunk,date))return false;
          if(!/\p{Script=Latin}/u.test(chunk[date.index-1]||''))return true;
          const before=chunk.slice(0,date.index),boundary=inspectAuthorBoundary({text:before,start:0},refs);
          const lead=norm(boundary.authors[0]?.surname);
          const knownLead=refs.some(ref=>ref.authorReliable&&ref.authors.some(author=>{
            const name=norm(author.surname);
            return name===lead||name.length>=4&&lead.length>=4&&editDistance(name,lead)<=1;
          }));
          return boundary.structured&&boundary.start===0&&(boundary.matching.length>0||knownLead);
        });
        let encodedRange;
        if(!dates.length&&bodyLocations.some(location=>location.block.sourceSpans?.length)){
          // Some PDF fonts extract a range dash as an unspaced "e". Only
          // recover it when the complete author team and both printed years
          // independently agree with a bibliography range; plain text and
          // unmatched/incorrect identities never gain a match this way.
          const encoded=chunk.match(new RegExp('(?<![\\p{L}\\p{N}])('+YEAR+')e('+YEAR+')(?![\\p{L}\\p{N}])','u'));
          if(encoded){
            const author=parseAuthorToken(chunk.slice(0,encoded.index),refs);
            if(refs.some(ref=>ref.yearRange?.[0]===encoded[1]&&ref.yearRange?.[1]===encoded[2]&&authorMatch({...author,system:'author-date'},ref))){
              dates.push(encoded);encodedRange={year:encoded[2],yearRange:[encoded[1],encoded[2]]};
            }
          }
        }
        let before=dates.length?chunk.slice(0,dates[0].index):'';
        // "Bayesian information criterion (BIC, Schwarz, 1978)" defines a
        // term and cites its source. The adjacent long form supplies evidence
        // that BIC is a qualifier, not another author. Never strip a declared
        // institutional/bibliographic author or an unexplained acronym.
        const acronym=chunkStart===match.index+1&&before.match(/^\s*([A-Z][A-Z0-9-]{1,11})\s*[,，]\s*/);
        let boundaryEvidence;
        if(acronym&&!refs.some(r=>r.authors.some(a=>[a.surname,...(a.aliases||[])].some(name=>norm(name)===norm(acronym[1]))))){
          const preceding=body.slice(Math.max(0,match.index-200),match.index).match(/(?:[\p{L}][\p{L}\p{M}-]*\s+){2,16}$/u)?.[0]||'';
          const words=preceding.trim().split(/\s+/);
          const expansion=words.some((word,index)=>{
            const phrase=words.slice(index),initials=phrase.filter(w=>!/^(?:a|an|the|of|for|in|on|and|to)$/i.test(w)).map(w=>w[0]).join('').toUpperCase();
            return phrase.length>=2&&initials===acronym[1]&&!institutionName(phrase.join(' '));
          });
          if(expansion){before=before.slice(acronym[0].length);boundaryEvidence={kind:'term-definition',range:[chunkStart,chunkStart+acronym[0].length]};}
        }
        const authorLead=authorLeadLength(before,refs),instrumentPrefix=/[,，]\s*adapted\s+from\b/i.test(before.slice(0,authorLead));
        before=before.slice(authorLead);
        let citationStart=match.index,citationEnd=match.end;
        // A mixed parenthetical is checked one entry at a time. Quote only the
        // failing entry, rather than implicating already matched neighbours.
        if(chunks.length>1) {
          const trimmed=chunk.trim();
          citationStart=chunkStart+chunk.indexOf(trimmed);
          citationEnd=citationStart+trimmed.length;
        }
        if(instrumentPrefix&&dates.length){
          // Keep an instrument's own numeric code outside the citation span,
          // so APA locator checks cannot mistake it for an unlabelled page range.
          citationStart=chunkStart+authorLead;citationEnd=chunkStart+dates.at(-1).index+dates.at(-1)[0].length;
        }
        if(space(match[1]).length>350 && dates.length) {
          // A continuation resumes on a new line after the intervening table.
          // A surname may itself wrap here. Walk back over explicit hyphenated
          // continuations before trimming, never over an ordinary paragraph gap.
          let lineStart=before.lastIndexOf('\n')+1;
          while(lineStart>0&&/[\p{L}\p{M}]\p{Pd}{1,2}[ \t]*\r?$/u.test(before.slice(0,lineStart-1))&&/^[ \t]*\p{L}/u.test(before.slice(lineStart)))lineStart=before.lastIndexOf('\n',lineStart-2)+1;
          before=before.slice(lineStart);
          citationStart=chunkStart+lineStart+before.search(/\S|$/);
          citationEnd=chunkStart+dates.at(-1).index+dates.at(-1)[0].length;
        }
        if(dates.length && likelyAuthor(before) && !/\b(?:retrieved|accessed)\b/i.test(chunk)) {
          const author=parseAuthorToken(before,refs);
          // Recover interrupted groups only when the author identity is known;
          // a table's prose or collection year is not a bibliographic citation.
          if(space(match[1]).length>350 && !refs.some(r=>r.authors.some(a=>norm(a.surname)===norm(author.authors[0]?.surname))))continue;
          if(author.authors.length)for(const dateFields of encodedRange?[encodedRange]:citationDateFields(dates,chunk))add(citationStart,citationEnd,'author-date',{...author,...dateFields,citationType:'parenthetical',boundaryEvidence,authorInput:{text:chunk.slice(0,dates[0].index),start:chunkStart}});

        }
      }
    }
    // Locators belong to the citation span, but stay outside the date capture:
    // a page such as p. 2015 must never become another publication year.
    const narrativePage=tokens?.PAGE||'\\d+(?:\\s*[-–—]\\s*\\d+)?';
    const narrativeLocator=tokens?.LOCATOR?'(?:\\s*(?:'+tokens.LOCATOR+'|[,，]\\s*'+narrativePage+'))?':'(?:\\s*[,，:：]\\s*(?:p{1,2}\\.?\\s*)?'+narrativePage+')?';
    const narrativeDate='[（(［\\[]\\s*('+DATE_WITH_PAIR+'(?:\\s*[,，;；]\\s*(?:'+DATE_WITH_PAIR+'|[a-z](?=\\s*[,，;；)）\\]］])))*)'+narrativeLocator+'\\s*[)）\\]］]';
    // A real compound-surname dash can end a PDF line too. Keep the dash in
    // the identity and allow one ordinary wrap, never a blank paragraph.
    const sourceName=name=>[...name].map(char=>/\p{Script=Han}/u.test(char)?escape(char)+'\\s*':/\p{L}/u.test(char)?escape(char)+'(?:[-‐‑]\\s+)?':/\p{Pd}/u.test(char)?'\\p{Pd}[ \\t]*(?:\\r?\\n[ \\t]*)?':/\s/.test(char)?'\\s+':escape(char)).join('');
    // Bibliography names and adjacent dates propose spans for every author type.
    // Context and complete author combinations confirm the original offsets.
    // Ordinary PDF line wraps are allowed; blank paragraphs are boundaries.
    const institutionSpace='(?:[ \\t]+|[ \\t]*\\n[ \\t]*)';
    const institutionSpan=token=>{
      const word="[\\p{Lu}][\\p{L}\\p{M}'’\\p{Pd}]*";
      const span=token.match(new RegExp('(?<![\\p{L}\\p{M}])('+word+'(?:'+institutionSpace+'(?:'+word+'|of|the|for|on|in|to|by|with))*)$','u'));
      return span&&institutionName(span[0])&&!/[,，;&]|\band\b/.test(token.slice(0,span.index))?span:null;
    };
    // All reference author types propose complete narrative spans. Do not add
    // them yet: the prose context may contain a misspelled/extra first author.
    // This index is independent of publication year and explicit initials.
    const referenceCandidates=new Map(),knownNames=new Set();
    const namePattern=name=>{
      const words=space(name).split(' ');
      return words.map((word,i)=>institutionName(name)&&word.toLowerCase()==='the'&&i<words.length-1?'(?:the'+institutionSpace+')?':sourceName(word)+(i<words.length-1?institutionSpace:'')).join('');
    };
    const authorPattern=author=>'(?:'+INITIALS+')?(?:'+[author.surname,...(author.aliases||[])].map(namePattern).join('|')+')(?:[\u2019\u0027]s)?';
    const separator='(?:[ \\t]*[,，、][ \\t]*(?:\\n[ \\t]*)?(?:'+JOIN+institutionSpace+')?|'+institutionSpace+JOIN+institutionSpace+'|[ \\t]*(?:&|和|与)[ \\t]*)';
    const etalPattern='(?:'+institutionSpace+ETAL+'|[ \\t]*等(?:人)?)';
    const patterns=new Set();
    for(const ref of refs.filter(r=>r.authorReliable)){
      for(const author of ref.authors)for(const name of [author.surname,...(author.aliases||[])])knownNames.add(norm(name));
      patterns.add(ref.authors.map(authorPattern).join(separator)+(ref.etal?'(?:[,，]?'+etalPattern+')?':''));
      if(ref.etal||ref.authors.length>=3)patterns.add(authorPattern(ref.authors[0])+'[,，]?'+etalPattern);
    }
    for(const pattern of patterns){
      const reverse=new RegExp('(?<![\\p{L}\\p{M}\\p{N}@])('+pattern+')[ \\t]*(?:\\n[ \\t]*)?'+narrativeDate,'giu');
      while((match=reverse.exec(body))){
        if(inNote(match.index)||occupied.some(([s,e])=>match.index<e&&reverse.lastIndex>s))continue;
        const start=paragraphStart(match.index,reverse.lastIndex),token=body.slice(start,match.index+match[1].length);
        if(!token.trim())continue;
        const author=parseAuthorToken(token,refs),identity={...author,system:'author-date',authors:author.authors.map(a=>({...a,initial:''}))};
        const matching=refs.filter(r=>authorMatch(identity,r,true,true)||institutionCandidate(identity,r));
        if(!matching.length)continue;
        const candidates=referenceCandidates.get(reverse.lastIndex)||[];
        if(!candidates.some(c=>c.start===start))candidates.push({start,end:reverse.lastIndex,token,author,matching,date:match[2]});
        referenceCandidates.set(reverse.lastIndex,candidates);
      }
    }
    // A publisher link can delimit a complete author/date expression across
    // line wraps. Year-only links (common in Taylor & Francis PDFs), URLs,
    // affiliation links and ordinary navigation never propose author spans.
    for(const link of pdfLinks){
      const method=link.source==='word'?'word-link':'pdf-link';
      let end=link.end;
      if(!/[)）]$/.test(body.slice(link.start,end))&&/[)）]/.test(body[end]||''))end++;
      const raw=body.slice(link.start,end);
      const linked=new RegExp('^(.+?)\\s*'+narrativeDate+'$','su').exec(raw);
      if(!linked||!likelyAuthor(linked[1])||paragraphStart(link.start,end)!==link.start)continue;
      const author=parseAuthorToken(linked[1],refs);
      if(!author.authors.length)continue;
      const identity={...author,system:'author-date',authors:author.authors.map(a=>({...a,initial:''}))};
      const matching=refs.filter(r=>authorMatch(identity,r,true,true)||institutionCandidate(identity,r));
      const candidates=referenceCandidates.get(end)||[];
      const existing=candidates.find(c=>c.start===link.start);
      if(existing)existing.matchMethod=method;
      else candidates.push({start:link.start,end,token:linked[1],author,matching,date:linked[2],matchMethod:method});
      referenceCandidates.set(end,candidates);
    }
    const referenceBoundary=(token,start,end)=>{
      const candidates=(referenceCandidates.get(end)||[]).sort((a,b)=>a.start-b.start);
      for(const candidate of candidates){
        let prefix=candidate.start>start?body.slice(start,candidate.start):'';
        if(paragraphStart(candidate.start,end)!==candidate.start)continue;
        const prefixStart=paragraphStart(start,candidate.start+1);
        if(prefixStart>start)prefix=body.slice(prefixStart,candidate.start);
        // The broad PDF word scan may include the preceding sentence. Its
        // connectors are prose, not extra authors outside this citation link.
        // Consume explicit sentence introductions after that boundary too;
        // otherwise "Similarly," can be reclassified as an unknown coauthor
        // even though the complete author/year expression has its own link.
        if(['pdf-link','word-link'].includes(candidate.matchMethod)){
          prefix=prefix.replace(/^.*\p{Ll}{2}[.!?]\s+/su,'');
          prefix=prefix.slice(authorLeadLength(prefix,refs));
        }
        if(!prefix)return {...candidate,matchMethod:candidate.matchMethod||'reference-name-search'};
        // A sentence-opening locative phrase ends at its comma, even when
        // its last word resembles a known surname (Hong Kong / Long). Check
        // original context because the bounded prose scan may start mid-phrase.
        // Require a complete bibliography-backed team after the phrase;
        // a bare "Kong, Chan and Tsi" still retains every printed author.
        const context=body.slice(Math.max(0,candidate.start-240),candidate.start);
        const placeWord="\\p{Lu}[\\p{L}\\p{M}'’\\p{Pd}]*";
        const locative=new RegExp('(?:^|[.!?]\\s+)(?:In|From|Across|Within|Throughout|Outside)\\s+'+placeWord+'(?:\\s+(?:'+placeWord+'|of|the)){0,6}\\s*[,，]\\s*$','u').exec(context);
        if(locative)return {...candidate,matchMethod:'reference-name-search'};
        // An explicit connector or initials attach the preceding author. Known
        // names and close spellings are evidence even when the year is wrong.
        if(/(?:&|\band)\s*$/iu.test(prefix)||/\p{Lu}\p{M}*\./u.test(prefix))continue;
        if(/[,，、]/.test(prefix)){
          const names=authorsFrom(prefix);
          if(names.some(a=>knownNames.has(norm(a.surname))||[...knownNames].some(name=>name.length>=4&&norm(a.surname).length>=4&&editDistance(norm(a.surname),name)<=1)))continue;
          if(/&|\band\b/iu.test(prefix)||names.length>1)continue;
          const single=candidate.author.authors.length===1&&candidate.author.authors[0];
          const personalPrefix=new RegExp('^(?:'+PDF_CAP_NAME+'|de|van|von|der|del)(?:\\s+(?:'+PDF_CAP_NAME+'|de|van|von|der|del)){0,5}\\s*[,，]\\s*$','u').test(prefix.trimStart());
          // A bare unknown personal name before a comma is structurally
          // ambiguous. Keep both spans instead of silently dropping an author.
          const acronym=single&&/^\p{Lu}[\p{Lu}\p{N}.-]+$/u.test(single.surname)&&candidate.matching.every(r=>!r.authors[0].initial);
          const linkedPersonalPrefix=['pdf-link','word-link'].includes(candidate.matchMethod)&&personalPrefix&&!authorLeadLength(prefix,refs);
          if(linkedPersonalPrefix||single&&!candidate.author.etal&&personalPrefix&&!institutionName(single.surname)&&!acronym)return {...candidate,boundaryAmbiguous:true,
            boundaryCandidates:[{start,end,authorsRaw:token},{start:candidate.start,end,authorsRaw:candidate.token}]};
        }else if(candidate.author.authors.some(a=>institutionName(a.surname))&&/\p{Lu}[\p{L}\p{M}'’\p{Pd}]*\s*$/u.test(prefix)&&!/^The\s+$/u.test(prefix))continue;
        return {...candidate,matchMethod:candidate.matchMethod||'reference-name-search'};
      }
      return null;
    };
    // Scan dates first, then inspect a bounded preceding author span. Running
    // the nested Unicode name grammar over a whole thesis can exhaust WebKit's
    // regexp backtracking budget and silently stop before later citations.
    const narrative=new RegExp("("+PDF_WORD+"(?:(?:\\s+|[,，、]\\s*)(?:"+PDF_WORD+"|&)){0,8})\\s*"+narrativeDate+'$','iu');
    for(const date of body.matchAll(new RegExp(narrativeDate,'giu'))) {
      const narrativeEnd=date.index+date[0].length,contextStart=Math.max(0,date.index-1800);
      match=narrative.exec(body.slice(contextStart,narrativeEnd));
      if(!match)continue;
      match.index+=contextStart;
      if(inNote(match.index) || occupied.some(([s,e])=>match.index<e&&narrativeEnd>s))continue;
      let start=paragraphStart(match.index,narrativeEnd),token=body.slice(start,match.index+match[1].length);
      if(!token.trim())continue;
      const authorInput={text:token,start};
      const lead=authorLeadLength(token,refs);start+=lead;token=token.slice(lead);
      const possessiveWork=possessiveWorkAuthor(token,refs);
      if(possessiveWork){start+=possessiveWork.start;token=token.slice(possessiveWork.start);}
      const boundary=referenceBoundary(token,start,narrativeEnd);
      if(boundary&&!boundary.boundaryAmbiguous){start=boundary.start;token=boundary.token;}
      if(!boundary&&!possessiveWork){
        // Anchor names when possible, then remove prose before an unknown surname independently.
        // Match identities with the same normalization used by correspondence,
        // then map back to original characters. PDF spacing accents (Jandri´c)
        // and composed/decomposed glyphs must not move the anchor to a coauthor.
        const tokenSource=identitySource(token);
        const known=refs.flatMap(r=>r.authors).flatMap(a=>[a.surname,...(a.aliases||[])]).flatMap(name=>{
          const needle=identitySource(name).value;if(!needle)return [];
          let cursor=0,index;
          while((index=tokenSource.value.indexOf(needle,cursor))>=0){
            cursor=index+1;
            const start=tokenSource.positions[index][0];let end=tokenSource.positions[index+needle.length-1][1];
            while(/\p{M}/u.test(token[end]||''))end++;
            if(!/\p{Script=Han}/u.test(name)&&start>0&&!/[\s,，]/.test(token[start-1]))continue;
            if(!/^(?:$|[\s,，、&]|['’]s(?:$|[\s,，、&])|等|和|与)/.test(token.slice(end)))continue;
            // Removing accent glyphs is valid; concatenating separate words is not.
            if(norm(token.slice(start,end))!==norm(name))continue;
            return [{index:start,name}];
          }
          return [];
        }).sort((a,b)=>a.index-b.index||b.name.length-a.name.length)[0];
        const name="(?:(?:[A-Z]\\.\\s*)+)?(?:(?:de|van|von|del|der)\\s+)*"+PDF_CAP_NAME+"(?:[-‐‑]\\s+[\\p{L}][\\p{L}\\p{M}'’\\-]*)*(?:['’]s)?";
        const list=new RegExp('(?<![\\p{L}\\p{M}])('+name+'(?:\\s*,?\\s+(?:and|&)\\s+'+name+'|\\s*[,，]\\s*'+name+')*)$','u');
        const authorList=token.match(list);
        const institution=institutionSpan(token);
        if(institution){start+=institution.index;token=institution[0];}
        else if(known&&authorList&&authorList.index<known.index&&/[,，&]|\band\b/.test(authorList[0])){
          // A known trailing author cannot discard an explicit preceding author.
          // Keep unknown/misspelled first authors for the actual mismatch check.
          start+=authorList.index;token=authorList[0];
        }
        else if(known) {
          // A comma before et al. continues the printed author list. Keep the
          // leading surname instead of anchoring only at a later known author.
          const listed=token.slice(0,known.index).match(/(?<![^\s,，(（])((?:(?:de|van|von|der|del)\s+)*\p{Lu}[\p{L}\p{M}'’\p{Pd}]*(?:\s+\p{Lu}[\p{L}\p{M}'’\p{Pd}]*){0,2})\s*[,，]\s*$/u);
          if(listed&&/[,，]\s*(?:et\s+al\.?|等(?:人)?)[,，]?\s*$/iu.test(token)){start+=listed.index;token=token.slice(listed.index);}
          else {let i=known.index;const initials=token.slice(0,i).match(/(?:^|[^\p{L}\p{M}])((?:[A-Z]\.\s*)+)$/u);if(initials)i-=initials[1].length;start+=i;token=token.slice(i);}
        }
        else if (/\bet\s+al\.?\s*$/i.test(token)) {
          // Anchor unknown et-al narratives at the surname, excluding preceding prose.
          const last=token.match(new RegExp("(?:\\b(?:de|van|von|del)\\s+)?"+PDF_CAP_NAME+"(?:[-‐‑]\\s+[\\p{L}][\\p{L}\\p{M}'’\\-]*)*\\s+et\\s+al\\.?$",'u'));
          if(last){start+=match[1].lastIndexOf(last[0]);token=last[0];}
        }
        else {
          // Recover a complete author list at the end, including unknown authors.
          // Capitals and explicit author connectors exclude ordinary lead-in prose.
          const last=authorList||token.match(/[\p{Script=Han}]{2,8}$/u);
          if(last){start+=last.index;token=last[0];}
        }
      }
      const prefix=token.match(/^(?:根据|参见|正如|按照|例如|以及|由|据|如)/);
      if(prefix){start+=prefix[0].length;token=token.slice(prefix[0].length);}
      // A short surname (e.g. To) may have anchored a prose phrase before the
      // actual author. Reapply the explicit boundary after that anchor.
      const anchoredLead=authorLeadLength(token,refs);start+=anchoredLead;token=token.slice(anchoredLead);
      if(likelyAuthor(token)) {
        const author=parseAuthorToken(token,refs);
        for(const dateFields of citationDateFields([...match[2].matchAll(new RegExp('('+DATE+')','gi'))],match[2]))
          add(start,narrativeEnd,'author-date',{...author,...dateFields,citationType:'narrative',authorInput,...(boundary?{matchMethod:boundary.matchMethod||'reference-name-search',
            ...(boundary.boundaryAmbiguous?{boundaryCandidates:boundary.boundaryCandidates,boundaryReferenceIDs:boundary.matching.map(r=>r.id)}:{})}:{})});
      }
    }
    // Long known names may exceed the bounded prose parser. They still go
    // through the same context check and cannot preempt a fuller author list.
    for(const [end,candidates] of referenceCandidates){
      if(occupied.some(([s,e])=>candidates.some(c=>c.start<e&&end>s)))continue;
      const candidate=candidates.sort((a,b)=>a.start-b.start)[0];
      const before=body.slice(Math.max(0,candidate.start-200),candidate.start);
      const context=before.match(/([^.!?\n]*)$/u)?.[1]||'';
      const boundary=referenceBoundary(context+candidate.token,candidate.start-context.length,end);
      if(!boundary||boundary.boundaryAmbiguous)continue;
      for(const dateFields of citationDateFields([...candidate.date.matchAll(new RegExp('('+DATE+')','gi'))],candidate.date))
        add(boundary.start,end,'author-date',{...boundary.author,...dateFields,citationType:'narrative',authorInput:{text:context+candidate.token,start:candidate.start-context.length},matchMethod:boundary.matchMethod||'reference-name-search'});
    }
    const numericRefs=refs.some(r=>r.number),referenceLabels=new Set(refs.filter(r=>r.label&&!r.number).map(r=>norm(r.label))),labelRefs=referenceLabels.size>0;
    // Consume a range spanning separate brackets before individual markers.
    // Every expanded member retains the complete printed source range.
    const separatedRange=/([\[【(（])(\d{1,6})[\]】)）]\s*[-–—~～−‐‑‒]\s*([\[【(（])(\d{1,6})[\]】)）]/g;
    while((match=separatedRange.exec(body))){
      if(inNote(match.index)||occupied.some(([s,e])=>match.index<e&&separatedRange.lastIndex>s))continue;
      if((/[（(]/.test(match[1])&&!numericRefs)||bracketMetadata(match[2],body,match.index,refs))continue;
      for(const number of expandNumbers(match[2]+'-'+match[4]))add(match.index,separatedRange.lastIndex,'numeric',{number,confidence:numericRefs?'high':'review'});
    }
    const brackets=/[\[【]([^\]】\n]{1,100})[\]】]/g;
    while((match=brackets.exec(body))) {
      if(inNote(match.index) || occupied.some(([s,e])=>match.index>=s&&match.index<e))continue;
      if(cites.some(c=>c.system==='author-date'&&c.start>=match.index&&c.end<=brackets.lastIndex))continue;
      if(bracketMetadata(match[1],body,match.index,refs))continue;
      const numbers=expandNumbers(match[1]);
      if(numbers.length) {for(const number of numbers)add(match.index,brackets.lastIndex,'numeric',{number,confidence:numericRefs?'high':'review'});}
      // Digit-leading alphanumeric IDs need bibliography label evidence;
      // their shape alone is common in grants, protocols and project codes.
      else if(/^[\p{L}\p{N}_:.\-]+(?:\s*[,;]\s*[\p{L}\p{N}_:.\-]+)*$/u.test(match[1]) && (labelRefs || /^\p{L}.*\d/u.test(match[1]))) {
        // Shape alone proposes a marker. Only a matching bibliography label
        // confirms its bibliographic role, independently for each grouped tag.
        for(const label of match[1].split(/[,;]/))add(match.index,brackets.lastIndex,'label',{label:label.trim(),confidence:referenceLabels.has(norm(label))?'high':'review'});
      }
    }
    if(numericRefs) {
      const numbers=/[（(](\d+(?:\s*[,，、;；~～\-–—−‐‑‒]\s*\d+)*)[)）]/g;
      while((match=numbers.exec(body))) {
        if(inNote(match.index) || occupied.some(([s,e])=>match.index>=s&&match.index<e))continue;
        for(const number of expandNumbers(match[1]))if(Number(number)<1500)add(match.index,numbers.lastIndex,'numeric',{number});
      }
    }
    // PDF superscripts include mathematical powers (χ², η², R², x²), too.
    // Apply the same context guard to Unicode and importer-provided superscripts.
    const mathSuperscript=(start,end)=>{
      if(/[\d=+−×*/^]/.test(body[start-1]||'') ||
        /(?:^|[^\p{L}])[\p{L}]\s*$/u.test(body.slice(Math.max(0,start-40),start)) ||
        /^\s*[=+−×*/^]/.test(body.slice(end,end+8)))return true;
      if(!/^(?:2|²)$/.test(body.slice(start,end)))return false;
      // A PDF can lose the chi glyph or emit '=' as a control character.
      // Require the statistic/value/df structure, or a fit-index table header;
      // a bare raised 2 still remains eligible as a bibliographic marker.
      if(/^\s*\u0003\s*[-−]?\d*\.?\d+\s*,\s*df\s*(?:=|\u0003)\s*\d+/i.test(body.slice(end,end+80)))return true;
      const row=bodyLocations.find(location=>start>=location.start&&end<=location.end);
      return /^\s*df\b/i.test(body.slice(end,end+10))&&[...String(row?.block.text||'').matchAll(/\b(?:CFI|RMSEA|SRMR|TLI)\b/g)].length>=2;
    };
    const supers=/[⁰¹²³⁴⁵⁶⁷⁸⁹]+(?:[,，、;；⁻–—−‐‑‒-][⁰¹²³⁴⁵⁶⁷⁸⁹]+)*/g,digits='⁰¹²³⁴⁵⁶⁷⁸⁹';
    while((match=supers.exec(body))) {
      if(inNote(match.index) || mathSuperscript(match.index,supers.lastIndex))continue;
      for(const number of expandNumbers([...match[0]].map(x=>digits.includes(x)?String(digits.indexOf(x)):x==='⁻'?'-':x).join('')))add(match.index,supers.lastIndex,'numeric',{number,confidence:numericRefs?'high':'review'});
    }
    // Importers preserve typographic superscripts separately; offsets refer to the unchanged body.
    for(const [start,end] of typographicSuperscripts) {
      if(inNote(start) || occupied.some(([a,z])=>start>=a&&start<z))continue;
      const numbers=expandNumbers(body.slice(start,end));
      if(!mathSuperscript(start,end))for(const number of numbers)add(start,end,'numeric',{number,confidence:numericRefs?'high':'review'});
    }
    const sorted=cites.sort((a,b)=>a.start-b.start);
    const printedGroups=parentheticalGroups(body,interruptions).sort((a,b)=>(a.end-a.index)-(b.end-b.index));
    const groups=new Map();
    for(const c of sorted){
      const cell=cellRanges.find(cell=>c.start>=cell.start&&c.end<=cell.end);
      const enclosing=printedGroups.find(g=>g.index<=c.start&&g.end>=c.end&&(!cell||g.index>=cell.start&&g.end<=cell.end));
      const range=enclosing?[enclosing.index,enclosing.end]:[c.start,c.end];
      const key=range.join(':');
      if(!groups.has(key))groups.set(key,[]);
      groups.get(key).push(c);
    }
    for(const [key,members] of groups){
      const range=key.split(':').map(Number);
      let sourceRanges=members.some(c=>c.sourceRanges?.length)?members.flatMap(c=>c.sourceRanges||[[c.start,c.end]]).sort((a,b)=>a[0]-b[0]):[range];
      for(const gap of interruptions)sourceRanges=sourceRanges.flatMap(([s,e])=>gap.start>=e||gap.end<=s?[[s,e]]:[[s,Math.max(s,gap.start)],[Math.min(e,gap.end),e]].filter(([a,b])=>b>a));
      const groupSourceRanges=[];
      for(const [start,end] of sourceRanges){const previous=groupSourceRanges.at(-1);if(previous&&start<=previous[1])previous[1]=Math.max(previous[1],end);else groupSourceRanges.push([start,end]);}
      members.forEach((c,index)=>{
        c.groupID='citation-group-'+key;c.groupRange=range.slice();c.memberIndex=index;
        const ranges=c.sourceRanges||[[c.start,c.end]];
        const shared=members.filter(other=>other.start===c.start&&other.end===c.end);
        let hitRanges=ranges;
        if(shared.length>1){
          const date=c.structure?.date;
          if(date){
            const dates=date.ranges||[date.range];
            const start=c===shared[0]?c.start:dates[0]?.[0],end=dates.at(-1)?.[1];
            hitRanges=ranges.map(([a,b])=>[Math.max(a,start),Math.min(b,end)]).filter(([a,b])=>b>a);
          }else if(c.system==='numeric'){
            const digits='⁰¹²³⁴⁵⁶⁷⁸⁹';
            hitRanges=[...body.slice(c.start,c.end).matchAll(/\d+|[⁰¹²³⁴⁵⁶⁷⁸⁹]+/g)]
              .filter(m=>String(Number([...m[0]].map(x=>digits.includes(x)?digits.indexOf(x):x).join('')))===c.number)
              .map(m=>[c.start+m.index,c.start+m.index+m[0].length]);
          }else if(c!==shared[0])hitRanges=[];
        }
        c.memberSourceRanges=hitRanges;
        c.groupSourceRanges=groupSourceRanges;
        c.groupRaw=body.slice(...range);
        const previous=members[index-1];
        c.separator=previous&&previous.end<=c.start?body.slice(previous.end,c.start):'';
        c.groupSeparators=[...c.groupRaw.matchAll(/[,，;；]|\s+(?:and|&)\s+|[-–—~～−‐‑‒]/g)].map(m=>({text:m[0],range:[range[0]+m.index,range[0]+m.index+m[0].length]}));
      });
    }
    for(const citation of sorted){
      // Publisher destinations are optional provenance for recognition/navigation.
      // Even a shared group link is not an assertion of this citation's identity.
      const internal=pdfLinks.filter(l=>l.destination&&l.referenceIndexes?.length&&l.start<citation.end&&l.end>citation.start);
      if(internal.length)citation.pdfLinkEvidence=internal.map(l=>({range:[l.start,l.end],destination:l.destination,referenceIndexes:l.referenceIndexes}));
      const links=pdfLinks.filter(l=>l.source==='word'&&l.start<=citation.start&&l.end>=citation.end);
      if(links.length)citation.wordLinkEvidence=links.map(l=>({anchor:l.anchor,range:[l.start,l.end],referenceIndexes:l.referenceIndexes}));
      if(body!==originalBody){
        const read=ranges=>ranges.map(([s,e])=>originalBody.slice(s,e)).join(' ');
        citation.raw=read(citation.sourceRanges||[[citation.start,citation.end]]);citation.quote=citation.raw;
        citation.groupRaw=originalBody.slice(...citation.groupRange);
        citation.separator=originalBody.slice(citation.start-citation.separator.length,citation.start);
        for(const separator of citation.groupSeparators||[])separator.text=originalBody.slice(...separator.range);
        const comparedAuthor=citation.structure?.author?.text;
        for(const field of Object.values(citation.structure||{}))if(field?.ranges||field?.range)field.text=read(field.ranges||[field.range]);
        if(citation.secondarySource)for(const field of [citation.secondarySource.marker,citation.secondarySource.original,citation.secondarySource.consulted])field.text=read([field.range]);
        if(comparedAuthor!==citation.structure?.author?.text) citation.authorsRaw=citation.structure.author.text.trim().replace(/[,，]$/u,'').trimEnd();
      }
    }
    return sorted;
  }
  function editDistance(a,b) {
    if(Math.abs(a.length-b.length)>2)return 99;
    let row=Array.from({length:b.length+1},(_,i)=>i);
    for(let i=1;i<=a.length;i++){const next=[i];for(let j=1;j<=b.length;j++)next[j]=Math.min(next[j-1]+1,row[j]+1,row[j-1]+(a[i-1]===b[j-1]?0:1));row=next;}
    return row[b.length];
  }
  const yearBase=value=>String(value).replace(/(?:\d{4})([a-z])$/i,all=>all.slice(0,-1)).replace(/((?:n\.d\.|in press))-[a-z]$/i,'$1');
  // Surname-only Roman citations can refer to Chinese personal-name entries.
  // Match every named coauthor and year; same-surname/year collisions stay ambiguous.
  const surnamePinyin=Object.fromEntries(('赵:zhao 钱:qian 孙:sun 李:li 周:zhou 吴:wu 武:wu 郑:zheng 王:wang 冯:feng 陈:chen 褚:chu 卫:wei 蒋:jiang 沈:shen 韩:han 杨:yang 朱:zhu 秦:qin 尤:you 许:xu 何:he 吕:lv 施:shi 张:zhang 孔:kong 曹:cao 严:yan 华:hua 金:jin 魏:wei 陶:tao 姜:jiang 戚:qi 谢:xie 邹:zou 柏:bai 窦:dou 章:zhang 云:yun 苏:su 潘:pan 葛:ge 奚:xi 范:fan 彭:peng 郎:lang 鲁:lu 韦:wei 昌:chang 马:ma 苗:miao 方:fang 俞:yu 任:ren 袁:yuan 柳:liu 鲍:bao 史:shi 唐:tang 费:fei 廉:lian 岑:cen 薛:xue 雷:lei 贺:he 倪:ni 汤:tang 滕:teng 殷:yin 罗:luo 毕:bi 郝:hao 安:an 常:chang 乐:yue 傅:fu 齐:qi 康:kang 伍:wu 余:yu 元:yuan 顾:gu 孟:meng 黄:huang 穆:mu 萧:xiao 尹:yin 姚:yao 邵:shao 汪:wang 毛:mao 戴:dai 宋:song 熊:xiong 舒:shu 董:dong 梁:liang 杜:du 阮:ruan 蓝:lan 闵:min 席:xi 季:ji 麻:ma 强:qiang 路:lu 娄:lou 江:jiang 童:tong 颜:yan 郭:guo 国:guo 梅:mei 盛:sheng 林:lin 徐:xu 邱:qiu 骆:luo 高:gao 夏:xia 蔡:cai 田:tian 胡:hu 凌:ling 霍:huo 虞:yu 万:wan 支:zhi 柯:ke 管:guan 卢:lu 莫:mo 房:fang 裘:qiu 缪:miao 解:xie 应:ying 丁:ding 邓:deng 洪:hong 包:bao 左:zuo 石:shi 崔:cui 龚:gong 程:cheng 曾:zeng 陆:lu 廖:liao 黎:li 叶:ye 龙:long 刘:liu 文:wen 欧阳:ouyang 司马:sima 上官:shangguan 诸葛:zhuge 司徒:situ 夏侯:xiahou 慕容:murong').split(' ').map(x=>x.split(':')));
  function romanSurname(name){
    if(!/^[\p{Script=Han}]{2,4}$/u.test(name))return '';
    return surnamePinyin[name.slice(0,2)]||surnamePinyin[name[0]]||'';
  }
  function sameSurname(a,b){
    return !!a && !!b && (a===b || !/\p{Script=Han}/u.test(a)&&a===romanSurname(b) || !/\p{Script=Han}/u.test(b)&&b===romanSurname(a));
  }
  function authorIdentityMatches(name,author){
    if(!author)return false;
    const aliases=(author.aliases||[]).map(norm);
    if(aliases.includes(name))return true;
    // Explicit original-script identities take precedence over surname pinyin.
    if(/\p{Script=Han}/u.test(name)&&aliases.some(a=>/\p{Script=Han}/u.test(a)))return false;
    return sameSurname(name,norm(author.surname));
  }
  // An attached Chinese 等/等人 can escape the whitespace-bounded token
  // normalizer. It still has the same author-count constraint as et al.
  const teamAbbreviation=c=>c.etal&&(c.gluedEtal===true||/等(?:人)?[,，\s]*$/.test(c.authorsRaw||'')||/\bet\s+al\b/i.test(authorView(c.authorsRaw||'')));
  function preferPrintedAuthors(c,candidates){
    // A printed surname or explicit bilingual alias is stronger evidence than
    // inferred surname pinyin. Keep pinyin fallback when no direct team fits.
    const direct=candidates.filter(r=>c.authors.every((a,i)=>{
      const author=r.authors[i],name=norm(a.surname);
      return author?[author.surname,...(author.aliases||[])].some(value=>norm(value)===name):r.etal;
    }));
    return direct.length?direct:candidates;
  }
  // Controlled translation candidates, never substring/fuzzy institution
  // matches. A translated name or parent/office relationship needs review;
  // it must not silently establish identity or hide a genuinely absent author.
  const institutionNames = new Map([
    ['cn-central', ['中共中央', '中国共产党中央委员会', 'The Communist Party of China Central Committee', 'Central Committee of the Communist Party of China', 'CPC Central Committee']],
    ['cn-state', ['国务院', '中华人民共和国国务院', 'The State Council', 'State Council of China']],
    ['cn-education', ['教育部', '中华人民共和国教育部', 'Chinese Ministry of Education', 'Ministry of Education of China', 'Ministry of Education of the People’s Republic of China']],
    ['cn-education-office', ['教育部办公厅', 'General Office of the Ministry of Education of China']],
    ['cn-foreign-advisory', ['教育部高等学校大学外语教学指导委员会', 'The National Foreign Languages Teaching Advisory Board under the Ministry of Education']]
  ].flatMap(([id, values]) => values.map(value => [norm(value).replace(/^the /,''), id])));
  function institutionCandidate(c,r) {
    if(c.etal || !r.authorReliable || !c.authors?.length || c.authors.length!==r.authors.length)return false;
    let translated=false;
    return c.authors.every((author,i)=>{
      if(author.initial)return false;
      const a=norm(author.surname),b=norm(r.authors[i].surname);
      if(authorIdentityMatches(a,r.authors[i]))return true;
      // Only the article may vary, with every content word still identical.
      // This is a review candidate, not an asserted institutional identity.
      if(institutionName(a)&&institutionName(b)&&a!==b&&a.replace(/\bthe\b\s*/g,'').trim()===b.replace(/\bthe\b\s*/g,'').trim()){
        translated=true;return true;
      }
      const x=institutionNames.get(a.replace(/^the /,'')),y=institutionNames.get(b.replace(/^the /,''));
      const related=x&&y&&(x===y || [x,y].sort().join('|')==='cn-education|cn-education-office');
      if(related)translated=true;
      return Boolean(related);
    }) && translated;
  }
  function authorMatch(c,r,allowUnverifiedInitial=false,allowUnverifiedAuthors=false) {
    if(!c.authors?.length || !r.authorReliable)return false;
    const a=c.authors.map(x=>norm(x.surname)),b=r.authors.map(x=>norm(x.surname));
    if(!authorIdentityMatches(a[0],r.authors[0]))return false;
    // An unabridged author-date citation names the complete author list,
    // not merely a prefix of a different team's authors.
    if(c.system==='author-date' && !c.etal && (r.etal ? !allowUnverifiedAuthors || a.length<b.length : a.length!==b.length))return false;
    // A shortened bibliography does not disclose the team's total author count.
    if(teamAbbreviation(c) && !r.etal && (b.length<3 || b.length<=a.length))return false;
    return a.every((name,index)=>{
      if(!r.authors[index])return Boolean(r.etal && allowUnverifiedAuthors);
      if(!authorIdentityMatches(name,r.authors[index]))return false;
      const initial=c.authors[index].initial;
      if(initial&&r.authors[index]?.initialUncertain&&!allowUnverifiedInitial)return false;
      if(name!==b[index]&&initial&&!allowUnverifiedInitial)return false;
      const printed=c.authorDetails?.[index],known=r.authorDetails?.[index];
      if(printed?.complete&&known?.complete&&printed.initials&&known.initials&&printed.initials!==known.initials)return false;
      return !initial||!r.authors[index]?.initial||initial===r.authors[index].initial;
    });
  }
  function publicationMatch(c,r){
    // A printed coverage range is one date field, not two separate works.
    // Do not confirm a different range merely because its endpoint agrees.
    if(c.yearRange?.length)return Boolean(r.yearRange?.length&&c.yearRange.every((year,i)=>r.yearRange[i]===year));
    // An explicit original/edition pair must agree when both sides print it.
    // A lone citation year can still match either verified publication year.
    if(c.yearPair?.length>1&&r.yearPair?.length>1)return c.year===r.year&&c.yearPair.every(year=>r.yearAliases.includes(year));
    return r.yearAliases.includes(c.year);
  }
  function resolve(c,refs,resolved) {
    if(c.system==='numeric')return {exact:refs.filter(r=>r.number===c.number)};
    if(c.system==='label')return {exact:refs.filter(r=>norm(r.label)===norm(c.label))};
    if(c.ibid) {const exact=resolved.get(c.previousNote)||[];return {exact,uncertain:exact.length!==1};}
    if(c.system==='note') {
      const p=c.noteReference;
      if(p?.doi){const exact=refs.filter(r=>r.doi&&r.doi.toLowerCase()===p.doi.toLowerCase());if(exact.length)return {exact};}
      if(p?.title) {const t=norm(p.title);const exact=refs.filter(r=>norm(r.title)===t && t.length>5);if(exact.length===1)return {exact};}
      const short=c.noteContent?.match(/^([^,，]+)[,，]\s*(.+?)(?:[,，]\s*(?:p(?:p)?\.?\s*)?\d|$)/i);
      const authors=short?authorsFrom(short[1]):p?.authors||[], title=short?norm(short[2]).replace(/^the /,''):'';
      const shortMatches=refs.filter(r=>authorMatch({authors},r)&&title.length>4&&norm(r.title).includes(title));
      if(shortMatches.length)return {exact:shortMatches};
      if(p?.year)return resolve({...c,system:'author-date',authors,year:p.year,yearPair:p.yearPair},refs,resolved);
      return {exact:[],uncertain:true};
    }
    const sameAuthor=refs.filter(r=>authorMatch(c,r));
    if(c.system==='author-title') {
      let exact=sameAuthor;
      if(c.shortTitle) exact=exact.filter(r=>norm(r.title).includes(norm(c.shortTitle)));
      return {exact,uncertain:exact.length!==1};
    }
    let exact=sameAuthor.filter(r=>publicationMatch(c,r));
    const unverifiedAuthors=refs.filter(r=>r.etal && publicationMatch(c,r) &&
      (!c.etal || c.authors.length>r.authors.length) && authorMatch(c,r,false,true));
    const eligible=preferPrintedAuthors(c,[...exact,...unverifiedAuthors]);
    if(eligible.some(r=>unverifiedAuthors.includes(r)))return {exact:eligible,unverifiedAuthors:true};
    exact=eligible;
    const institutions=refs.filter(r=>publicationMatch(c,r)&&institutionCandidate(c,r));
    if(institutions.length)return {exact:refs.filter(r=>exact.includes(r)||institutions.includes(r)),unverifiedInstitution:true};
    if(exact.length)return {exact};
    // Chinese full names do not provide verified Roman given-name initials.
    // Keep possible matches for review instead of marking both missing and unused.
    const crossInitial=refs.filter(r=>publicationMatch(c,r)&&authorMatch(c,r,true)&&
      c.authors.some((a,i)=>a.initial&&norm(a.surname)!==norm(r.authors[i]?.surname)));
    if(crossInitial.length)return {exact:crossInitial,unverifiedInitial:true};
    // A missing/unreadable publication field is not evidence of a different
    // year. Retain the author's candidate without confirming correspondence.
    const undated=sameAuthor.filter(r=>!r.year);
    if(undated.length)return {exact:[],candidates:undated,confidence:'low',reviewTag:'参考文献年份待核对',reason:'找到作者相符的参考文献，但未能可靠提取出版年份；请先核对参考文献的日期字段。'};
    const differentPair=sameAuthor.filter(r=>c.yearPair?.length>1&&r.yearPair?.length>1&&r.yearAliases.includes(c.year));
    if(differentPair.length)return {exact:[],candidates:differentPair,mismatchTag:'年份不匹配',reason:'正文与参考文献中的原版／再版年份信息不一致，请核对两个年份。'};
    const suffix=sameAuthor.filter(r=>yearBase(r.year)===yearBase(c.year));
    if(suffix.length)return {exact:[],candidates:suffix,mismatchTag:'年份不匹配',reason:'同作者同年份的文献标识不一致或不明确，请核对年份后的字母。'};
    const sameLead=refs.filter(r=>publicationMatch(c,r) && norm(r.authors[0]?.surname)===norm(c.authors?.[0]?.surname));
    const twoAuthorAbbreviation=teamAbbreviation(c)&&sameLead.length===1&&!sameLead[0].etal&&sameLead[0].authors.length===2;
    if(sameAuthor.length&&!twoAuthorAbbreviation)return {exact:[],candidates:sameAuthor,mismatchTag:'年份不匹配',reason:'找到同作者的参考文献，但年份不同；请核对是否为同一篇文献。'};
    if(sameLead.length){
      // A possessive narrative can refer to an author's work in prose. Retain
      // the original apostrophe as evidence when a multi-author list is shortened.
      const possessive=c.citationType==='narrative' && c.authors.length===1 && !c.etal &&
        /['’]s\s*[（(]/i.test(c.raw||'') && sameLead.some(r=>r.authors.length>1);
      return {exact:[],candidates:sameLead,mismatchTag:'作者不匹配',...(possessive?{confidence:'low',reviewTag:'作者所有格待核对'}:{}),
        reason:possessive?"正文作者后含有 's/’s，可能是正常的所有格，也可能是误加的字符。请核查原文的所有格写法，并确认引用中的作者名单是否完整。":twoAuthorAbbreviation?'正文使用等／et al. 省略作者，但同年同第一作者的参考文献只有两位作者，请核对作者写法。':'找到第一作者和年份相同的参考文献，但作者名单或首字母不同，请核对。'};
    }
    const first=norm(c.authors?.[0]?.surname), similar=refs.filter(r=>{
      const lead=r.authors[0],name=norm(lead?.surname);
      if(!publicationMatch(c,r)||first.length<5||name.length<5||editDistance(first,name)!==1)return false;
      // A spelling candidate must occupy the same leading-author position.
      // Require the rest of the printed team, initials, and author-count
      // constraints to agree; Zhang & Hyland cannot borrow Zheng from Yu's team.
      return authorMatch({...c,authors:c.authors.map((author,index)=>index===0?{...author,surname:lead.surname}:author)},r);
    });
    if(similar.length)return {exact:[],candidates:similar,mismatchTag:'作者不匹配',reason:'正文作者姓名与参考文献作者姓名不一致。找到年份相同、作者拼写相近的候选条目，请核对姓名及对应关系。'};
    return {exact:[],uncertain:!c.year || !c.authors?.length};
  }
  // Map parsed identities back to untouched source text, including wrapped PDF
  // names. Only author/date fields participate; titles and DOIs are never diffed.
  function identitySource(text) {
    let value='',offset=0;const positions=[];
    for(const char of text){
      const folded=norm(char).replace(/[^\p{L}\p{N}]/gu,'');
      for(const part of folded){value+=part;positions.push([offset,offset+char.length]);}
      offset+=char.length;
    }
    return {value,positions};
  }
  function authorSourceRanges(text,authors,head) {
    const source=identitySource(text),needle=identitySource(head).value;
    const headStart=source.value.indexOf(needle);
    if(!needle || headStart<0)return [];
    const field=source.value.slice(headStart,headStart+needle.length);
    let cursor=0;
    const spans=authors.map(author=>{
      const name=identitySource(author.surname).value,index=field.indexOf(name,cursor);
      if(!name || index<0)return null;
      cursor=index+name.length;
      return [source.positions[headStart+index][0],source.positions[headStart+cursor-1][1]];
    });
    const fieldStart=source.positions[headStart][0],fieldEnd=source.positions[headStart+needle.length]?.[0]??text.length;
    return spans.map((surname,i)=>{
      if(!surname)return {};
      const start=spans[i-1]?.[1]??fieldStart,end=spans[i+1]?.[0]??fieldEnd;
      const inverted=/^\s*[,，]\s*\p{L}\p{M}*\./u.test(text.slice(surname[1],end));
      const initials=[...text.slice(start,end).matchAll(/(\p{L}\p{M}*)\./gu)].filter(m=>norm(m[1])===authors[i].initial && (inverted?start+m.index>=surname[1]:start+m.index<surname[0]));
      const initial=inverted?initials[0]:initials.at(-1);
      return {surname,initial:initial?[start+initial.index,start+initial.index+initial[0].length]:null};
    });
  }
  function mismatchRanges(c,r) {
    const quote=[],candidate=[],a=c.authors||[],b=r.authors||[];
    const left=authorSourceRanges(c.raw,a,c.authorsRaw||''),right=authorSourceRanges(r.raw,b,r.head);
    const add=(target,range)=>{if(range)target.push(range);};
    // Align author lists so one omitted/extra coauthor does not color every
    // subsequent author. Initials absent from an in-text citation are expected.
    const same=(x,y)=>authorIdentityMatches(norm(x.surname),y)&&(!x.initial||!y.initial||x.initial===y.initial);
    const cost=Array.from({length:a.length+1},()=>Array(b.length+1).fill(0));
    for(let i=a.length;i>=0;i--)for(let j=b.length;j>=0;j--){
      if(i===a.length)cost[i][j]=b.length-j;
      else if(j===b.length)cost[i][j]=a.length-i;
      else cost[i][j]=Math.min(cost[i+1][j+1]+(same(a[i],b[j])?0:1),cost[i+1][j]+1,cost[i][j+1]+1);
    }
    let i=0,j=0;
    const compareAuthors=!authorMatch(c,r);
    while(compareAuthors && (i<a.length || j<b.length)){
      if(i<a.length && j<b.length && cost[i][j]===cost[i+1][j+1]+(same(a[i],b[j])?0:1)){
        if(!authorIdentityMatches(norm(a[i].surname),b[j])){add(quote,left[i]?.surname);add(candidate,right[j]?.surname);}
        else if(!same(a[i],b[j])){add(quote,left[i]?.initial||left[i]?.surname);add(candidate,right[j]?.initial||right[j]?.surname);}
        i++;j++;
      }else if(i<a.length && cost[i][j]===cost[i+1][j]+1){add(quote,left[i++]?.surname);}
      else {add(candidate,right[j++]?.surname);}
    }
    if(c.etal && !r.etal && !quote.length && candidate.length){
      const marker=c.raw.match(/\bet\s+al\.?|等(?:人)?/i);
      if(marker)add(quote,[marker.index,marker.index+marker[0].length]);
    }
    if(c.year && !publicationMatch(c,r)){
      const dateRange=(text,year)=>{
        const match=new RegExp('(?<![\\p{L}\\p{N}])'+escape(year)+'(?![\\p{L}\\p{N}])','iu').exec(text);
        return match?[match.index,match.index+match[0].length]:null;
      };
      const wrongYear=c.yearPair?.find(year=>!r.yearAliases.includes(year))||c.year;
      const candidateYear=r.yearPair?.find(year=>!c.yearPair?.includes(year))||r.year;
      add(quote,dateRange(c.raw,wrongYear));add(candidate,dateRange(r.raw,candidateYear));
    }
    return {quote,candidate};
  }
  function mismatchComparison(c,candidates,reason) {
    const quote=[],description=[],references=[];let offset=reason.length+' 候选：'.length;
    for(const r of candidates){
      const ranges=mismatchRanges(c,r);quote.push(...ranges.quote);
      description.push(...ranges.candidate.map(([start,end])=>[offset+start,offset+end]));
      references.push({index:r._idx,text:r.raw,...(r.italics?.length?{italics:r.italics}:{})});
      offset+=r.raw.length+1;
    }
    return {quote,description,references};
  }
  function correspondenceComparison(c,candidates){
    return {kind:'correspondence',quote:[],description:[],bodyQuote:c.raw,
      references:candidates.map(r=>({index:r._idx,text:r.raw,...(r.italics?.length?{italics:r.italics}:{})}))};
  }
  function referenceListComparison(c,refs){
    // This is a browsing destination only, never a correspondence candidate.
    // Keep the original index so unsorted lists and PDF page anchors still work.
    const initial=norm(c.authors?.[0]?.surname||'').match(/^[a-z]/)?.[0];
    let target=refs[0],distance=Infinity;
    if(initial)for(const ref of refs){
      const letter=norm(ref.authors[0]?.surname||'').match(/^[a-z]/)?.[0];
      if(!letter)continue;
      const next=Math.abs(letter.charCodeAt(0)-initial.charCodeAt(0));
      if(next<distance){target=ref;distance=next;}
      if(distance===0)break;
    }
    return {kind:'reference-list',quote:[],description:[],bodyQuote:c.raw,
      references:target?[{index:target._idx,text:target.raw}]:[]};
  }
  function sourceTextRuns(text,italics=[],literal=true){
    text=String(text||'');
    const valid=italics.filter(([a,b])=>Number.isInteger(a)&&Number.isInteger(b)&&a>=0&&b>a&&b<=text.length);
    const cuts=[...new Set([0,text.length,...valid.flat()])].sort((a,b)=>a-b);
    return cuts.slice(0,-1).map((a,i)=>({text:text.slice(a,cuts[i+1]),...(literal?{literal:true}:{}),...(valid.some(([s,e])=>s<=a&&e>=cuts[i+1])?{italic:true}:{})}));
  }
  function issueDescriptionRuns(issue){
    const runs=[];let cursor=0;
    for(const ref of issue.comparison?.references||[]){
      const start=issue.desc.indexOf(ref.text,cursor);if(start<0)continue;
      if(start>cursor)runs.push({text:issue.desc.slice(cursor,start)});
      runs.push(...sourceTextRuns(ref.text,ref.italics));cursor=start+ref.text.length;
    }
    if(cursor<issue.desc.length)runs.push({text:issue.desc.slice(cursor)});
    return runs;
  }
  function renderIssueComparison(issue) {
    const htmlEscape=value=>String(value||'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
    const explanationHtml=value=>htmlEscape(value).replace(/ 候选：/g,'<br>候选： ');
    if(!issue.comparison){
      if(!issue.boundaryCandidates?.length)return issue.desc?.includes(' 候选：')?{quoteHtml:htmlEscape(issue.quote),descHtml:explanationHtml(issue.desc)}:null;
      const alternatives=issue.boundaryCandidates.map(candidate=>'<details class="reference-boundary-candidates"><summary>查看拆开／合并候选</summary><p>合并：保留为当前一条。</p><p>拆开：以下原文作为下一条起点。</p><blockquote>'+htmlEscape(candidate.raw?.after)+'</blockquote><p>前一部分：</p><blockquote>'+htmlEscape(candidate.raw?.before)+'</blockquote><small>请对照原文，在编辑区确认条目边界。</small></details>').join('');
      return {quoteHtml:htmlEscape(issue.quote),descHtml:explanationHtml(issue.desc)+alternatives};
    }
    const highlight=(text,ranges,side,italics=[])=>{
      text=String(text||'');let cursor=0,html='';
      const styled=(start,end)=>{
        const valid=italics.filter(([a,b])=>Number.isInteger(a)&&Number.isInteger(b)&&a>=0&&b>a&&b<=text.length);
        const cuts=[...new Set([start,end,...valid.flat().filter(p=>p>start&&p<end)])].sort((a,b)=>a-b);
        return cuts.slice(0,-1).map((a,i)=>{const b=cuts[i+1],part=htmlEscape(text.slice(a,b));return valid.some(([s,e])=>s<=a&&e>=b)?'<em>'+part+'</em>':part;}).join('');
      };
      const merged=[];
      for(const [start,end] of [...ranges].sort((a,b)=>a[0]-b[0])){
        if(!Number.isInteger(start)||!Number.isInteger(end)||start<0||end<=start||end>text.length)continue;
        const last=merged.at(-1);
        if(last && start<=last[1])last[1]=Math.max(last[1],end);else merged.push([start,end]);
      }
      for(const [start,end] of merged){
        html+=styled(cursor,start)+`<mark class="citation-diff citation-diff-${side}" title="${side==='body'?'正文中的差异':'候选文献中的差异'}">${styled(start,end)}</mark>`;
        cursor=end;
      }
      return html+styled(cursor,text.length);
    };
    const hasDiff=issue.comparison.quote.length||issue.comparison.description.length;
    const evidence=issue.comparison.kind==='evidence';
    const referenceList=issue.comparison.kind==='reference-list';
    const references=issue.comparison.references||[];
    const navigation=hasDiff||references.length||referenceList?'<span class="citation-diff-key">'+(!hasDiff?'原文对照：':'差异对照：')+
      `<button type="button" class="citation-diff citation-diff-body citation-diff-jump" data-comparison-target="body" data-quote="${htmlEscape(issue.comparison.bodyQuote||issue.quote)}" title="跳转到正文引文">正文</button>`+
      references.map((ref,i)=>`<button type="button" class="citation-diff citation-diff-reference citation-diff-jump" data-comparison-target="reference"${referenceList?' data-navigation-style="underline"':''} data-reference-index="${ref.index}" data-quote="${htmlEscape(ref.text)}" title="${referenceList?'跳转到作者首字母附近的参考文献列表':'跳转到对应参考文献'}">${referenceList?'参考文献列表相近位置':evidence?'参考文献':'候选文献'}${references.length>1?' '+(i+1):''}</button>`).join('')+
      (referenceList&&!references.length?'<button type="button" class="citation-diff citation-diff-reference" disabled title="参考文献列表为空">参考文献列表相近位置</button>':'')+'</span>':'';
    // Reference evidence is source text, even when its words equal a UI label.
    // Keep canonical offsets for diffs; localize only the surrounding explanation.
    let description='',cursor=0;
    for(const ref of references){
      const start=issue.desc.indexOf(ref.text,cursor);if(start<0)continue;
      description+=explanationHtml(issue.desc.slice(cursor,start));
      const ranges=issue.comparison.description.filter(([a,b])=>a>=start&&b<=start+ref.text.length).map(([a,b])=>[a-start,b-start]);
      description+='<span translate="no">'+highlight(ref.text,ranges,'reference',ref.italics)+'</span>';cursor=start+ref.text.length;
    }
    description+=explanationHtml(issue.desc.slice(cursor));
    return {quoteHtml:highlight(issue.quote,issue.comparison.quote,'body'),descHtml:description+navigation};
  }
  function fallbackSearchText(body,citations,options){
    let limit=body.length;
    // Imported regions are authoritative. A second lexical search can confuse
    // cover metadata with a bibliography and discard the entire article.
    if(!options.bodyBlocks?.some(b=>typeof b.referenceSearchEligible==='boolean')){
      const lines=[...body.matchAll(/[^\r\n]+/g)];
      for(const heading of lines){
        const title=tokens?.referenceHeading?tokens.referenceHeading(heading[0]):/^[ \t]*(?:references?|reference\s+list|works\s+cited|bibliograph(?:y|ies)|参考文献|参考资料)[ \t.:：]*$/i.test(heading[0]);
        if(!title)continue;
        const following=body.slice(heading.index+heading[0].length).split(/\n/).filter(s=>s.trim()).slice(0,8);
        if(following.filter((line,index)=>{const r=parseReference(line,index);return r.authorReliable&&r.year;}).length>=2){limit=heading.index;break;}
      }
    }
    const excluded=publisherCitationRanges(body,options);
    excluded.push(...(options.manualExcludedRanges||[]));
    // Imported appendices remain part of the review, but this fallback searches
    // only the material that preceded the reference section in the original file.
    let cursor=0;
    for(const block of options.bodyBlocks||[]){
      if(!block?.text)continue;
      const start=body.indexOf(block.text,cursor);
      if(start<0)continue;
      cursor=start+block.text.length;
      if(block.referenceSearchEligible===false)excluded.push([start,cursor]);
    }
    // Mask the author names actually assigned to a work, rather than the
    // entire quote. A malformed group can contain another author/year that
    // the regular parser missed; it remains evidence, never a confirmed cite.
    // Shared surnames already consumed by a matched author stay unavailable.
    for(const c of citations)if(c.system==='author-date'&&c.refIDs?.length){
      const assigned=authorSourceRanges(c.raw,c.authors,c.authorsRaw||'');
      const sourceRange=(a,b)=>{
        if(!c.sourceRanges)return [[c.start+a,c.start+b]];
        const ranges=[];let offset=0;
        for(const [s,e] of c.sourceRanges){const from=Math.max(a,offset),to=Math.min(b,offset+e-s);if(to>from)ranges.push([s+from-offset,s+to-offset]);offset+=e-s+1;}
        return ranges;
      };
      if(assigned.length&&assigned.every(a=>a.surname)){
        excluded.push(...assigned.flatMap(a=>sourceRange(a.surname[0],a.surname[1])));
      }else if(c.structure?.author?.ranges)excluded.push(...c.structure.author.ranges);
      else if(c.structure?.author?.range)excluded.push(c.structure.author.range);
    }
    excluded.sort((a,b)=>a[0]-b[0]);
    const parts=[];cursor=0;
    for(const [start,end] of excluded){
      if(start>=limit)break;
      if(start>cursor)parts.push(body.slice(cursor,start));
      const next=Math.max(cursor,Math.min(end,limit));
      parts.push(' '.repeat(next-Math.max(cursor,start)));cursor=next;
    }
    parts.push(body.slice(cursor,limit));
    const masked=parts.join('').replace(/(?:https?:\/\/|doi\s*:\s*|10\.\d{4,9}\/)[^\s，,]+/gi,m=>' '.repeat(m.length));
    return {text:' '+norm(masked.replace(/(['’])s\b/gi,''))+' ',masked,source:identitySource(masked)};
  }
  function surnameYearEvidence(search,reference){
    if(!reference.authorReliable)return null;
    const first=reference.authors[0];
    const surnames=[first?.surname,...(first?.aliases||[])].map(norm).filter(Boolean);
    const years=reference.yearAliases.filter(y=>/^\d{4}[a-z]?$/i.test(y));
    let best=null;
    for(const surname of surnames){
      let nameIndex=-1;
      while((nameIndex=search.indexOf(' '+surname+' ',nameIndex+1))>=0)for(const year of years){
        let yearIndex=-1;
        while((yearIndex=search.indexOf(' '+year+' ',yearIndex+1))>=0){
          const distance=Math.abs(nameIndex-yearIndex);
          if(!best||distance<best.distance)best={year,distance,surname};
        }
      }
    }
    return best?{surname:first.surname,matchedSurname:best.surname,year:best.year,nearby:best.distance<=180}:null;
  }
  function evidenceSourceRanges(search,evidence){
    const find=value=>{
      const needle=identitySource(value).value,ranges=[];let index=-1;
      if(!needle)return ranges;
      while((index=search.source.value.indexOf(needle,index+1))>=0){
        const start=search.source.positions[index][0],end=search.source.positions[index+needle.length-1][1];
        if(/[\p{L}\p{N}]/u.test(search.masked[start-1]||'')||/[\p{L}\p{N}]/u.test(search.masked[end]||''))continue;
        if(norm(search.masked.slice(start,end))===norm(value))ranges.push([start,end]);
      }
      return ranges;
    };
    let best=null;
    for(const name of find(evidence.matchedSurname||evidence.surname))for(const year of find(evidence.year)){
      const distance=Math.abs(name[0]-year[0]);
      if(!best||distance<best.distance)best={distance,ranges:[name,year].sort((a,b)=>a[0]-b[0])};
    }
    return best?.ranges||[];
  }
  // Review ordering is independent of resolve(): scores cannot create a match.
  function rankCandidates(c,refs){
    return refs.map(r=>{
      const team=c.authors||[],aligned=team.filter((a,i)=>r.authors[i]&&authorIdentityMatches(norm(a.surname),r.authors[i])).length;
      const complete=team.length>0&&authorMatch(c,r);
      const initials=team.filter((a,i)=>a.initial&&a.initial===r.authors[i]?.initial).length;
      const wrongInitial=team.filter((a,i)=>a.initial&&r.authors[i]?.initial&&a.initial!==r.authors[i].initial).length;
      const year=Boolean(c.year&&publicationMatch(c,r)),marker=Boolean(c.number&&c.number===r.number||c.label&&norm(c.label)===norm(r.label));
      const reasons=[...(marker?['编号或标签一致']:[]),...(complete?['完整作者结构一致']:aligned?['部分作者及顺序一致']:[]),...(initials?['已列首字母一致']:[]),...(wrongInitial?['首字母存在差异']:[]),...(year?['出版日期一致']:c.year?['出版日期存在差异']:[]),...(r.reliable?['参考文献字段可靠']:['参考文献字段待核对'])];
      return {id:r.id,score:Number(marker)*32+Number(complete)*16+aligned*2+initials-wrongInitial*4+Number(year)*8+Number(r.reliable),reasons,evidence:{marker,completeAuthors:complete,alignedAuthors:aligned,initials,wrongInitial,publicationDate:year,reliable:r.reliable}};
    }).sort((a,b)=>b.score-a.score||a.id.localeCompare(b.id,undefined,{numeric:true}));
  }
  function citationOrderIssues(citations){
    const groups=new Map(),issues=[],collator=new Intl.Collator('en',{sensitivity:'base'}),pinyinOrder=new Intl.Collator('zh-Hans-u-co-pinyin',{sensitivity:'base'});
    const orderKey=citation=>{
      const surname=space(citation.authors?.[0]?.surname||'').normalize('NFKC');
      if(/^[\p{Script=Han}\s·・]+$/u.test(surname))return {language:'chinese',value:[...surname][0]};
      if(/\p{Script=Latin}/u.test(surname)&&!/[^\p{Script=Latin}\p{M}\s.'’\p{Pd}]/u.test(surname))return {language:'english',value:norm(surname).replace(/\s/g,'')};
      return null;
    };
    const compare=(left,right)=>{
      if(left.language!==right.language)return left.language==='english'?-1:1;
      return (left.language==='chinese'?pinyinOrder:collator).compare(left.value,right.value);
    };
    for(const citation of citations){
      if(!citation.groupID)continue;
      if(!groups.has(citation.groupID))groups.set(citation.groupID,[]);
      groups.get(citation.groupID).push(citation);
    }
    for(const members of groups.values()){
      const first=members[0];
      // Use the bounded printed group and parsed surnames. Display initials,
      // years and unrelated narrative citations never become sorting keys.
      if(members.length<2||!/^[(（\[［【]/u.test(first.groupRaw||'')||members.some(c=>
        c.system!=='author-date'||c.citationType!=='parenthetical'||
        c.structure?.boundary?.status==='uncertain'||!orderKey(c)))continue;
      let previous=null,reversed=false;
      for(const citation of members){
        // APA permits an emphasized work before a separately ordered
        // "see also" list. Do not compare across that explicit boundary.
        if(/\bsee\s+also\b|另见|另参见/iu.test(citation.separator||'')||/^\s*(?:see\s+also\b|另见|另参见)/iu.test(citation.raw))previous=null;
        const key=orderKey(citation);
        if(previous&&compare(previous,key)>0)reversed=true;
        previous=key;
      }
      const hasChinese=members.some(c=>orderKey(c).language==='chinese');
      if(reversed)issues.push({check:'review',rule:'citation-order',color:'style',tag:'引用排序待核对',confidence:'low',
        quote:first.groupSourceRanges.map(([start,end])=>first.groupRaw.slice(start-first.groupRange[0],end-first.groupRange[0])).join(' '),
        start:first.groupRange[0],end:first.groupRange[1],groupID:first.groupID,
        sourceRanges:first.groupSourceRanges.map(range=>range.slice()),
        orderScope:hasChinese?'chinese-or-mixed':'english',
        desc:(hasChinese?'同一括号内的引用顺序待核对：英文在前、中文在后；英文按第一作者姓氏字母序，中文按第一作者姓名首字的拼音排序。':'同一括号内的引用未按第一作者姓氏的字母顺序排列。')+'不同引文风格可能采用不同顺序，请参阅具体的引文风格后核对。'});
    }
    return issues;
  }
  function analyze(body,blocks,options={}) {
    body=String(body||'');
    const refs=blocks.map(parseReference),decisions=options.manualDecisions||[];
    // Only an explicit full-name definition establishes an institutional alias.
    // Ambiguous aliases remain unavailable for identity confirmation.
    const definedAliases=new Map();
    for(const ref of refs)for(const author of ref.authors){
      if(!ref.authorReliable||author.initial||!institutionName(author.surname))continue;
      const definition=new RegExp(escape(author.surname)+'\\s*(?:\\[([A-Z][A-Z0-9&-]{1,19})\\]|\\(([A-Z][A-Z0-9&-]{1,19})\\s*,\\s*(?:\\d{4}|n\\.d\\.|in press))','g');
      for(const match of body.matchAll(definition)){
        const alias=match[1]||match[2];if(!definedAliases.has(alias))definedAliases.set(alias,[]);
        definedAliases.get(alias).push({author,ref,name:norm(author.surname),range:[match.index,match.index+match[0].length]});
      }
    }
    for(const [alias,definitions] of definedAliases){
      if(new Set(definitions.map(d=>d.name)).size!==1)continue;
      for(const definition of definitions){
        definition.author.aliases=[...new Set([...(definition.author.aliases||[]),alias])];
        (definition.ref.authorAliasEvidence||=[]).push({alias,range:definition.range,method:'explicit-body-definition'});
      }
    }
    const decisionFor=c=>decisions.find(d=>d.start===c.start&&d.end===c.end&&d.raw===c.raw&&(d.memberIndex??null)===(c.memberIndex??null));
    const extracted=extract(body,refs,options),excluded=extracted.filter(c=>decisionFor(c)?.action==='exclude');
    const citations=extracted.filter(c=>decisionFor(c)?.action!=='exclude'),counts={};
    let recallBody=body,bodyOffset=0;
    for(const block of options.bodyBlocks||[]){
      const start=body.indexOf(block.text,bodyOffset);if(start<0)continue;
      bodyOffset=start+block.text.length;
      if(block.citationSearchEligible===false||block.referenceSearchEligible===false)recallBody=recallBody.slice(0,start)+' '.repeat(block.text.length)+recallBody.slice(bodyOffset);
    }
    const recallIndex=tokens?.authorYearIndex(recallBody),recallCache=new Map();
    const recallFor=r=>{if(!recallCache.has(r))recallCache.set(r,tokens?.recallReference(r.raw,recallIndex)||[]);return recallCache.get(r);};
    const recalledFor=(c,r)=>recallFor(r).filter(hit=>hit.year===c.year&&hit.bodyRange[0]<c.end&&hit.bodyRange[1]>c.start);
    // A printed identity inside an unresolved split is a possible work,
    // never a confirmed reference and never grounds for a false missing verdict.
    const boundaryPossibilities=blocks.flatMap((block,index)=>(block?.boundaryCandidates||[]).filter(b=>b.status==='uncertain').flatMap(b=>[b.raw?.before,b.raw?.after].filter(Boolean).map(raw=>({...parseReference(raw,index),boundaryAlternative:true}))));
    const boundaryRefs=boundaryPossibilities.filter(r=>r.authorReliable&&r.year);
    for(const c of citations) counts[c.system]=(counts[c.system]||0)+1;
    // Unverified numbers/labels can be notes or research data codes. They do
    // not establish a citation system; explicit notes may coexist with prose.
    const inference=citations.filter(c=>c.system!=='note' && c.secondarySource?.complete!==false && c.structure?.boundary.status!=='uncertain' && !(['numeric','label'].includes(c.system)&&c.confidence==='review'));
    const inferenceCounts={};for(const c of inference)inferenceCounts[c.system]=(inferenceCounts[c.system]||0)+1;
    const ordered=Object.keys(inferenceCounts).sort((a,b)=>inferenceCounts[b]-inferenceCounts[a]);
    if(!ordered.length&&counts.note)ordered.push('note');
    const dominant=ordered[0]||'unknown',system={id:dominant,name:names[dominant],counts,evidence:ordered.map(id=>{
      const members=inference.filter(c=>c.system===id),forms={};
      for(const c of members){const form=c.citationType||c.raw[0];forms[form]=(forms[form]||0)+1;}
      return {system:id,independentCandidates:members.length,forms,sourceRanges:members.map(c=>[c.start,c.end]),numberedCorrespondences:members.filter(c=>c.number&&refs.some(r=>r.number===c.number)).length};
    })};
    const issues=[],used=new Set(),possible=new Set(),resolved=new Map(),seen=new Set();
    const push=x=>{const key=[x.check,x.quote,x.referenceIndex??'',x.desc,x.rule==='figure-table'?x.start:''].join('|');if(!seen.has(key)){seen.add(key);const sourceRanges=citations.find(c=>c.sourceRanges&&c.start===x.start&&c.end===x.end)?.sourceRanges;if(sourceRanges)x={...x,sourceRanges};issues.push(x.check==='review'?{...x,confidence:'low'}:x);}};
    blocks.forEach((block,index)=>{
      if(block?.boundaryCandidates?.length)push({check:'review',color:'style',tag:'参考文献边界待核对',quote:refs[index].raw,referenceIndex:index,boundaryCandidates:block.boundaryCandidates,desc:'此条保留了拆开与合并两种边界解释，请对照原文核对；尚未自动改变条目。'});
    });
    // Notes may legitimately contain author-date or numeric citations; these are scoped out of inference.
    if(ordered.length>1) {
      const other=inference.find(c=>c.system!==dominant);
      push({check:'system',color:'style',tag:'引用体系可能不一致',quote:other.raw,start:other.start,end:other.end,desc:'全文主要采用'+names[dominant]+'体系，同时识别到'+ordered.slice(1).map(x=>names[x]).join('、')+'引用。请核对是否符合所采用的引用规范；脚注／尾注本身不要求与正文采用相同标记。'});
    }
    for(const c of citations) {
      if(c.system==='author-date'&&/\bpersonal\s+(?:communication|correspondence|interview|email|conversation)\b/i.test(c.raw)){
        c.correspondence='personal-communication';c.refIDs=[];c.candidateIDs=[];c.keys=['personal-communication:'+c.start];c.key=c.keys[0];continue;
      }
      const decision=decisionFor(c),manualRef=decision?.action==='match'?refs[decision.referenceIndex]:null;
      if(c.secondarySource?.complete===false&&!manualRef){
        const candidates=refs.filter(r=>authorMatch(c,r,true,true));
        candidates.forEach(r=>possible.add(r.id));
        c.correspondence='review';c.refIDs=[];c.candidateIDs=candidates.map(r=>r.id);
        c.keys=['secondary-source:'+c.start];c.key=c.keys[0];
        push({check:'review',color:'style',tag:'二次来源待核对',quote:c.raw,start:c.start,end:c.end,
          desc:'已识别 as cited in，但其后的实际来源作者或出版年份尚不完整，暂不确认对应关系；请核对二次来源，不要用原始来源的年份代替。'});
        continue;
      }
      const result=resolve(c,manualRef?[manualRef]:refs,resolved),exact=result.exact||[];
      if(!manualRef&&!exact.length&&!result.candidates?.length&&c.system==='author-date'){
        const recalled=refs.filter(r=>(!r.authorReliable||!r.year)&&recalledFor(c,r).length);
        if(recalled.length){
          for(const r of recalled)r.recallEvidence=recalledFor(c,r);
          Object.assign(result,{candidates:recalled,confidence:'low',reviewTag:'参考文献字段待核对',reason:'通过原文作者词元和候选年份找到了可能的文献，但作者名单或出版年尚未可靠解析；请核对字段来源，召回结果不代表已确认对应。'});
        }
      }
      if(manualRef){
        c.manualConfirmed=true;used.add(manualRef.id);
        // Confirming identity does not assert that the printed author/year is correct.
        if(!exact.length){result.candidates=[manualRef];result.reason=result.reason||'已人工确认对应此文献，但原文作者、年份或标记仍需核对。';}
      }
      // Ranking helps review only; it never changes a correspondence verdict.
      const related=[...new Map([...(result.candidates||[]),...exact,...(manualRef?[]:refs.filter(r=>c.boundaryReferenceIDs?.includes(r.id)))].map(r=>[r.id,r])).values()];
      c.candidateRanking=rankCandidates(c,related);c.candidateIDs=c.candidateRanking.map(r=>r.id);
      if(result.candidates)result.candidates=c.candidateIDs.map(id=>related.find(r=>r.id===id));
      c.correspondence=c.structure?.boundary.status==='uncertain'||c.boundaryReferenceIDs?.length?'review':exact.length===1&&!result.uncertain&&!result.unverifiedAuthors&&!result.unverifiedInstitution&&!result.unverifiedInitial?'matched':exact.length>1?'ambiguous':result.candidates?.length?'mismatch':'review';
      resolved.set(c,manualRef?[manualRef]:exact);
      c.refIDs=exact.map(r=>r.id);c.keys=c.refIDs.length?c.refIDs:[c.system+':'+(c.number||c.label||norm(c.authorsRaw||c.noteContent))+'|'+c.year];c.key=c.keys[0];
      if(manualRef){c.refIDs=[manualRef.id];c.keys=[manualRef.id];c.key=manualRef.id;c.correspondence=exact.length?'matched':'mismatch';}
      if(!manualRef&&(c.structure?.boundary.status==='uncertain'||c.boundaryReferenceIDs?.length)){
        const candidates=refs.filter(r=>c.boundaryReferenceIDs?.includes(r.id));
        c.candidateIDs=c.candidateRanking.map(r=>r.id);
        c.refIDs=[];
        candidates.forEach(r=>possible.add(r.id));
        push({check:'review',color:'style',tag:'引用边界待核对',quote:c.raw,start:c.start,end:c.end,boundaryCandidates:c.boundaryCandidates,
          comparison:correspondenceComparison(c,candidates),
          desc:'尚不能可靠区分说明文字和完整作者名单，不能据此判定引用缺失或作者错误；请核对原文中的引用边界。'+(candidates.length?' 候选：'+candidates.map(r=>r.raw).join('；'):'')});
        continue;
      }
      if(!manualRef&&!exact.length&&c.system==='author-date'&&boundaryPossibilities.length){
        const alternative=resolve(c,boundaryRefs,resolved),loose=boundaryPossibilities.filter(r=>(!r.authorReliable||!r.year)&&recalledFor(c,r).length);
        const candidates=alternative.exact?.length?alternative.exact:alternative.candidates?.length?alternative.candidates:loose;
        if(candidates?.length){
          const matches=Boolean(alternative.exact?.length||!alternative.candidates?.length&&loose.length);
          candidates.forEach(r=>possible.add(r.id));
          c.correspondence=matches?'review':'mismatch';
          c.candidateRanking=rankCandidates(c,candidates);c.candidateIDs=[...new Set(c.candidateRanking.map(r=>r.id))];
          push({check:matches?'review':'mismatch',color:matches?'style':'mismatch',confidence:'low',tag:matches?'参考文献边界待核对':'疑似作者或年份不一致',quote:c.raw,start:c.start,end:c.end,
            comparison:matches?correspondenceComparison(c,candidates):mismatchComparison(c,candidates,alternative.reason),
            desc:matches?'在尚未确认的文献拆分候选中找到了此作者和年份；请先核对参考文献边界，暂不判定引用缺失或确认对应。':alternative.reason+' 此候选位于尚未确认的参考文献边界内，请同时核对条目拆分。'});
          continue;
        }
      }
      if(c.system==='numeric'&&c.confidence==='review'&&!exact.length){
        push({check:'review',color:'style',tag:'数字标记待核对',quote:c.raw,start:c.start,end:c.end,desc:'此数字可能是脚注／尾注标记，也可能是编号引用；尚未确认与编号参考文献的对应关系。请核对原文中的标记用途。'});
        continue;
      }
      if(c.system==='label'&&c.confidence==='review'&&!exact.length){
        push({check:'review',color:'style',tag:'引用标记待核对',quote:c.raw,start:c.start,end:c.end,desc:'此方括号标记可能是研究资料编号或文献标签，尚未找到对应参考文献标签，不能据此认定引用缺失或引用体系不一致。请核对原文中的标记用途。'});
        continue;
      }
      if(result.unverifiedAuthors&&!manualRef){
        exact.forEach(r=>possible.add(r.id));
        push({check:'review',color:'style',tag:'引用对应待核对',confidence:'low',quote:c.raw,start:c.start,end:c.end,comparison:correspondenceComparison(c,exact),desc:'参考文献使用 et al./等省略了部分作者，已列出的作者及年份相符，但无法核对正文中的完整作者名单或额外作者；请确认对应关系：'+exact.map(r=>r.raw).join('；')});
        continue;
      }
      if(result.unverifiedInstitution&&!manualRef){
        exact.forEach(r=>possible.add(r.id));
        push({check:'review',color:'style',tag:'引用对应待核对',quote:c.raw,start:c.start,end:c.end,comparison:correspondenceComparison(c,exact),desc:'找到年份相同、机构名称可能对应的参考文献；名称写法、中英文译名或机构与所属办公厅的关系尚需核对：'+exact.map(r=>r.raw).join('；')});
        continue;
      }
      if(result.unverifiedInitial&&!manualRef){
        exact.forEach(r=>possible.add(r.id));
        push({check:'review',color:'style',tag:'引用对应待核对',quote:c.raw,start:c.start,end:c.end,comparison:correspondenceComparison(c,exact),desc:'找到姓氏拼音和年份相符的中文参考文献，但尚不能可靠核对正文姓名首字母；请确认对应关系：'+exact.map(r=>r.raw).join('；')});
        continue;
      }
      if(exact.length===1){used.add(exact[0].id);continue;}
      if(exact.length>1){exact.forEach(r=>possible.add(r.id));push({check:'review',color:'style',tag:'引用对应待核对',quote:c.raw,start:c.start,end:c.end,comparison:correspondenceComparison(c,exact),desc:'存在多个可能对应的参考文献，不能确定具体条目：'+exact.map(r=>r.raw).join('；')});continue;}
      if(result.candidates?.length) {
        result.candidates.forEach(r=>possible.add(r.id));
        const uncertainMatch=result.confidence==='low' || result.candidates.length>1 || result.candidates.some(r=>!r.reliable);
        const candidates=result.candidates.slice(0,3);
        push({check:'mismatch',color:'mismatch',tag:uncertainMatch?result.reviewTag||'疑似作者或年份不一致':result.mismatchTag||'作者或年份不匹配',...(uncertainMatch?{confidence:'low'}:{}),quote:c.raw,start:c.start,end:c.end,desc:result.reason+' 候选：'+candidates.map(r=>r.raw).join('；'),comparison:mismatchComparison(c,candidates,result.reason)});continue;
      }
      // Only unresolved entries carrying this citation's identity can weaken
      // its verdict. An unrelated broken reference must not change this card.
      const unresolved=refs.filter(r=>!r.reliable&&c.authors?.some(a=>r.authors.some(b=>authorIdentityMatches(norm(a.surname),b)))&&(!r.year||publicationMatch(c,r)));
      const noReferenceIdentity=c.system==='author-date'&&refs.length>0&&!refs.some(r=>r.authorReliable);
      const unconfirmedRegion=!refs.length&&(options.referenceRegionConfirmed===false||options.bodyBlocks?.some(b=>b.referenceRegionConfirmed===false));
      const uncertain=unconfirmedRegion || result.uncertain || c.confidence==='review' || unresolved.length>0 || noReferenceIdentity || c.system==='numeric'&&!refs.some(r=>r.number) || c.system==='note'&&!refs.length;
      push({check:uncertain?'review':'missing',color:uncertain?'style':'missing',tag:uncertain?'引用对应待核对':'引用缺失',quote:c.raw,start:c.start,end:c.end,...(!uncertain?{comparison:referenceListComparison(c,refs)}:{}),desc:unconfirmedRegion?'尚未确认参考文献区域，暂不能判断此引用是否缺失；请先核对或指定参考文献区域。':uncertain?'未能可靠确定此引用的对应关系，请核对引文标记、参考文献边界或尚未识别的条目。':'已识别此引用，但参考文献列表中未找到对应'+(c.system==='numeric'?'编号 '+c.number:c.system==='label'?'标签 '+c.label:'条目')+'。'});
    }
    if(body.trim()) {
      const fallbackBody=fallbackSearchText(body,citations,{...options,manualExcludedRanges:excluded.flatMap(c=>c.memberSourceRanges||c.sourceRanges||[[c.start,c.end]])});
      for(const r of refs) {
        if(used.has(r.id)||possible.has(r.id))continue;
        const loose=(!r.authorReliable||!r.year)?recallFor(r):[];
        if(loose.length){
          possible.add(r.id);r.recallEvidence=loose;
          const hit=loose[0],[start,end]=hit.bodyRange;
          push({check:'review',color:'style',tag:'参考文献字段待核对',confidence:'low',matchMethod:'author-year-token-recall',referenceIndex:r._idx,quote:r.raw,start,end,sourceRanges:[[start,end]],evidence:loose,
            comparison:{kind:'evidence',quote:[],description:[],bodyQuote:body.slice(start,end),references:[{index:r._idx,text:r.raw}]},
            desc:'正文中存在与此条首部词元和候选年份相符的内容，但参考文献作者或出版年尚未可靠识别；请先核对字段与对应关系。中文单字和题名中的年份仅用于候选召回，不能据此确认引用。'});
          continue;
        }
        const evidence=surnameYearEvidence(fallbackBody.text,r);
        if(evidence){
          possible.add(r.id);
          // If that evidence sits inside a quote assigned to a different
          // author, its extra year cannot be asserted as a definite mismatch.
          // Retain both observations as low-confidence grouping/correspondence
          // questions; do not silently repair punctuation or mark this ref used.
          for(const c of citations.filter(c=>c.system==='author-date'&&c.refIDs?.length)){
            if(c.authors.some(a=>authorIdentityMatches(norm(a.surname),r.authors[0])))continue;
            if(!surnameYearEvidence(' '+norm(c.raw)+' ',r)?.nearby)continue;
            for(const issue of issues.filter(i=>i.check==='mismatch'&&i.start===c.start&&i.end===c.end)){
              Object.assign(issue,{check:'review',color:'style',tag:'引用对应待核对',confidence:'low',
                desc:'未能可靠拆分这组引用。参考文献反查在同一组内容中找到作者姓氏「'+evidence.surname+'」和年份 '+evidence.year+'；可能存在分隔标点或引用边界问题，请人工核对各文献的对应关系。'});
              issue.comparison=correspondenceComparison(c,refs.filter(ref=>c.refIDs.includes(ref.id)||ref.id===r.id));
            }
          }
          const sourceRanges=evidenceSourceRanges(fallbackBody,evidence),start=sourceRanges[0]?.[0],end=sourceRanges.at(-1)?.[1];
          push({check:'review',color:'style',tag:'引用对应待核对',confidence:'low',matchMethod:'surname-year-search',evidence,quote:r.raw,referenceIndex:r._idx,
            ...(sourceRanges.length?{start,end,sourceRanges,comparison:{kind:'evidence',quote:[],description:[],bodyQuote:body.slice(start,end),references:[{index:r._idx,text:r.raw}]}}:{}),
            desc:'低置信度提示：未识别到规范引用，但在参考文献区之前的内容中'+(evidence.nearby?'找到相近位置出现的':'分别找到')+'作者姓氏「'+evidence.surname+'」和年份 '+evidence.year+'。这可能是漏识别的引用，也可能只是正文提及；请人工确认该条是否被引用。'});
          continue;
        }
        if(r.regionConfirmed===false || !r.reliable || !(inference.length||counts.note))push({check:'review',color:'style',tag:'引用对应待核对',quote:r.raw,referenceIndex:r._idx,desc:r.regionConfirmed===false?'此条位于尚未确认的文献区，不能据此判断是否未被引用。':!r.reliable?'此条参考文献尚未可靠识别，不能据此判断引用缺失或未被引用。':'尚未可靠识别正文中的引用体系，不能判断此条是否未被引用。'});
        else push({check:'unused',color:'unused',tag:'未被引用',quote:r.raw,referenceIndex:r._idx,desc:'在已识别的正文及注释中未发现此条引用，请核对。'});
      }
    }
    for(const issue of citationOrderIssues(citations))push(issue);
    const figureTables=figureTableAnalysis(body,options);
    for(const issue of figureTables.issues)push(issue);
    return {refs,citations,issues,system,figureTables,usedIDs:[...used],possibleIDs:[...possible]};
  }
  // Caption candidates and prose mentions stay separate, including for Word
  // documents with no REF fields or hyperlinks. A missing mention is a review
  // hint, never proof that the author forgot to cite a visual.
  function figureTableAnalysis(body,options={}){
    body=String(body||'');
    const locations=[];let search=0;
    for(const block of options.bodyBlocks||[]){
      const start=body.indexOf(block.text,search);if(start<0)continue;
      locations.push({start,end:start+block.text.length,block});search=start+block.text.length;
    }
    const occurrences=[],targets=new Map();let chapter='main',contents=false;
    const proseLead=/^(?:(?:shows?|showed|presents?|illustrates?|compares?|summari[sz]es?|depicts?|lists?|provides?|reports?|demonstrates?|contains?|displays?|describes?|indicates?|enumerates?|outlines?|reveals?|revealed|is|are|was|were|can|has|have|suggests?)\b|所示|显示|顯示|展示|给出|給出|表明|说明|說明|呈现|呈現|可知|中|为|為|是|的)/iu;
    const keyFor=m=>[m.kind,m.namespace,m.identifier].join(':');
    const rows=Array.from(body.matchAll(/[^\r\n]+/g),m=>({raw:m[0],start:m.index}));
    const locationFor=row=>locations.find(l=>l.start<=row.start&&l.end>=row.start+row.raw.length);
    const blocked=block=>['contents','header','footer','line-number','front-matter','reference','bibliography','footnote','endnote','table','figure'].includes(block?.regionRole)||block?.referenceSearchEligible===false||block?.citationSearchEligible===false||block?.tablePath?.length;
    // Merge only a syntactically incomplete label/list across adjacent physical
    // rows. Keep the untouched newline so source ranges still locate both rows.
    // Blank paragraphs and excluded/table blocks never establish this join.
    for(let i=0;i<rows.length-1;i++){
      const row=rows[i],next=rows[i+1],gap=body.slice(row.start+row.raw.length,next.start);
      const labelTail=/(?:\b(?:fig(?:ure)?s?\.?|tables?|tbls?\.?|tabs?\.?)|[图圖表])\s*$/iu.test(row.raw);
      const listTail=(tokens?.figureTableReferences?.(row.raw)||[]).length&&/(?:\band|\bto|\bthrough|[,，、&–—~～至及和与與-])\s*$/iu.test(row.raw);
      if(!/^\r?\n$/.test(gap)||!labelTail&&!listTail||blocked(locationFor(row)?.block)||blocked(locationFor(next)?.block))continue;
      if(!/^\s*[([（【]?[ \t]*(?:[A-Z]{0,2}\d|[IVXLCDM]\b|[一二三四五六七八九十百〇零])/iu.test(next.raw))continue;
      row.raw+=gap+next.raw;rows.splice(i+1,1);i--;
    }
    for(let rowIndex=0;rowIndex<rows.length;rowIndex++){
      const row=rows[rowIndex],raw=row.raw,text=comparisonText(raw),start=row.start,location=locations.find(l=>l.start<=start&&l.end>start),block=location?.block||{};
      if(/^\s*(?:chapter\s+(?:\d+|[IVXLCDM]+)|第[\d一二三四五六七八九十百]+章)(?=\s|[.:：]|\p{Script=Han}|$)/iu.test(text)){chapter='chapter@'+start;contents=false;}
      const listHeading=/^\s*(?:list\s+of\s+(?:figures|tables)|[图圖表]目[录錄]|[图圖表]清[单單])\s*[:：]?\s*$/iu.test(text);
      if(listHeading){contents=true;row.prose=false;continue;}
      if(contents&&(/^\s*(?:\d+[.、)]?\s+)?(?:abstract|introduction|methods?|results?|discussion|摘要|引言|绪论|緒論|方法|结果|結果|讨论|討論)\s*$/iu.test(text)||block.wordLayout?.outlineLevel!=null))contents=false;
      const excluded=contents||['contents','header','footer','line-number','front-matter','reference','bibliography','footnote','endnote'].includes(block.regionRole)||block.referenceSearchEligible===false||block.citationSearchEligible===false||/[.…·]{2,}\s*\d+\s*$/.test(text);
      const found=tokens?.figureTableReferences?.(raw)||[];
      let captionLine=false,sentence=false;
      if(found.length){
        const first=found[0],prefix=text.slice(0,first.range[0]),tail=text.slice(first.range[1]).trimStart();
        const prior=rows[rowIndex-1],adjacent=prior&&/^\r?\n$/.test(body.slice(prior.start+prior.raw.length,start));
        const proseContinuation=adjacent&&prior.prose&&/^\s*$/.test(prefix)&&/(?:\b(?:see|in|as|from|to)|[见見如在据據])\s*$/iu.test(prior.raw);
        // A caption-role guess from a PDF/Word splitter does not override an
        // explicit sentence such as "Figure 1 shows..." / "图1所示...".
        sentence=proseContinuation||proseLead.test(tail)||found.length>1&&proseLead.test(text.slice(found.at(-1).range[1]).trimStart())||/[。；;!?！？]/.test(prefix)||/\b(?:see|in|as|shown|refer|from)\s*$/iu.test(prefix)||/[见見如在据據]|参[见見照]/u.test(prefix);
        captionLine=!excluded&&!sentence&&/^\s*(?:[（(]续[)）]|续|續|continued\s*)?\s*$/iu.test(prefix)&&
          (first.members.length===1||Boolean(first.hyphenIdentifier))&&
          (!first.unresolvedRange||Boolean(first.hyphenIdentifier));
      }
      row.prose=!excluded&&!captionLine&&!blocked(block)&&(block.regionRole!=='caption'||sentence);
      for(let i=0;i<found.length;i++){
        const token=found[i],role=excluded?'excluded':captionLine?'caption':!row.prose?'non-prose':'prose';
        const note=(block.wordSourceRanges||[]).some(r=>r.displayStart===null&&r.start<start-location.start+token.range[1]&&r.end>start-location.start+token.range[0]);
        const occurrence={raw:token.raw,range:token.range.map(n=>n+start),members:token.members.map(m=>({...m,range:m.range.map(n=>n+start)})),unresolvedRange:token.unresolvedRange,hyphenIdentifier:token.hyphenIdentifier,role:note?'excluded':role,scope:chapter,page:block.page||null,paragraphID:block.paragraphID||null};
        occurrences.push(occurrence);
        if(!captionLine||i!==0||note)continue;
        const m=token.hyphenIdentifier?{...occurrence.members[0],identifier:token.hyphenIdentifier,baseIdentifier:token.hyphenIdentifier,panel:''}:occurrence.members[0];
        const key=chapter+'@'+keyFor(m);
        if(!targets.has(key))targets.set(key,{...m,key,scope:chapter,captions:[],mentions:[],possibleMentions:[]});
        targets.get(key).captions.push(occurrence);
      }
    }
    const figures=[...targets.values()];
    const matches=(target,m)=>target.kind===m.kind&&target.namespace===m.namespace&&(target.identifier===m.identifier||!target.panel&&target.identifier===m.baseIdentifier);
    for(const occurrence of occurrences.filter(o=>o.role==='prose')){
      const local=figures.filter(t=>t.scope===occurrence.scope),compound=occurrence.hyphenIdentifier&&local.filter(t=>t.identifier===occurrence.hyphenIdentifier&&matches(t,{...occurrence.members[0],identifier:occurrence.hyphenIdentifier,baseIdentifier:occurrence.hyphenIdentifier}));
      const expanded=local.filter(t=>occurrence.members.some(m=>matches(t,m)));
      const candidates=compound?.length?[...compound,...expanded]:expanded;
      for(const target of new Set(candidates)){
        const ambiguous=occurrence.unresolvedRange&&!compound?.length||Boolean(compound?.length&&expanded.length);
        (ambiguous?target.possibleMentions:target.mentions).push(occurrence);
      }
    }
    const issues=[];
    for(const target of figures){
      target.status=target.mentions.length?'mentioned':'review';
      if(target.status==='mentioned')continue;
      const caption=target.captions[0],ambiguous=target.possibleMentions.length>0;
      issues.push({check:'review',checkID:'figureTable',rule:'figure-table',color:'style',tag:'图表引用待核对',confidence:'low',quote:caption.raw,start:caption.range[0],end:caption.range[1],sourceRanges:[caption.range.slice()],page:caption.page,
        desc:ambiguous?'已识别此图表题注，但正文中的编号范围或对应关系存在歧义，暂不能确认已引用；请核对。':'已识别或疑似此图表题注，未在已识别的正文中发现独立提及。题注自身、图表目录和其他图表内的提及不计为正文引用；请核对。',
        evidence:{kind:target.kind,namespace:target.namespace,identifier:target.identifier,scope:target.scope,captionRanges:target.captions.map(c=>c.range),possibleMentionRanges:target.possibleMentions.map(c=>c.range),occurrenceCount:occurrences.filter(o=>o.members.some(m=>matches(target,m))).length}});
    }
    return {targets:figures,occurrences,issues};
  }
  function extractAuthorDateCitations(body,blocks=[],options={}){
    const refs=blocks.map((block,index)=>block?.authorReliable!==undefined?{...block,id:'ref-'+index,_idx:index}:parseReference(typeof block==='string'?block:{...block,text:block?.text||block?.raw||''},index));
    return extract(String(body||''),refs,options).filter(c=>c.system==='author-date');
  }
  function citationSystemIssues(citations){
    const inference=citations.filter(c=>c.system!=='note'&&c.structure?.boundary.status!=='uncertain'&&!(['numeric','label'].includes(c.system)&&c.confidence==='review'));
    const counts={};for(const c of inference)counts[c.system]=(counts[c.system]||0)+1;
    const ordered=Object.keys(counts).sort((a,b)=>counts[b]-counts[a]);
    if(ordered.length<2)return [];
    const other=inference.find(c=>c.system!==ordered[0]);
    return [{check:'system',color:'style',tag:'引用体系可能不一致',quote:other.raw,start:other.start,end:other.end,desc:'全文主要采用'+names[ordered[0]]+'体系，同时识别到'+ordered.slice(1).map(x=>names[x]).join('、')+'引用。请核对是否符合所采用的引用规范；脚注／尾注本身不要求与正文采用相同标记。'}];
  }
  function referenceUsage(analysis){
    const used=new Set(analysis.usedIDs||[]),possible=new Set(analysis.possibleIDs||[]);
    return {confirmed:analysis.refs.filter(r=>used.has(r.id)).map(r=>r.id),possible:analysis.refs.filter(r=>!used.has(r.id)&&possible.has(r.id)).map(r=>r.id),unidentified:analysis.refs.filter(r=>!used.has(r.id)&&!possible.has(r.id)).map(r=>r.id)};
  }
  return Object.freeze({analyze,figureTableAnalysis,referenceUsage,citationOrderIssues,citationSystemIssues,extractAuthorDateCitations,parseReference,authorsFrom,expandNumbers,norm,names,renderIssueComparison,sourceTextRuns,issueDescriptionRuns});
});
