/* DOCX import shared by the reviewer, verifier, reports, and workspace.
 * docx-preview 0.4.1 parses the package; this adapter keeps CiteRev's stable
 * paragraph/formatting contract separate from the library's internal model.
 */
(function (global) {
  'use strict';

  const escapeHtml = text => String(text).replace(/[&<>"']/g, char => ({
    '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'
  })[char]);

  function styleResolver(document) {
    const all = document.stylesPart?.styles || [];
    const styles = new Map(all.filter(style => style.id).map(style => [style.id, style]));
    const defaults = all.filter(style => style.isDefault);
    function resolve(name, target, seen = new Set()) {
      if (!name || seen.has(name)) return {};
      seen.add(name);
      const style = styles.get(name);
      if (!style) return {};
      const base = resolve(style.basedOn, target, seen);
      for (const part of style.styles || []) {
        if (part.target === target) Object.assign(base, part.values || {});
      }
      return base;
    }
    const documentDefault = target => Object.assign({}, ...all.filter(s => !s.id).flatMap(s => (s.styles || []).filter(p => p.target === target).map(p => p.values)));
    const defaultRun = Object.assign(documentDefault('span'), ...defaults.map(style => resolve(style.id, 'span')));
    const run = (paragraph, run) => ({
      ...defaultRun,
      ...resolve(paragraph.styleName, 'span'),
      ...resolve(run.styleName, 'span'),
      ...(run.cssStyle || {})
    });
    function props(name, seen = new Set()) {
      if (!name || seen.has(name)) return {};
      seen.add(name);
      const style = styles.get(name);
      return style ? { ...props(style.basedOn, seen), ...style.paragraphProps } : {};
    }
    run.paragraph = paragraph => ({...documentDefault('p'), ...Object.assign({}, ...defaults.filter(s => s.target === 'p').map(s => resolve(s.id, 'p'))), ...resolve(paragraph.styleName, 'p'), ...paragraph.cssStyle});
    run.props = paragraph => ({...Object.assign({}, ...defaults.filter(s => s.target === 'p').map(s => props(s.id))), ...props(paragraph.styleName), ...paragraph});
    return run;
  }

  const points = value => {
    if (typeof value === 'number') return value;
    const match = /^(-?[\d.]+)(pt|px|in|cm|mm)?$/.exec(String(value || ''));
    return match ? Number(match[1]) * ({pt:1,px:.75,in:72,cm:72/2.54,mm:72/25.4}[match[2]] || 1) : null;
  };

  function compactParagraph(parts, page, displayText) {
    const chars = [];
    let sourceText = '', visibleText = '';
    for (const part of parts) {
      for (let i = 0; i < part.text.length; i++) {
        const char = part.text[i];
        const data = { ...part, rawStart: sourceText.length, rawEnd: sourceText.length + 1, visibleStart: part.visible === false ? null : visibleText.length };
        sourceText += char;
        if (part.visible !== false) visibleText += char;
        if (/\s/.test(char)) {
          if (chars.length && chars[chars.length - 1].char !== ' ') chars.push({ ...data, char: ' ' });
        } else chars.push({ ...data, char });
      }
    }
    if (chars[chars.length - 1]?.char === ' ') chars.pop();
    const text = chars.map(item => item.char).join('');
    const segments = [], italics = [], bolds = [], superscripts = [], formatRuns = [], wordSourceRanges = [];
    let html = '';
    for (let i = 0; i < chars.length;) {
      let end = i + 1;
      while (end < chars.length && ['italic','bold','superscript','fontName','fontSize'].every(key => chars[end][key] === chars[i][key])) end++;
      const segment = { text: text.slice(i, end), italic: chars[i].italic, bold: chars[i].bold, superscript:chars[i].superscript };
      segments.push(segment);
      formatRuns.push({start:i,end,fontName:chars[i].fontName || null,fontSize:chars[i].fontSize ?? null,italic:!!segment.italic,bold:!!segment.bold,superscript:!!segment.superscript});
      let markup = escapeHtml(segment.text);
      if (segment.bold) { bolds.push([i, end]); markup = `<strong>${markup}</strong>`; }
      if (segment.italic) { italics.push([i, end]); markup = `<em>${markup}</em>`; }
      if(chars[i].superscript){superscripts.push([i,end]);markup=`<sup>${markup}</sup>`;}
      html += markup;
      i = end;
    }
    const visibleOffsets = new Map();
    let displayOffset=0,space=true;
    for(let i=0;i<visibleText.length;i++) {
      const blank=/\s/.test(visibleText[i]);
      if(!blank || !space)visibleOffsets.set(i,displayOffset++);
      space=blank;
    }
    chars.forEach((c,i) => {
      const display=visibleOffsets.get(c.visibleStart),last=wordSourceRanges.at(-1);
      if(last && last.rawEnd===c.rawStart && Number.isInteger(display) && last.displayEnd===display){last.end++;last.sourceEnd++;last.rawEnd=c.rawEnd;last.displayEnd++;}
      else wordSourceRanges.push({start:i,end:i+1,sourceStart:i,sourceEnd:i+1,rawStart:c.rawStart,rawEnd:c.rawEnd,displayStart:display??null,displayEnd:display==null?null:display+1});
    });
    const offsetAt=raw=>{const i=chars.findIndex(c=>c.rawStart>=raw);return i<0?text.length:i;};
    return { text, rawText: text, sourceText, displayText, segments, html, italics, bolds, superscripts, formatRuns, wordSourceRanges, page, offsetAt };
  }

  function noteText(note) {
    const parts = [];
    function visit(node) {
      if (!node) return;
      if (node.type === 'text') parts.push(node.text || '');
      else if (node.type === 'tab' || (node.type === 'break' && node.break === 'textWrapping')) parts.push(' ');
      else if (node.type !== 'deleted') (node.children || []).forEach(visit);
    }
    (note.children || []).forEach(visit);
    return parts.join('').replace(/\s+/g, ' ').trim();
  }

  function numberingResolver(document) {
    const part=document.numberingPart || {}, counters=new Map();
    function definition(id,level) {
      const flat=(part.domNumberings || []).find(d=>String(d.id)===String(id)&&Number(d.level)===level) || {};
      const num=(part.numberings || []).find(d=>String(d.id)===String(id));
      const abstract=(part.abstractNumberings || []).find(d=>String(d.id)===String(num?.abstractId));
      const base=abstract?.levels?.find(d=>Number(d.level)===level) || {};
      const override=num?.overrides?.find(d=>Number(d.level)===level) || {};
      const result={...flat,...base,...override.numberingLevel};
      if(override.start!=null)result.start=override.start;
      result.levelText=result.text ?? result.levelText;
      return result;
    }
    function format(value,kind) {
      if(/^(?:upper|lower)Letter$/.test(kind)){let text='';for(let n=value;n>0;n=Math.floor((n-1)/26))text=String.fromCharCode(65+(n-1)%26)+text;return kind==='lowerLetter'?text.toLowerCase():text;}
      if(/^(?:upper|lower)Roman$/.test(kind)){let text='',n=value;for(const [v,s] of [[1000,'M'],[900,'CM'],[500,'D'],[400,'CD'],[100,'C'],[90,'XC'],[50,'L'],[40,'XL'],[10,'X'],[9,'IX'],[5,'V'],[4,'IV'],[1,'I']])while(n>=v){text+=s;n-=v;}return kind==='lowerRoman'?text.toLowerCase():text;}
      return String(value);
    }
    return list=>{
      if(!list || String(list.id)==='0')return null;
      const id=String(list.id),level=Number(list.level || 0),d=definition(id,level);
      if(!d.format || !d.levelText)return {id,level,unresolved:true};
      let levels=counters.get(id);if(!levels){levels=new Map();counters.set(id,levels);}
      levels.set(level,(levels.get(level) ?? Number(d.start ?? 1)-1)+1);
      for(const deeper of [...levels.keys()])if(deeper>level){const restart=definition(id,deeper).restart;if(restart!==0&&(restart==null || level===restart-1))levels.delete(deeper);}
      const label=d.levelText.replace(/%([1-9])/g,(_,n)=>{const l=Number(n)-1,ld=definition(id,l);return format(levels.get(l) ?? Number(ld.start ?? 1),ld.format);});
      return {id,level,label,value:levels.get(level),format:d.format,template:d.levelText,start:Number(d.start ?? 1),restart:d.restart ?? null,pStyle:d.pStyle || {}};
    };
  }

  function paragraphsFromDocument(document) {
    const root = document.documentPart?.body;
    if (!root?.children) throw new Error('未在 Word 文件中找到正文。');
    const notes = new Map((document.footnotesPart?.notes || []).map(note => [String(note.id), noteText(note)]));
    const endnotes = new Map((document.endnotesPart?.notes || []).map(note => [String(note.id), noteText(note)]));
    const runCss = styleResolver(document);
    const usedNotes = new Set();
    const readNumbering=numberingResolver(document);
    const paragraphs = [];
    let page = 1, hasPageInfo = false;

    function readParagraph(paragraph, blockPath, tablePath) {
      const props=runCss.props(paragraph),list=readNumbering(props.numbering),pCss={...list?.pStyle,...runCss.paragraph(paragraph)};
      if (props.pageBreakBefore && paragraphs.length) { page++; hasPageInfo = true; }
      let firstTextPage = null;
      const parts = [], displayParts = [], breaks=[],bookmarks=[],links=[],openBookmarks=new Map();
      let rawOffset=0;
      function add(text, style, inDocument = true) {
        if (!text) return;
        if (firstTextPage == null && /\S/.test(text)) firstTextPage = page;
        parts.push({ text, ...style, visible:inDocument });
        rawOffset+=text.length;
        if (inDocument) displayParts.push(text);
      }
      function visit(node, style) {
        if (!node || node.type === 'deleted') return;
        if (node.type === 'run' || node.type === 'mmlRun') {
          const css = runCss(paragraph, node);
          style = {
            italic: css['font-style'] === 'italic',
            bold: css['font-weight'] === 'bold' || Number(css['font-weight']) >= 600,
            superscript:node.verticalAlign === 'sup' || css['vertical-align'] === 'super',
            fontName:css['font-family'] || null,
            fontSize:points(css['font-size'] || node.fontSize)
          };
        }
        switch (node.type) {
          case 'text': add(node.text || '', style); return;
          case 'tab': breaks.push({type:'tab',rawOffset});add('\t', style); return;
          case 'noBreakHyphen': add('-', style); return;
          case 'symbol': if (Number.isInteger(node.char)) add(String.fromCodePoint(node.char), style); return;
          case 'break':
            breaks.push({type:node.break || 'textWrapping',rawOffset});
            if (node.break === 'page' || node.break === 'lastRenderedPageBreak') {
              page++; hasPageInfo = true;
            } else add('\n', style);
            return;
          case 'bookmarkStart':openBookmarks.set(String(node.id),{name:node.name,id:String(node.id),rawStart:rawOffset});return;
          case 'bookmarkEnd':{const b=openBookmarks.get(String(node.id));if(b){bookmarks.push({...b,rawEnd:rawOffset});openBookmarks.delete(String(node.id));}return;}
          case 'hyperlink':{const start=rawOffset;(node.children || []).forEach(child=>visit(child,style));links.push({rawStart:start,rawEnd:rawOffset,anchor:node.anchor || null,relationshipID:node.id || null});return;}
          case 'footnoteReference':
          case 'endnoteReference': {
            const id = String(node.id);
            const isEnd=node.type==='endnoteReference';
            const note = (isEnd?endnotes:notes).get(id);
            if (note) { usedNotes.add((isEnd?'end':'foot')+id); add(` （${isEnd?'尾注':'脚注'} ${id}：${note}） `, { italic: false, bold: false }, false); }
            return;
          }
          default: (node.children || []).forEach(child => visit(child, style));
        }
      }
      (paragraph.children || []).forEach(child => visit(child, { italic: false, bold: false }));
      const displayText = displayParts.join('').replace(/\s+/g, ' ').trim();
      const result = compactParagraph(parts, firstTextPage ?? page, displayText);
      const offsetAt=result.offsetAt;delete result.offsetAt;
      Object.assign(result,{paragraphID:'word-p-'+paragraphs.length,paragraphIndex:paragraphs.length,blockPath,tablePath,styleName:props.styleName || null,sectionProps:props.sectionProps || null,numbering:list,
        wordLayout:{styleName:props.styleName || null,marginStart:points(pCss['margin-inline-start'] ?? pCss['margin-left']),marginEnd:points(pCss['margin-inline-end'] ?? pCss['margin-right']),textIndent:points(pCss['text-indent']),spaceBefore:points(pCss['margin-top'] ?? props.lineSpacing?.before),spaceAfter:points(pCss['margin-bottom'] ?? props.lineSpacing?.after),lineHeight:pCss['line-height'] || null,lineSpacing:props.lineSpacing || null,outlineLevel:props.outlineLevel ?? null,keepNext:!!props.keepNext},
        breaks:breaks.map(b=>({...b,offset:offsetAt(b.rawOffset)})),
        bookmarks:[...bookmarks,...openBookmarks.values()].map(b=>({name:b.name,id:b.id,start:offsetAt(b.rawStart),end:offsetAt(b.rawEnd ?? rawOffset)})),
        wordLinks:links.map(l=>({...l,start:offsetAt(l.rawStart),end:offsetAt(l.rawEnd)}))});
      result.wordSourceRanges=result.wordSourceRanges.map(r=>({...r,paragraphID:result.paragraphID,paragraphIndex:result.paragraphIndex}));
      if(list && !list.unresolved && list.format!=='bullet')result.listLabel=list.label;
      paragraphs.push(result);
    }

    function visitBody(node, path, tablePath=[]) {
      const next=['table','row','cell'].includes(node.type)?[...tablePath,{type:node.type,path}]:tablePath;
      if (node.type === 'paragraph') readParagraph(node,path,next);
      else if (node.type !== 'deleted') (node.children || []).forEach((child,i)=>visitBody(child,path+'/'+i,next));
    }
    root.children.forEach((node,i)=>visitBody(node,String(i)));
    let sectionStart=0,sectionID=0;
    for(let i=0;i<paragraphs.length;i++)if(paragraphs[i].sectionProps || i===paragraphs.length-1){
      const props=paragraphs[i].sectionProps || root.props || {};
      for(let j=sectionStart;j<=i;j++){paragraphs[j].sectionID=sectionID;paragraphs[j].columns=props.columns || null;}
      sectionStart=i+1;sectionID++;
    }
    if (!hasPageInfo) paragraphs.forEach(paragraph => { paragraph.page = null; });
    return { paragraphs,nativeOutline:nativeOutline(paragraphs), hasPageInfo, footnoteCount: usedNotes.size, styleInfoAvailable:true };
  }

  function nativeOutline(paragraphs){
    const headings=[],stack=[];
    for(const p of paragraphs){
      const level=p.wordLayout?.outlineLevel;
      if(!p.text||!Number.isInteger(level)||level<0||level>=9)continue;
      while(stack.length&&stack.at(-1).level>=level+1)stack.pop();
      const h={id:p.paragraphID,parentID:stack.at(-1)?.id||null,level:level+1,title:(p.listLabel?p.listLabel+' ':'')+p.text,paragraphID:p.paragraphID,paragraphIndex:p.paragraphIndex,wordSourceRanges:p.wordSourceRanges,source:'word-native'};
      headings.push(h);stack.push(h);
    }
    return {source:'word-native',headings};
  }
  function renderRanges(block) {
    const text=block.text || '',cuts=new Set([0,text.length]);
    for(const key of ['italics','bolds','superscripts'])for(const [a,b] of block[key] || []){cuts.add(a);cuts.add(b);}
    const edges=[...cuts].sort((a,b)=>a-b);
    return edges.slice(0,-1).map((a,i)=>{
      const b=edges[i+1];let html=escapeHtml(text.slice(a,b));
      for(const [key,tag] of [['bolds','strong'],['italics','em'],['superscripts','sup']])if((block[key] || []).some(([s,e])=>s<=a&&e>=b))html=`<${tag}>${html}</${tag}>`;
      return html;
    }).join('');
  }

  function sliceParagraph(p,start,end) {
    while(start<end&&/\s/.test(p.text[start]))start++;
    while(end>start&&/\s/.test(p.text[end-1]))end--;
    const result={...p,text:p.text.slice(start,end),rawText:p.text.slice(start,end),listLabel:start===0?p.listLabel:null,fragmentStart:start};
    for(const key of ['italics','bolds','superscripts'])result[key]=(p[key] || []).flatMap(([a,b])=>a<end&&b>start?[[Math.max(a,start)-start,Math.min(b,end)-start]]:[]);
    for(const key of ['formatRuns','bookmarks','wordLinks'])result[key]=(p[key] || []).flatMap(r=>r.start<end&&r.end>=start?[{...r,start:Math.max(r.start,start)-start,end:Math.min(r.end,end)-start}]:[]);
    result.wordSourceRanges=(p.wordSourceRanges || []).flatMap(r=>{
      if(r.start>=end||r.end<=start)return[];
      const a=Math.max(start,r.start),b=Math.min(end,r.end),left=a-r.start,right=r.end-b;
      return [{...r,start:a-start,end:b-start,sourceStart:r.sourceStart+left,sourceEnd:r.sourceEnd-right,rawStart:r.rawStart+left,rawEnd:r.rawEnd-right,displayStart:r.displayStart==null?null:r.displayStart+left,displayEnd:r.displayEnd==null?null:r.displayEnd-right}];
    });
    result.html=renderRanges(result);return result;
  }

  function combineParagraphs(group) {
    const result={text:'',rawText:'',html:'',italics:[],bolds:[],superscripts:[],wordSourceRanges:[],formatRuns:[],wordLinks:[],bookmarks:[],sourceParagraphs:[],wordNumbering:group[0]?.listLabel?group[0].numbering:null,page:group[0]?.page || null,styleInfoAvailable:true,referenceBoundary:true};
    for(const p of group){
      if(!p.text)continue;
      if(result.text)result.text+=' ';
      if(p.listLabel)result.text+=p.listLabel+' ';
      const base=result.text.length;result.text+=p.text;
      for(const key of ['italics','bolds','superscripts'])for(const [a,b] of p[key] || [])result[key].push([a+base,b+base]);
      for(const key of ['wordSourceRanges','formatRuns','wordLinks','bookmarks'])for(const r of p[key] || [])result[key].push({...r,start:r.start+base,end:r.end+base});
      result.sourceParagraphs.push({paragraphID:p.paragraphID,paragraphIndex:p.paragraphIndex,fragmentStart:p.fragmentStart || 0,text:p.text,displayText:p.displayText,wordLayout:p.wordLayout,tablePath:p.tablePath,sectionID:p.sectionID,columns:p.columns});
    }
    result.rawText=result.text;result.html=renderRanges(result);return result;
  }

  function structure(imported,manualBounds) {
    const splitter=global.CitationReferenceSplitter;
    if(!splitter)throw new Error('参考文献拆分模块未加载。');
    // Split explicit wrapping breaks and confident text starts before locating
    // the bibliography. Automatic Word wrapping never creates a source break.
    const lines=imported.paragraphs.flatMap(p=>{
      if(!p.text)return[p];
      const breaks=(p.breaks || []).filter(b=>b.type==='textWrapping').map(b=>b.offset);
      const cuts=[...new Set([0,...breaks,...splitter.confirmedLineStartOffsets(p),p.text.length])].sort((a,b)=>a-b);
      return cuts.slice(0,-1).map((s,i)=>sliceParagraph(p,s,cuts[i+1])).filter(p=>p.text);
    });
    const sections=manualBounds?{...manualBounds,found:true,manual:true}:splitter.findDocumentSectionBounds(lines,p=>p.text);
    const documentStructure=sections.structure||splitter.analyzeDocumentStructure(lines,p=>p.text);
    if(sections.inferred){
      const layout=lines[sections.referenceStart]?.wordLayout;
      if(layout&&(layout.textIndent<0||/bibliograph|reference|参考/i.test(layout.styleName||''))){
        while(sections.referenceStart>0){
          const previous=lines[sections.referenceStart-1],w=previous.wordLayout;
          if(previous.text&&(!w||w.styleName!==layout.styleName||w.marginStart!==layout.marginStart||w.textIndent!==layout.textIndent||w.keepNext||w.outlineLevel!=null||splitter.isReferenceEndHeading(previous.text)))break;
          sections.referenceStart--;sections.headingIndex=sections.referenceStart;
        }
      }
    }
    if(sections.found&&!sections.manual&&!sections.referenceRegions?.length)for(let i=sections.referenceStart;i<sections.referenceEnd;i++){
      const p=lines[i],level=p.wordLayout?.outlineLevel;
      if(level!=null&&level>=0&&level<9&&p.text.length<120&&!splitter.isLikelyReferenceStart(p.text)){
        sections.referenceEnd=i;sections.appendixIndex=i;break;
      }
    }
    const regions=sections.found?(sections.referenceRegions||[sections]).map((r,i)=>i===0?{...r,headingIndex:sections.headingIndex,referenceStart:sections.referenceStart,referenceEnd:sections.referenceEnd,appendixIndex:sections.appendixIndex}:{...r}):[];
    const referenceIndexes=new Set(),headingIndexes=new Set();
    const roleAt=i=>documentStructure.roles[i]?.kind||'body';
    const metadataAt=i=>['citation-notice','author-biography','reference-note'].includes(roleAt(i));
    for(const r of regions){if(r.referenceStart>r.headingIndex)headingIndexes.add(r.headingIndex);for(let i=r.referenceStart;i<r.referenceEnd;i++)if(!metadataAt(i))referenceIndexes.add(i);for(const i of r.excludedHeadings||[])headingIndexes.add(i);}
    const bodyParts=lines.flatMap((p,i)=>referenceIndexes.has(i)||headingIndexes.has(i)?[]:[{...p,regionRole:roleAt(i),citationSearchEligible:!metadataAt(i)&&!['contents','line-number'].includes(roleAt(i)),referenceSearchEligible:!metadataAt(i)&&(!sections.found||i<(regions.at(-1)?.referenceEnd??lines.length))}])
      .filter(p=>p.text).map(p=>({...p,paragraphStart:true,referenceRegionConfirmed:sections.found}));
    // Textual reference candidates inside prose must not introduce paragraph
    // breaks into the body. Restore each original paragraph (or clipped part).
    const bodyBlocks=[];
    for(const part of bodyParts){
      const previous=bodyBlocks.at(-1);
      const end=(part.fragmentStart||0)+part.text.length;
      if(previous?.paragraphID===part.paragraphID&&previous.referenceSearchEligible===part.referenceSearchEligible&&previous.citationSearchEligible===part.citationSearchEligible&&previous.regionRole===part.regionRole){
        const original=imported.paragraphs[part.paragraphIndex];
        bodyBlocks[bodyBlocks.length-1]={...sliceParagraph(original,previous.fragmentStart||0,end),paragraphStart:true,referenceSearchEligible:part.referenceSearchEligible,citationSearchEligible:part.citationSearchEligible,regionRole:part.regionRole,referenceRegionConfirmed:sections.found};
      }else bodyBlocks.push(part);
    }
    const references=lines.filter((p,i)=>referenceIndexes.has(i)&&!headingIndexes.has(i));
    const excluded=references.filter(p=>/^\s*(?:word\s*count|words\s*:|page\s*count|pages\s*:|character\s*count|characters\s*:)/i.test(p.text));
    const referenceLines=references.filter(p=>!excluded.includes(p));
    const body=bodyBlocks.map(p=>p.text).join('\n\n');
    const authorYearIndex=global.CitationTokens?.authorYearIndex(bodyBlocks.map(p=>p.citationSearchEligible===false?' '.repeat(p.text.length):p.text).join('\n\n'));
    const referenceBlocks=[],decisions=[];
    for(const region of regions){
      const selected=lines.slice(region.referenceStart,region.referenceEnd).filter(p=>referenceLines.includes(p));
      const analysis=splitter.analyzeWordReferenceBoundaries(selected,{body,authorYearIndex}),base=referenceBlocks.length;
      referenceBlocks.push(...analysis.groups.map(group=>({...combineParagraphs(group),referenceSectionID:region.sectionID||null})));
      for(const boundary of analysis.boundaries.filter(b=>b.status==='uncertain')){const i=analysis.groups.findIndex(g=>g.includes(selected[boundary.index]));if(i>=0)(referenceBlocks[base+i].boundaryCandidates ||=[]).push(boundary);}
      decisions.push(...analysis.lineDecisions.map(d=>({...d,sectionID:region.sectionID||null})));
    }
    const anchors=new Map();
    referenceBlocks.forEach((block,index)=>(block.bookmarks || []).forEach(b=>{if(b.name){const found=anchors.get(b.name) || [];found.push(index);anchors.set(b.name,found);}}));
    for(const p of bodyBlocks)p.wordLinks=(p.wordLinks || []).map(l=>({...l,referenceIndexes:[...new Set(anchors.get(l.anchor) || [])]}));
    return {partitionFormat:'word',partitionLines:lines,partitionParagraphs:imported.paragraphs,body,references:referenceBlocks.map(p=>p.text).join('\n\n'),text:imported.paragraphs.map(p=>p.text).join('\n'),bodyBlocks,referenceBlocks,sectionBounds:sections,referenceRegions:regions,documentStructure,nativeOutline:imported.nativeOutline||nativeOutline(imported.paragraphs),referenceLineDecisions:decisions,footnoteCount:imported.footnoteCount,hasPageInfo:imported.hasPageInfo,styleInfoAvailable:true,excludedMetadataCount:excluded.length};
  }

  async function parse(file) {
    if (!/\.docx$/i.test(file?.name || '')) throw new Error('目前仅支持 .docx；请先把旧版 .doc 转换为 .docx。');
    if (!global.docx?.parseAsync) throw new Error('Word 解析模块未加载。');
    try {
      return paragraphsFromDocument(await global.docx.parseAsync(file));
    } catch (error) {
      if (error?.message?.includes('未在 Word 文件中找到正文')) throw error;
      throw new Error('无法解析 DOCX 文件：' + (error?.message || error));
    }
  }

  global.CitationDocxImporter = Object.freeze({ parse, structure, renderRanges, sliceParagraph, combineParagraphs, fromDocument:paragraphsFromDocument });
})(window);
