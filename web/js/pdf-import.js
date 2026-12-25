(function (global) {
  'use strict';

  // Legacy CJK PDFs can refer to Adobe CMaps instead of embedding their maps.
  // Keep import and preview on the same local resources, including offline use.
  function documentOptions(data, options = {}) {
    return {
      ...options,
      data,
      cMapUrl: new URL('./vendor/pdfjs/cmaps/', document.baseURI).href,
      cMapPacked: true,
      useSystemFonts: true
    };
  }

  let pdfjsPromise;
  function loadPdfJs() {
    if (!pdfjsPromise) {
      pdfjsPromise = import('../vendor/pdfjs/pdf.mjs?v=20260912-pdf-reader1').then(pdfjs => {
        pdfjs.GlobalWorkerOptions.workerSrc = new URL('./vendor/pdfjs/pdf.worker.mjs?v=20260912-pdf-reader1', document.baseURI).href;
        return pdfjs;
      });
    }
    return pdfjsPromise;
  }

  function supportsReadableStreamAsyncIteration() {
    const asyncIterator = typeof Symbol !== 'undefined' && Symbol.asyncIterator;
    return typeof global.ReadableStream !== 'undefined' && !!asyncIterator && typeof global.ReadableStream.prototype?.[asyncIterator] === 'function';
  }

  async function readTextContentFromReader(page, params = {}) {
    const readableStream = page.streamTextContent(params);
    if (!readableStream || typeof readableStream.getReader !== 'function') {
      throw new Error('当前浏览器不支持 PDF 文本流读取');
    }
    const reader = readableStream.getReader();
    const textContent = {
      items: [],
      styles: Object.create(null),
      lang: null
    };
    let completed = false;
    try {
      while (true) {
        const { value, done } = await reader.read();
        if (done) break;
        if (!value) continue;
        textContent.lang ??= value.lang;
        Object.assign(textContent.styles, value.styles);
        textContent.items.push(...(value.items || []));
      }
      completed = true;
      return textContent;
    } finally {
      if (!completed && typeof reader.cancel === 'function') {
        try { await reader.cancel(); } catch (_) {}
      }
      if (typeof reader.releaseLock === 'function') reader.releaseLock();
    }
  }

  async function getTextContentCompat(page, params = {}) {
    if (supportsReadableStreamAsyncIteration()) return page.getTextContent(params);
    return readTextContentFromReader(page, params);
  }

  const esc = value => String(value || '').replace(/[&<>"']/g, char => ({
    '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'
  })[char]);

  function cleanText(value) {
    return String(value || '').replace(/\u0000/g, '').replace(/\s+/g, ' ').trim();
  }

  // Some publisher PDFs map the encoded capital glyph (Y, C, etc.) to its
  // lowercase Unicode letter. Recover case from the font's explicit glyph
  // encoding, never from a surname/title dictionary. Align the complete
  // non-space glyph stream for each font before changing any text item;
  // reordered, hidden or otherwise unmatched text stays untouched.
  function restoreEncodedCase(page, content, operators, ops) {
    const streams = new Map(), stack = [];
    let fontName = null;
    for (let i = 0; i < operators.fnArray.length; i++) {
      const op = operators.fnArray[i], args = operators.argsArray[i];
      if (op === ops.save) stack.push(fontName);
      else if (op === ops.restore) fontName = stack.pop() || null;
      else if (op === ops.setFont) fontName = args[0];
      else if (op === ops.showText && fontName) {
        let font;
        try { font = page.commonObjs.get(fontName); } catch (_) { continue; }
        if (font.composite || font.isType3Font || !font.defaultEncoding) continue;
        if (!streams.has(fontName)) streams.set(fontName, { original: '', restored: '' });
        const stream = streams.get(fontName);
        for (const glyph of args[0]) {
          if (!glyph || typeof glyph.unicode !== 'string') continue;
          const original = glyph.unicode;
          const encoded = font.differences?.[glyph.originalCharCode] ?? font.defaultEncoding[glyph.originalCharCode];
          const restored = /^[A-Za-z]$/.test(encoded) && original.length === 1 && original.toLowerCase() === encoded.toLowerCase() ? encoded : original;
          stream.original += original.replace(/\s/g, '');
          stream.restored += restored.replace(/\s/g, '');
        }
      }
    }
    for (const [name, stream] of streams) {
      if (stream.original === stream.restored) continue;
      const items = content.items.filter(item => item.fontName === name && typeof item.str === 'string');
      if (items.map(item => item.str).join('').replace(/\s/g, '') !== stream.original) continue;
      let cursor = 0;
      for (const item of items) item.str = item.str.replace(/\S/g, () => stream.restored[cursor++]);
    }
    return content;
  }

  // PDF glyph advances are evidence for boundaries inside a text item. Align
  // the complete per-font Unicode stream first; reordered/bidi text, vertical
  // fonts and partial ligatures never acquire invented character positions.
  function attachGlyphMetrics(page,content,operators,ops){
    const streams=new Map(),stack=[];
    let state={font:null,size:0,char:0,word:0},run=0;
    for(let i=0;i<(operators?.fnArray.length||0);i++){
      const op=operators.fnArray[i],args=operators.argsArray[i]||[];
      if(op===ops.save){stack.push({...state});continue;}
      if(op===ops.restore){state=stack.pop()||{font:null,size:0,char:0,word:0};continue;}
      if(op===ops.setFont){state.font=args[0];state.size=Number(args[1]);continue;}
      if(op===ops.setCharSpacing){state.char=Number(args[0])||0;continue;}
      if(op===ops.setWordSpacing){state.word=Number(args[0])||0;continue;}
      if(op!==ops.showText||!state.font||!(state.size>0))continue;
      let font;try{font=page.commonObjs.get(state.font);}catch(_){continue;}
      if(!font||font.vertical||font.isType3Font||font.isInvalidPDFjsFont)continue;
      const factor=Number(font.fontMatrix?.[0])||.001;
      if(!(factor>0))continue;
      if(!streams.has(state.font))streams.set(state.font,{text:'',glyphs:[]});
      const stream=streams.get(state.font),id=++run;let x=0;
      for(const glyph of args[0]||[]){
        if(typeof glyph==='number'){x-=glyph*state.size/1000;continue;}
        if(typeof glyph?.unicode!=='string'||!Number.isFinite(glyph.width))continue;
        let raw=glyph.unicode;
        const encoded=font.differences?.[glyph.originalCharCode]??font.defaultEncoding?.[glyph.originalCharCode];
        if(!font.composite&&/^[A-Za-z]$/.test(encoded||'')&&raw.length===1&&raw.toLowerCase()===encoded.toLowerCase())raw=encoded;
        const start=x;x+=glyph.width*factor*state.size+state.char+(glyph.isSpace?state.word:0);
        const text=raw.replace(/\s/g,'');if(!text)continue;
        stream.glyphs.push({from:stream.text.length,to:stream.text.length+text.length,text,start,end:x,run:id,size:state.size});stream.text+=text;
      }
    }
    for(const [name,stream]of streams){
      const items=content.items.filter(item=>item.fontName===name&&typeof item.str==='string');
      if(items.map(item=>item.str).join('').replace(/\s/g,'')!==stream.text)continue;
      let cursor=0,index=0;
      for(const item of items){
        const length=item.str.replace(/\s/g,'').length,from=cursor;cursor+=length;
        while(index<stream.glyphs.length&&stream.glyphs[index].to<=from)index++;
        const glyphs=[];let at=index;
        while(at<stream.glyphs.length&&stream.glyphs[at].from<cursor)glyphs.push(stream.glyphs[at++]);
        if(!length||!glyphs.length||glyphs[0].from!==from||glyphs.at(-1).to!==cursor||glyphs.some(g=>g.run!==glyphs[0].run))continue;
        const t=item.transform||[],scale=Math.hypot(t[0]||0,t[1]||0)/glyphs[0].size;
        if(!(scale>0)||Math.abs(t[1]||0)>Math.abs(t[0]||0)*.01||t[0]<=0||item.dir==='rtl')continue;
        const left=glyphs[0].start,total=glyphs.at(-1).end-left,width=Number(item.width);
        if(!(total>0)||!(width>0)||Math.abs(total*scale-width)>Math.max(.35,width*.015))continue;
        const offsets=Array(item.str.length+1).fill(null),positions=[];
        for(let p=0;p<item.str.length;p++)if(!/\s/.test(item.str[p]))positions.push(p);
        let valid=true;
        for(const glyph of glyphs){
          const start=positions[glyph.from-from],end=positions[glyph.to-from-1]+1;
          const a=(glyph.start-left)*width/total,b=(glyph.end-left)*width/total;
          if(!Number.isFinite(start)||!Number.isFinite(end)||a<-.1||b<a||b>width+.1){valid=false;break;}
          offsets[start]=a;offsets[end]=b;
        }
        if(!valid)continue;
        // Combining sequences and surrogate pairs are indivisible even when
        // separate PDF glyphs happen to expose an interior UTF-16 boundary.
        for(let p=1;p<item.str.length;p++)if(/^\p{M}/u.test(item.str.slice(p))||/[\uDC00-\uDFFF]/.test(item.str[p])&&/[\uD800-\uDBFF]/.test(item.str[p-1]))offsets[p]=null;
        if(!/^\s/.test(item.str))offsets[0]=0;
        if(!/\s$/.test(item.str))offsets[item.str.length]=width;
        item.glyphOffsets=offsets;
      }
    }
    return content;
  }

  function sourceRangeSpans(line,start,end,{requirePrecise=false}={}){
    return (line.sourceSpans||[]).flatMap(span=>{
      const from=Math.max(span.start,start),to=Math.min(span.end,end);if(to<=from)return [];
      if(from===span.start&&to===span.end)return [{...span}];
      const a=from-span.start,b=to-span.start,offsets=span.glyphOffsets;
      const measured=Array.isArray(offsets)&&Number.isFinite(offsets[a])&&Number.isFinite(offsets[b]);
      if(requirePrecise&&!measured)return [];
      const length=span.end-span.start,x=measured?offsets[a]:span.width*a/length,right=measured?offsets[b]:span.width*b/length;
      if(!(right>=x))return [];
      return [{...span,start:from,end:to,x:span.x+x,width:right-x,
        itemRect:span.itemRect||[span.x,span.y,span.width,span.height],geometrySource:measured?'pdf-glyph-advances':'character-ratio-estimate',
        ...(measured?{glyphOffsets:offsets.slice(a,b+1).map(v=>Number.isFinite(v)?v-x:null)}:{glyphOffsets:undefined})}];
    });
  }

  function resolvePageNumber(value, labels, pageCount) {
    const query = String(value || '').trim();
    if (!query) return null;
    const labelsIndex = (labels || []).findIndex(label => String(label || '').trim().toLowerCase() === query.toLowerCase());
    if (labelsIndex >= 0 && labelsIndex < pageCount) return labelsIndex + 1;
    if (/^\d+$/.test(query)) {
      const number = Number(query);
      if (number >= 1 && number <= pageCount) return number;
    }
    return null;
  }

  function fontInfo(page, item, styles) {
    let font = null;
    try {
      if (page.commonObjs && page.commonObjs.has(item.fontName)) font = page.commonObjs.get(item.fontName);
    } catch (_) {}
    // Generic fallbacks and PDF.js loaded IDs describe rendering, not the
    // original face's style. A false/missing italic flag is not roman evidence.
    const names = [font?.name || styles?.[item.fontName]?.fontFamily].filter(Boolean).join(' ');
    // Publishers also use abbreviated style suffixes: MyriadPro-It, AdvOT.I,
    // AdvOT.BI, with optional subset/encoding suffixes such as +fb or +20.
    const baseName = names.replace(/^[A-Z]{6}\+/, '').replace(/(?:\+[0-9a-f]{2,})+$/i, '');
    const italic = font?.italic === true || /(?:italic|oblique)/i.test(names) || /[.,_-](?:I|BI|(?:bold|semibold|demibold)?It)$/i.test(baseName);
    const roman = /[.,_-](?:regular|roman|upright|normal|R|B|bold|semibold|demibold)$/i.test(baseName) ||
      /^(?:Helvetica|Courier|ArialMT|TimesNewRomanPSMT|CourierNewPSMT)$/i.test(baseName);
    const [a, b, c, d] = item.transform || [1, 0, 0, 1];
    const axes = Math.hypot(a, b) * Math.hypot(c, d);
    // Rotation alone preserves orthogonality. Sheared roman text may be
    // synthetic italics, so defer to the original page instead of calling it roman.
    const sheared = axes > 0 && Math.abs((a * c + b * d) / axes) > 0.05;
    const untrustedFace = font?.isType3Font || font?.isInvalidPDFjsFont;
    const italicState = untrustedFace ? 'unknown' : italic ? 'italic' : roman && !sheared ? 'roman' : 'unknown';
    return {
      italic: italicState === 'italic',
      italicState,
      bold: !!font?.bold || /(?:bold|semibold|demibold)/i.test(names) || /[.,_-]B(?:I)?$/i.test(baseName),
      styleInfoAvailable: italicState !== 'unknown',
      fontName: font?.name || styles?.[item.fontName]?.fontFamily || item.fontName || ''
    };
  }

  function makeLine(pageNumber, pageLabel, pageWidth, pageHeight, seed) {
    return {
      page: pageNumber,
      pageLabel,
      pageWidth,
      pageHeight,
      y: seed.y,
      height: seed.height,
      rotated: seed.rotated,
      lastX: seed.x,
      lastEndX: seed.x,
      text: '',
      html: '',
      italics: [],
      italicStyleRanges: [],
      bolds: [],
      superscripts: [],
      readingRow:seed.readingRow,
      readingColumn:seed.readingColumn,
      ...(seed.manuscriptLineNumber?{manuscriptLineNumber:seed.manuscriptLineNumber}:{}),
      ...(seed.tableCell?{tableCell:{...seed.tableCell,id:pageNumber+':'+seed.tableCell.id}}:{}),
      styleInfoAvailable: true,
      sourceSpans: []
    };
  }

  function appendItem(line, token) {
    const previous = line.text.slice(-1);
    const incoming = token.text.charAt(0);
    const gap = token.x - line.lastEndX;
    const em = Math.max(1, token.height || line.height || 10);
    // Spacing belongs to the PDF geometry layer, before textual name parsing.
    // Learn tracking versus word gaps per face when there are two supported
    // populations; punctuation/combining marks have their own attachment rules.
    const attached = /^\p{M}/u.test(incoming) ||
      /[\p{Script=Han}\p{Script=Hiragana}\p{Script=Katakana}]/u.test(previous+incoming)&&gap<em*.6 ||
      /[)\]）,，。.;；:：!?！？\-‐‑]/u.test(incoming)&&gap<em*.35 ||
      /[’']/u.test(incoming)&&/\p{L}/u.test(previous)&&gap<em*.35 ||
      /[(\[（’'\-‐‑]/u.test(previous)&&gap<em*.35;
    const needsSpace = line.text && !/\s/.test(previous) && !/\s/.test(incoming) && !attached && gap > em * (token.wordGap ?? .16);
    if (needsSpace) {
      line.text += ' ';
      line.html += ' ';
    }
    const start = line.text.length;
    line.text += token.text;
    if(token.superscript)line.superscripts.push([start,line.text.length]);
    let html = esc(token.text);
    if (token.bold) html = '<strong>' + html + '</strong>';
    if (token.italic) html = '<em>' + html + '</em>';
    line.html += html;
    const end = line.text.length;
    if (token.italic) line.italics.push([start, end]);
    line.italicStyleRanges.push([start, end, token.italicState]);
    if (token.bold) line.bolds.push([start, end]);
    line.styleInfoAvailable = line.styleInfoAvailable && token.styleInfoAvailable;
    line.sourceSpans.push({
      start,
      end,
      page: token.page,
      pageLabel: token.pageLabel,
      x: token.x,
      y: token.y - token.height * 0.24,
      width: Math.max(token.width, token.height * 0.12),
      height: Math.max(token.height, 1),
      fontName: token.fontName, italicState: token.italicState, bold: token.bold
      ,...(token.glyphOffsets?{glyphOffsets:token.glyphOffsets,geometrySource:'pdf-glyph-advances'}:{})
      ,originalItemIndexes:token.originalItemIndexes||[]
    });
    line.lastX = token.x;
    line.lastEndX = token.x + token.width;
    line.height = Math.max(line.height, token.height);
  }

  const median = values => {const sorted=values.filter(Number.isFinite).sort((a,b)=>a-b);return sorted.length?sorted[Math.floor(sorted.length/2)]:0;};
  function spacingProfiles(items){
    const byFont=new Map();
    for(let i=1;i<items.length;i++){
      const a=items[i-1],b=items[i],h=Math.max(a.height||0,b.height||0,1);
      if(a.fontName!==b.fontName||a.readingRow!==b.readingRow||!/\p{L}$/u.test(a.str)||!/^\p{L}/u.test(b.str))continue;
      const gap=(b.transform[4]-a.transform[4]-(a.width||0))/h;
      if(gap<0||gap>.9)continue;
      if(!byFont.has(a.fontName))byFont.set(a.fontName,[]);byFont.get(a.fontName).push(gap);
    }
    const profiles=new Map();
    for(const [font,gaps]of byFont){
      const sorted=gaps.sort((a,b)=>a-b);let best=null;
      for(let cut=2;cut<=sorted.length-2;cut++){
        const low=median(sorted.slice(0,cut)),high=median(sorted.slice(cut));
        if(high<Math.max(.18,low*2.5)||high-low<.12)continue;
        const score=sorted[cut]-sorted[cut-1];
        if(!best||score>best.score)best={score,threshold:(sorted[cut-1]+sorted[cut])/2};
      }
      if(best)profiles.set(font,best.threshold);
    }
    return profiles;
  }

  // Word ranges point to retained items, never fabricated character boxes.
  // Normalization is a comparison view; raw text and UTF-16 offsets survive.
  function geometryTokens(line){
    return Array.from(line.text.matchAll(/[\p{L}\p{M}]+(?:['’‐‑-][\p{L}\p{M}]+)*|\p{N}+(?:[.,]\p{N}+)*|[^\s]/gu),m=>({
      raw:m[0],normalized:m[0].normalize('NFC'),range:[m.index,m.index+m[0].length],
      fragments:(line.sourceSpans||[]).filter(s=>s.start<m.index+m[0].length&&s.end>m.index).map(s=>({...s,range:[Math.max(s.start,m.index),Math.min(s.end,m.index+m[0].length)]}))
    }));
  }

  // Reconstruct physical rows before interpreting PDF object order. A gutter
  // needs repeated two-sided evidence. Wide rows are barriers separating local
  // column runs, so a spanning heading never moves behind the right column.
  function readingOrderItems(items,pageWidth,cells=[]){
    const rows=[],duplicates=new Map();
    for(let index=0;index<items.length;index++){
      const item=items[index];if(typeof item?.str!=='string'||!item.str.trim())continue;
      const t=item.transform||[1,0,0,1,0,0],x=Number(t[4])||0,y=Number(t[5])||0,h=Math.max(1,Math.abs(item.height)||Math.hypot(t[2],t[3])||10);
      const rotated=Math.abs(t[1])>Math.hypot(t[0],t[1])*.1;
      const key=JSON.stringify([item.str,...t.map(n=>Math.round(n*100)/100),Math.round((item.width||0)*100)]),same=duplicates.get(key);
      if(same){same.originalItemIndexes.push(index);continue;}
      const cell=!rotated&&cells.find(c=>x>=c.x-1&&x+(item.width||0)<=c.right+1&&y>=c.bottom-1&&y<=c.top+1);
      const token={...item,originalItemIndexes:[index],_x:x,_y:y,_h:h,_rotated:rotated};duplicates.set(key,token);
      let row=rows.findLast(r=>r.rotated===rotated&&r.tableCell?.id===cell?.id&&Math.abs(r.y-y)<=Math.min(r.height,h)*.38);
      if(!row)rows.push(row={y,height:h,rotated,tokens:[],...(cell?{table:true,tableCell:cell}:{})});row.tokens.push(token);row.height=Math.max(row.height,h);
      // A leading raised footnote marker must not anchor the whole row to its
      // small, higher baseline. Otherwise the later normal-size words form a
      // false column and can strand an author's continuation behind other notes.
      const baselines=row.tokens.filter(t=>t._h>=row.height*.9).map(t=>t._y).sort((a,b)=>a-b);
      row.y=baselines[Math.floor(baselines.length/2)];
    }
    rows.sort((a,b)=>b.y-a.y||Math.min(...a.tokens.map(t=>t._x))-Math.min(...b.tokens.map(t=>t._x)));
    for(let i=rows.length-1;i>=0;i--){
      const row=rows[i],neighbor=rows.find(r=>r!==row&&r.rotated===row.rotated&&r.tableCell?.id===row.tableCell?.id&&row.tokens.every(t=>r.tokens.some(n=>t._h<n._h*.85&&t._y>n._y+n._h*.12&&t._y<n._y+n._h&&t._x>=n._x-n._h&&t._x<=n._x+(n.width||0)+n._h)));
      if(neighbor){neighbor.tokens.push(...row.tokens);rows.splice(i,1);}
    }
    for(const row of rows)row.tokens.sort((a,b)=>a._x-b._x||a.originalItemIndexes[0]-b.originalItemIndexes[0]);
    // Keep compact numeric tables in row order, even when their aligned cells
    // provide stronger vertical whitespace than the prose columns around them.
    const numeric=row=>(row.tokens.map(t=>t.str).join(' ').match(/(?:^|\s)[-−]?\d*\.?\d+(?=\s|$)/g)||[]).length>=2;
    for(let i=0;i<rows.length;i++){
      if(!/^(?:table|表)\s*(?:[A-Z]?\d+|[IVX]+)[.:：\s]/iu.test(rows[i].tokens.map(t=>t.str).join(' ')))continue;
      const run=[];
      for(let j=i+1;j<Math.min(rows.length,i+50);j++){
        const text=rows[j].tokens.map(t=>t.str).join(' ');
        if(text.length<180&&(numeric(rows[j])||/^(?:[A-Z]\d+\s+){2,}/.test(text)))run.push(rows[j]);
        else break;
      }
      if(run.filter(numeric).length>=3){rows[i].table=true;for(const row of run)row.table=true;}
    }
    // Separate a corroborated margin sequence before column detection. Keep
    // each original number as its own source row beside the associated prose.
    const numberCandidates=[];
    for(const row of rows){
      if(row.table||row.tableCell||row.rotated)continue;
      const marker=row.tokens[0];
      if(!/^\d{1,5}$/.test(marker.str.trim())||marker._x>=pageWidth*.12||(marker.width||0)>marker._h*3)continue;
      const body=row.tokens.slice(1).filter(t=>t._x>=marker._x+(marker.width||0)+marker._h*.6);
      if(!body.length)continue;
      const height=median(body.map(t=>t._h)),text=body.map(t=>t.str).join(' ');
      if(text.length<4||!/[\p{L}]/u.test(text)||marker._x>=pageWidth*.05&&marker._h>height*.85)continue;
      if(global.CitationReferenceSplitter?.isLikelyReferenceStart(text))continue;
      numberCandidates.push({row,marker,anchor:body[0],value:Number(marker.str),prose:text.length>=24||(text.match(/\p{Script=Han}/gu)||[]).length>=12});
    }
    const numberRows=new Map(),numberGroups=[];
    for(const candidate of numberCandidates){
      let group=numberGroups.find(g=>Math.abs(g[0].marker._x-candidate.marker._x)<=candidate.marker._h*.5);
      if(!group)numberGroups.push(group=[]);group.push(candidate);
    }
    for(const group of numberGroups){
      group.sort((a,b)=>b.marker._y-a.marker._y);
      const consecutive=group.slice(1).filter((c,i)=>c.value===group[i].value+1).length;
      const gaps=group.slice(1).map((c,i)=>group[i].marker._y-c.marker._y),gap=median(gaps);
      if(group.length<5||group.filter(c=>c.prose).length<group.length*.6||consecutive<(group.length-1)*.8||!gap||gaps.some(g=>g<gap*.65||g>gap*1.5))continue;
      for(const {row,marker,anchor,value}of group){
        row.tokens=row.tokens.filter(t=>t!==marker);
        numberRows.set(anchor,{y:marker._y,height:marker._h,tokens:[marker],manuscriptLineNumber:{value,evidence:['consecutive-margin-sequence','separate-prose-run']}});
      }
    }
    function crossesCut(row,cut){
      if(row.tokens.some(t=>t._x+1<cut&&t._x+(t.width||0)-1>cut))return true;
      const left=row.tokens.filter(t=>t._x<cut).at(-1),right=row.tokens.find(t=>t._x>=cut);
      // Narrow table cells can almost touch too. Stop a gutter on ordinary
      // word spaces only when the whole row has independent prose evidence:
      // a leading raised footnote marker, or dense full-sentence text. A
      // table's short categorical cells keep their own column reading order.
      const first=row.tokens[0],normal=row.tokens.filter(t=>t._h>=row.height*.9),baseline=normal.map(t=>t._y).sort((a,b)=>a-b)[Math.floor(normal.length/2)];
      const marker=first._h<row.height*.85&&first._y>baseline+row.height*.12&&/^[\p{L}\d*†‡]{1,3}$/u.test(first.str);
      const width=Math.max(...row.tokens.map(t=>t._x+(t.width||0)))-first._x;
      const density=row.tokens.reduce((n,t)=>n+(t.width||0),0)/Math.max(1,width),text=row.tokens.map(t=>t.str).join(' ');
      const prose=density>.8&&text.length>=50&&/[.!?。！？]\s*$/.test(text);
      return Boolean((marker||prose)&&left&&right&&right._x-left._x-(left.width||0)<=Math.max(8,row.height));
    }
    function gutter(region){
      const usable=region.filter(r=>!r.rotated&&!r.table),all=usable.flatMap(r=>r.tokens);
      if(usable.length<3||!all.length)return null;
      const left=Math.min(...all.map(t=>t._x)),right=Math.max(...all.map(t=>t._x+(t.width||0))),width=right-left,gaps=[];
      for(const row of usable)for(let i=1;i<row.tokens.length;i++){
        const a=row.tokens[i-1]._x+(row.tokens[i-1].width||0),b=row.tokens[i]._x;
        if(b-a>Math.max(8,row.height)&&a>left+width*.12&&b<right-width*.12)gaps.push({a,b});
      }
      let best=null;
      for(const candidate of gaps.flatMap(g=>[(g.a+g.b)/2,g.a+1,g.b-1])){
        const support=usable.filter(row=>row.tokens.some(t=>t._x+(t.width||0)<candidate)&&row.tokens.some(t=>t._x>candidate)&&!crossesCut(row,candidate)).length;
        const crossing=usable.filter(row=>crossesCut(row,candidate)).length;
        const score=support-crossing*3;
        if(support>=3&&crossing<=Math.max(1,support*.2)&&(!best||score>best.score))best={cut:candidate,score,support};
      }
      return best;
    }
    const limit=Math.ceil(Math.log2(rows.length+1))*2+2;
    function columnRows(region){
      // Rebuild from source items, rather than only joining coarse rows. The
      // column's own sizes can now separate small caption lines that a larger
      // neighboring column caused the first pass to blend. Seed normal-sized
      // runs first so raised markers cannot determine their baselines.
      const result=[],pending=[];
      const flush=()=>{
        const local=[];
        for(const token of pending.sort((a,b)=>b._h-a._h||b._y-a._y||a._x-b._x)){
          const candidates=local.filter(r=>Math.abs(r.y-token._y)<=Math.min(r.height,token._h)*.22||
            token._h<r.height*.85&&/^(?:[\p{L}*∗⁎†‡]{1,3}|\d{1,3}(?:[,，;；–—-]\d{1,3})*)$/u.test(token.str.trim())&&token._y>r.y+r.height*.12&&token._y<r.y+r.height&&r.tokens.some(t=>token._x>=t._x-token._h&&token._x<=t._x+(t.width||0)+token._h));
          const target=candidates.sort((a,b)=>Math.abs(a.y-token._y)-Math.abs(b.y-token._y))[0];
          if(target){target.tokens.push(token);target.y=median(target.tokens.filter(t=>t._h>=target.height*.9).map(t=>t._y));}
          else local.push({y:token._y,height:token._h,rotated:false,column:region[0]?.column,tokens:[token]});
        }
        for(const row of local)row.tokens.sort((a,b)=>a._x-b._x||a.originalItemIndexes[0]-b.originalItemIndexes[0]);
        result.push(...local.sort((a,b)=>b.y-a.y||a.tokens[0]._x-b.tokens[0]._x));pending.length=0;
      };
      for(const row of region){if(row.table||row.tableCell||row.rotated){flush();result.push(row);}else pending.push(...row.tokens);}flush();
      return result;
    }
    function partition(region,depth=0,path=[]){
      if(region.length<3||depth>=limit)return columnRows(region);
      const split=gutter(region);
      if(!split){
        // A single-column introduction may share a page with a two-column
        // bibliography. A substantial horizontal gap can expose a local band;
        // recurse through the bands so a local column region can be exposed even
        // when full-width text exists both above and below it. Bands with no
        // column evidence keep their original row order.
        const height=region.map(r=>r.height).sort((a,b)=>a-b)[Math.floor(region.length/2)];
        const cuts=region.slice(1).map((r,i)=>({index:i+1,gap:region[i].y-r.y})).filter(c=>c.index>=3&&region.length-c.index>=3&&c.gap>height*1.8).sort((a,b)=>b.gap-a.gap);
        const cut=cuts[0];
        return cut?[...partition(region.slice(0,cut.index),depth+1,path),...partition(region.slice(cut.index),depth+1,path)]:columnRows(region);
      }
      const ordered=[],cut=split.cut;
      const flush=run=>{
        if(!run.length)return;
        for(const side of [0,1]){
          const selected=run.map(row=>({...row,tokens:row.tokens.filter(t=>side===0?t._x<cut:t._x>=cut),column:[...path,side].join('.')})).filter(row=>row.tokens.length);
          ordered.push(...partition(columnRows(selected),depth+1,[...path,side]));
        }
      };
      let run=[];
      for(const row of region){
        const spans=crossesCut(row,cut);
        if(spans||row.rotated||row.table){flush(run);run=[];ordered.push(row);}else run.push(row);
      }
      flush(run);return ordered;
    }
    const ordered=[],run=[];
    const flushCells=()=>{
      const groups=new Map();
      for(const row of run){const key=row.tableCell?.id||'rotated';if(!groups.has(key))groups.set(key,[]);groups.get(key).push(row);}
      const grouped=[...groups.values()].sort((a,b)=>(b[0].tableCell?.top??-Infinity)-(a[0].tableCell?.top??-Infinity)||(a[0].tableCell?.x??0)-(b[0].tableCell?.x??0));
      for(const group of grouped)ordered.push(...group.sort((a,b)=>b.y-a.y));run.length=0;
    };
    for(const row of partition(rows)){if(row.tableCell||row.rotated&&run.length)run.push(row);else{flushCells();ordered.push(row);}}flushCells();
    const withNumbers=ordered.flatMap(row=>[...row.tokens.filter(t=>numberRows.has(t)).map(t=>numberRows.get(t)),row]);
    return withNumbers.flatMap((row,rowIndex)=>row.tokens.map((item,index)=>{
      const {_x,_y,_h,_rotated,...value}=item;
      return {...value,hasEOL:index===row.tokens.length-1,readingRow:rowIndex,readingColumn:row.column??null,...(row.manuscriptLineNumber?{manuscriptLineNumber:row.manuscriptLineNumber}:{}),...(row.tableCell?{tableCell:row.tableCell}:{})};
    }));
  }

  // Painted rectangular cells provide independent layout evidence. Ignore
  // clipping boxes and isolated panels: require repeated rows AND columns.
  function paintedTableCells(operators,ops,pageWidth){
    const rectangles=new Map(),stack=[];let matrix=[1,0,0,1,0,0];
    const point=(x,y)=>[matrix[0]*x+matrix[2]*y+matrix[4],matrix[1]*x+matrix[3]*y+matrix[5]];
    for(let i=0;i<(operators?.fnArray.length||0);i++){
      const op=operators.fnArray[i],args=operators.argsArray[i];
      if(op===ops.save){stack.push(matrix.slice());continue;}if(op===ops.restore){matrix=stack.pop()||[1,0,0,1,0,0];continue;}
      if(op===ops.transform){const [a,b,c,d,e,f]=matrix,[g,h,j,k,l,m]=args;matrix=[a*g+c*h,b*g+d*h,a*j+c*k,b*j+d*k,a*l+c*m+e,b*l+d*m+f];continue;}
      if(op!==ops.constructPath||![ops.fill,ops.eoFill,ops.fillStroke,ops.eoFillStroke].includes(args?.[0]))continue;
      const path=args[1]?.[0];if(!path||path.length!==13||path[0]!==0||path[3]!==1||path[6]!==1||path[9]!==1||path[12]!==4)continue;
      const points=[point(path[1],path[2]),point(path[4],path[5]),point(path[7],path[8]),point(path[10],path[11])];
      if(points.some((p,j)=>{const q=points[(j+1)%4];return Math.abs(p[0]-q[0])>.1&&Math.abs(p[1]-q[1])>.1;}))continue;
      const x=Math.min(...points.map(p=>p[0])),right=Math.max(...points.map(p=>p[0])),bottom=Math.min(...points.map(p=>p[1])),top=Math.max(...points.map(p=>p[1]));
      if(right-x<pageWidth*.04||right-x>pageWidth*.85||top-bottom<24)continue;
      const id=[x,bottom,right,top].map(v=>Math.round(v*10)/10).join(':');rectangles.set(id,{id,x,right,bottom,top});
    }
    const candidates=[...rectangles.values()];
    return candidates.filter(c=>candidates.filter(other=>Math.abs(c.x-other.x)<1&&Math.abs(c.right-other.right)<1).length>=3&&candidates.some(other=>Math.abs(c.top-other.top)<1&&Math.abs(c.bottom-other.bottom)<1&&(Math.abs(c.right-other.x)<1||Math.abs(other.right-c.x)<1)));
  }

  function pageLines(page, pageNumber, pageLabel, textContent, annotations = [],cells=[]) {
    const viewport = page.getViewport({ scale: 1 });
    const lines = [];
    let current = null;
    const flush = () => {
      if (!current) return;
      const leading = current.text.length - current.text.trimStart().length;
      const end = current.text.trimEnd().length;
      const clip = ranges => ranges.map(([s, e, ...rest]) => [Math.max(s, leading) - leading, Math.min(e, end) - leading, ...rest]).filter(([s, e]) => e > s);
      current.italics = clip(current.italics);
      current.italicStyleRanges = clip(current.italicStyleRanges);
      current.bolds = clip(current.bolds);
      current.superscripts = clip(current.superscripts);
      current.sourceSpans = sourceRangeSpans(current,leading,end).map(span=>({...span,start:span.start-leading,end:span.end-leading}));
      current.text = current.text.trim();
      current.html = current.html.trim();
      current.sourceTokens = geometryTokens(current);
      if (current.text) lines.push(current);
      current = null;
    };
    const orderedItems=readingOrderItems(textContent.items || [],viewport.width,cells),spacing=spacingProfiles(orderedItems);
    for (const item of orderedItems) {
      if (!item || typeof item.str !== 'string') continue;
      const text = item.str.replace(/\s+/g, ' ');
      if (!text.trim()) {
        if (item.hasEOL) flush();
        continue;
      }
      const transform = item.transform || [1, 0, 0, 1, 0, 0];
      const x = Number(transform[4]) || 0;
      const y = Number(transform[5]) || 0;
      const height = Math.max(1, Number(item.height) || Math.hypot(Number(transform[2]) || 0, Number(transform[3]) || 0) || 10);
      const width = Math.max(0, Number(item.width) || 0);
      const style = fontInfo(page, item, textContent.styles || {});
      const rotated = Math.abs(Number(transform[1]) || 0) > Math.hypot(Number(transform[0])||0,Number(transform[1])||0)*.1;
      const glyphOffsets=text===item.str?item.glyphOffsets:null;
      const token = { text, x, y, height, width, rotated, page: pageNumber, pageLabel,originalItemIndexes:item.originalItemIndexes,readingRow:item.readingRow,readingColumn:item.readingColumn,tableCell:item.tableCell,manuscriptLineNumber:item.manuscriptLineNumber,wordGap:spacing.get(item.fontName),...(glyphOffsets?{glyphOffsets}:{}), ...style };
      const sameRow=current&&(Number.isInteger(token.readingRow)?current.readingRow===token.readingRow:Math.abs(current.y-y)<=Math.min(current.height,height)*.38);
      token.superscript = !!sameRow && /^\d+(?:[,，–-]\d+)*$/.test(text.trim()) && height < current.height * 0.85 && y > current.y + current.height * 0.12 && y < current.y + current.height;
      const sameLine = sameRow && current.rotated === rotated && (current.tableCell?.id||null)===(token.tableCell?pageNumber+':'+token.tableCell.id:null) && x >= current.lastX - Math.max(current.height, height);
      if (!sameLine) {
        flush();
        current = makeLine(pageNumber, pageLabel, viewport.width, viewport.height, token);
      }
      appendItem(current, token);
      if (item.hasEOL) flush();
    }
    flush();
    // Some PDFs emit raised references as separate text rows even though
    // they sit within a prose line. Keep their own text and source offsets,
    // and record superscript evidence only when a larger neighboring line
    // geometrically contains the marker at its raised baseline.
    for(const line of lines){
      if(line.superscripts.length||line.rotated||line.tableCell||!/^\d+(?:[,，;；–—-]\d+)*$/.test(line.text))continue;
      const marker=lineBox(line);if(!marker)continue;
      const supports=lines.filter(other=>other!==line&&!other.rotated&&!other.tableCell&&other.text.length>=20).filter(other=>{
        const box=lineBox(other);return box&&marker.height<box.height*.85&&marker.bottom>box.bottom+box.height*.15&&marker.bottom<box.top&&marker.left>=box.left-2&&marker.right<=box.right+box.height;
      });
      if(supports.length===1)line.superscripts=[[0,line.text.length]];
    }
    // Link annotations use the same PDF coordinates as the retained text spans.
    // Only use fully covered text items: estimating character offsets inside a
    // proportional-font item could cut a real author's name or absorb prose.
    const links = annotations.filter(a => a.subtype === 'Link' && a.dest && Array.isArray(a.rect));
    for (const line of lines) {
      line.pdfLinks = [];
      for (const link of links) {
        const rects = [];
        if (link.quadPoints?.length) {
          for (let i = 0; i + 7 < link.quadPoints.length; i += 8) {
            const q = Array.from(link.quadPoints.slice(i, i + 8));
            rects.push([Math.min(q[0], q[2], q[4], q[6]), Math.min(q[1], q[3], q[5], q[7]), Math.max(q[0], q[2], q[4], q[6]), Math.max(q[1], q[3], q[5], q[7])]);
          }
        } else rects.push(link.rect);
        const target = JSON.stringify(link.dest);
        for (const span of line.sourceSpans) {
          if (!rects.some(([x1, y1, x2, y2]) => span.x >= x1 - 1 && span.x + span.width <= x2 + 1 &&
            span.y + span.height * 0.5 >= y1 && span.y + span.height * 0.5 <= y2)) continue;
          line.pdfLinks.push({ start: span.start, end: span.end, target, ...(link.resolvedDestination?{destination:link.resolvedDestination}:{}),rects });
        }
      }
      line.pdfLinks.sort((a, b) => a.start - b.start || a.end - b.end);
      line.pdfLinks = line.pdfLinks.reduce((ranges, link) => {
        const last = ranges.at(-1);
        if (last && last.target === link.target && /^\s*$/.test(line.text.slice(last.end, link.start))) last.end = Math.max(last.end, link.end);
        else ranges.push(link);
        return ranges;
      }, []);
    }
    return lines;
  }

  async function resolveDestination(pdf, value){
    try{
      const dest=typeof value==='string'?await pdf.getDestination(value):value;
      if(!Array.isArray(dest)||dest.length<2)return null;
      const index=Number.isInteger(dest[0])?dest[0]:await pdf.getPageIndex(dest[0]);
      if(!Number.isInteger(index)||index<0||index>=pdf.numPages)return null;
      const mode=dest[1]?.name;
      if(!['XYZ','Fit','FitB','FitH','FitBH','FitV','FitBV','FitR'].includes(mode))return null;
      const number=v=>typeof v==='number'&&Number.isFinite(v)?v:null;
      const result={page:index+1,mode,left:null,top:null};
      if(mode==='XYZ'){result.left=number(dest[2]);result.top=number(dest[3]);}
      if(mode==='FitH'||mode==='FitBH')result.top=number(dest[2]);
      if(mode==='FitV'||mode==='FitBV')result.left=number(dest[2]);
      if(mode==='FitR'){
        const rect=dest.slice(2,6).map(number);if(rect.length!==4||rect.some(n=>n===null))return null;
        result.rect=[Math.min(rect[0],rect[2]),Math.min(rect[1],rect[3]),Math.max(rect[0],rect[2]),Math.max(rect[1],rect[3])];
        result.left=result.rect[0];result.top=result.rect[3];
      }
      return result;
    }catch(_){return null;}
  }

  // A destination narrows to one printed entry only with explicit vertical
  // coordinates. Page-only/column-only links cannot establish correspondence.
  function referenceLinkTargets(blocks,references){
    return blocks.map(block=>({...block,pdfLinks:(block.pdfLinks||[]).map(link=>{
      const d=link.destination;
      if(!d||!Number.isFinite(d.top))return link;
      const targets=references.flatMap((ref,index)=>{
        const spans=(ref.sourceSpans||[]).filter(s=>s.page===d.page);if(!spans.length)return [];
        const h=median(spans.map(s=>s.height))||10,left=Math.min(...spans.map(s=>s.x)),right=Math.max(...spans.map(s=>s.x+s.width));
        if(d.left!==null&&(d.left<left-h*2||d.left>right+h))return [];
        const top=Math.max(...spans.map(s=>s.y+s.height)),bottom=Math.min(...spans.map(s=>s.y));
        return d.top>=bottom&&d.top<=top+h*.5?[index]:[];
      });
      return targets.length===1?{...link,referenceIndexes:targets}:link;
    })}));
  }

  function stripRepeatedMargins(pages) {
    // Wk/Vk in the inspected reader compare neighboring-page blocks before
    // citation scanning. Keep that evidence order; a date-shaped header is not
    // protected merely because the author grammar happens to accept it.
    const key = text => cleanText(text).normalize('NFKD').replace(/\p{M}/gu,'').toLowerCase().replace(/\d+/g,'#').replace(/[\s\p{P}]+/gu,'');
    const stem = text => cleanText(text).replace(/^\d+\s+|\s+\d+$/g,'').split(/\d/)[0].normalize('NFKD').replace(/\p{M}/gu,'').toLowerCase().replace(/[^\p{L}]/gu,'');
    const edges = pages.flatMap((lines,pageIndex)=>lines.map(line=>({line,pageIndex})).filter(({line})=>line.y>line.pageHeight*.8||line.y<line.pageHeight*.12||line.rotated));
    const groups=new Map();
    for(const record of edges){const signature=key(record.line.text);if(!groups.has(signature))groups.set(signature,[]);groups.get(signature).push(record);}
    const repeated=new Set();
    for(const group of groups.values())for(const {line,pageIndex}of group){
      const fullSource=/^\s*(?:\[\d+\]|\d+[.)]\s|[\p{L}\p{M}’' -]+,\s*\p{Lu}[.．])/u.test(line.text)||global.CitationReferenceSplitter?.referenceStartOffsets(line.text)[0]===0&&/(?:https?:|doi\s*:|\b\d+\s*[–—-]\s*\d+)/i.test(line.text);
      if(fullSource)continue;
      const x=line.sourceSpans?.[0]?.x||0;
      const neighbors=group.filter(other=>other.pageIndex!==pageIndex&&Math.abs(other.pageIndex-pageIndex)<=4&&Math.abs(other.line.y-line.y)<=Math.max(4,line.height*.8)&&Math.abs((other.line.sourceSpans?.[0]?.x||0)-x)<Math.max(24,line.height*4));
      if(!neighbors.length)continue;
      const margin=line.y>line.pageHeight*.91||line.y<line.pageHeight*.09||line.rotated;
      // The broader edge band needs a clear gap to the page's prose. This
      // catches short or cropped pages without removing repeated body lines.
      const next=pages[pageIndex].filter(row=>row!==line&&!row.rotated&&row.y<line.y).sort((a,b)=>b.y-a.y)[0];
      const separated=next&&line.y-next.y>line.height*2;
      if(margin||line.y>line.pageHeight*.8&&separated&&pages[pageIndex].length>=8)repeated.add(line);
    }
    const distance=(a,b,budget)=>{
      if(Math.abs(a.length-b.length)>budget)return budget+1;
      let row=Array.from({length:b.length+1},(_,i)=>i);
      for(let i=1;i<=a.length;i++){
        const next=[i];for(let j=1;j<=b.length;j++)next[j]=Math.min(next[j-1]+1,row[j]+1,row[j-1]+Number(a[i-1]!==b[j-1]));
        if(Math.min(...next)>budget)return budget+1;row=next;
      }
      return row[b.length];
    };
    for(const {line,pageIndex}of edges){
      if(repeated.has(line)||line.rotated||line.text.length>180)continue;
      // An author-initial header or numbered source remains genuine content,
      // even if the same source is printed in the margin on several pages.
      if(/^\s*(?:\[\d+\]|\d+[.)]\s|[\p{L}\p{M}’' -]+,\s*\p{Lu}[.．])/u.test(line.text))continue;
      const signature=key(line.text),han=(signature.match(/\p{Script=Han}/gu)||[]).length;
      if(signature.length<(han>=signature.length*.7?10:18))continue;
      const band=line.y/line.pageHeight;if(band<.91&&band>.09)continue;
      const neighbors=new Set();
      for(const other of edges){
        if(other.pageIndex===pageIndex||Math.abs(other.pageIndex-pageIndex)>4)continue;
        const row=other.line,h=Math.max(line.height,row.height),x=line.sourceSpans?.[0]?.x||0,ox=row.sourceSpans?.[0]?.x||0;
        if(Math.abs(row.y/row.pageHeight-band)*line.pageHeight>h||Math.abs(ox-x)>h*2)continue;
        const candidate=key(row.text),budget=Math.max(1,Math.floor(Math.min(signature.length,candidate.length)*.12));
        if(distance(signature,candidate,budget)<=budget)neighbors.add(other.pageIndex);
      }
      if(neighbors.size>=2)repeated.add(line);
    }
    const repeatedStems=[...repeated].map(line=>stem(line.text)).filter(text=>text.length>=4);
    return pages.map(lines=>lines.filter(line=>{
      if(line.manuscriptLineNumber)return true;
      const margin=line.y>line.pageHeight*.91||line.y<line.pageHeight*.09||line.rotated;
      if(repeated.has(line))return false;
      if(margin&&/^\s*(?:[ivxlcdm]+|\d+)\s*$/i.test(line.text))return false;
      if(margin&&global.CitationReferenceSplitter?.isReferenceHeading(line.text)&&/\d/.test(line.text))return false;
      // First-page imprints can differ from the running header. Require the
      // entire journal/year/volume-or-pages shape, top geometry and either a
      // DOI immediately below it or corroboration by the running headers.
      const imprint=line.text.match(/^([\p{L}\p{M}& .’'\p{Pd}]+?)\s+(?:\d+\s*)?\((?:19|20)\d{2}\)\s*[,;:]?\s*\d+(?:\s*[-–—]\s*\d+)?(?:\s*\(\d+\))?(?:\s*[,;:]?\s*\d+(?:[-–—]\d+)?)?\s*$/u);
      const top=Math.max(...lines.filter(row=>!row.rotated).map(row=>row.y));
      if(imprint&&line.y>line.pageHeight*.8&&top-line.y<=line.height*1.5){
        const at=lines.indexOf(line),near=lines.slice(at+1,at+3).some(row=>/^(?:doi\s*:|https?:\/\/(?:dx\.)?doi\.org\/)/i.test(row.text));
        const title=stem(imprint[1]);
        if(near||title.length>=4&&repeatedStems.some(text=>text.endsWith(title)))return false;
      }
      return true;
    }));
  }

  function referenceSectionEnd(lines, bounds) {
    const candidates = lines.slice(bounds.referenceStart, bounds.referenceEnd);
    const starts = candidates.filter(line => global.CitationReferenceSplitter?.isLikelyReferenceStart(line.text));
    if (starts.length < 2) return bounds.referenceEnd;
    const heights = starts.map(line => line.height).sort((a, b) => a - b);
    const referenceHeight = heights[Math.floor(heights.length / 2)];
    for (let i = bounds.referenceStart + 1; i < bounds.referenceEnd; i++) {
      const line = lines[i];
      // A separated biography paragraph can follow the last entry without a heading.
      // Require a named person, an explicit professional role, and a paragraph gap;
      // ordinary title continuations with the same words remain in the bibliography.
      const previous = lines[i - 1];
      // A standalone editorial credit closes the bibliography before a
      // journal's appended English abstract; it is not part of the last entry.
      if(/^[（(]\s*(?:责任编辑|责任编校|编辑)\s*[:：]?\s*[\p{Script=Han}\s]{2,12}[)）]\s*$/u.test(line.text))return i;
      if(line.page!==previous.page){
        const pageLines=candidates.filter(item=>item.page===line.page);
        if(!pageLines.some(item=>global.CitationReferenceSplitter?.isLikelyReferenceStart(item.text))&&pageLines.slice(0,5).some(item=>/^(?:highlights|key points|graphical abstract|要点|研究亮点)\s*[:：]?$/i.test(item.text.trim()))&&pageLines.some(item=>/^[•●▪‣]/u.test(item.text.trim())))return i;
        // Journal issues may append a page collecting several English
        // abstracts, starting mid-sentence rather than with an Abstract title.
        // Require repeated keyword blocks, a changed face, and no new source
        // headers. A wrapped reference across a page remains in its entry.
        const fullPage=lines.filter(item=>item.page===line.page);
        if(line.height>referenceHeight*1.1&&fullPage.filter(item=>/^(?:key\s*words|关键词)\s*[:：]/iu.test(item.text.trim())).length>=2&&
            !pageLines.some(item=>global.CitationReferenceSplitter?.isLikelyReferenceStart(item.text))){
          bounds.journalAbstractPage=line.page;
          return /^\d{1,5}$/.test(previous.text.trim())?i-1:i;
        }
      }
      if (global.CitationReferenceSplitter?.authorBiographyStart?.(lines,i,item=>item?.text)) return i;
      // A citation instruction is post-reference material even when it shares
      // the reference face; the shared classifier owns its statement evidence.
      if (global.CitationReferenceSplitter?.postReferenceNoticeStart?.(lines, i, item => item?.text)) return i;
      // Journal disclosures can follow the bibliography in the same column.
      // Require heading typography so a reference title is not treated as an end marker.
      const notice = global.CitationReferenceSplitter?.inspectNoticeHeading?.(line.text);
      if (line.height >= referenceHeight * 1.25 && notice?.kind !== 'cite-this-article' && notice) return i;
      if (line.height >= referenceHeight * 1.25 && /^(?:competing interests|conflicts? of interest|declarations?(?: of interests?)?|author contributions?|acknowledg(?:e)?ments?|funding|data availability(?: statement)?)\s*[:：]?$/i.test(line.text.trim())) return i;
      // PDF object order may return to the other body column after the bibliography.
      const first = starts.find(item => item.page === line.page);
      const firstX = first?.sourceSpans?.[0]?.x, x = line.sourceSpans?.[0]?.x;
      if (Number.isFinite(firstX) && Number.isFinite(x) && firstX - x > line.pageWidth * 0.2 &&
          line.y > lines[i - 1].y + line.height * 2 && line.height >= referenceHeight * 1.25 &&
          !global.CitationReferenceSplitter?.isLikelyReferenceStart(line.text)) return i;
      if (line.page === lines[i - 1].page || line.height < referenceHeight * 1.25 || line.text.length > 100) continue;
      const pageLines = candidates.filter(item => item.page === line.page);
      // 新页的大标题且整页没有文献起点，通常是书末系列介绍等后置内容。
      if (!pageLines.some(item => global.CitationReferenceSplitter?.isLikelyReferenceStart(item.text))) return i;
    }
    return bounds.referenceEnd;
  }

  function combineLines(lines) {
    let text = '', html = '';
    const italics = [], italicStyleRanges = [], bolds = [], superscripts = [], sourceSpans = [], pdfLinks = [];
    for (const line of lines) {
      if (!line?.text) continue;
      // Keep an explicit wrap boundary for hyphenated words. Author identity
      // normalization can then join Fi- dler without erasing genuine surnames
      // such as Smith-Jones; source spans continue to describe the original PDF.
      const wrappedWord=/\p{L}[-‐‑]\s*$/u.test(text)&&/^\p{Ll}/u.test(line.text);
      const separator = text && (!/[-‐‑‒–—/]$/.test(text)||wrappedWord) ? ' ' : '';
      if (separator) { text += separator; html += separator; }
      const base = text.length;
      text += line.text;
      html += line.html;
      for (const [start, end] of line.italics || []) italics.push([start + base, end + base]);
      for (const [start, end, state] of line.italicStyleRanges || []) italicStyleRanges.push([start + base, end + base, state]);
      for (const [start, end] of line.bolds || []) bolds.push([start + base, end + base]);
      for (const [start, end] of line.superscripts || []) superscripts.push([start+base,end+base]);
      for (const span of line.sourceSpans || []) sourceSpans.push({ ...span, start: span.start + base, end: span.end + base });
      for (const link of line.pdfLinks || []) pdfLinks.push({ ...link, start: link.start + base, end: link.end + base });
    }
    const pages = [...new Set(sourceSpans.map(span => span.page))];
    return {
      text,
      rawText: text,
      html,
      italics,
      ...(lines.some(line => Array.isArray(line.italicStyleRanges)) ? { italicStyleRanges } : {}),
      bolds,
      superscripts,
      styleInfoAvailable: lines.filter(line => line?.text).every(line => line.styleInfoAvailable === true),
      page: pages[0] || null,
      pageEnd: pages[pages.length - 1] || pages[0] || null,
      pages,
      sourceSpans,
      pdfLinks,
      ...(lines[0]?.tableCell?{tableCell:lines[0].tableCell}:{})
    };
  }

  function lineBox(line){
    const spans=line.sourceSpans||[];if(!spans.length)return null;
    return {left:Math.min(...spans.map(s=>s.x)),right:Math.max(...spans.map(s=>s.x+s.width)),bottom:Math.min(...spans.map(s=>s.y)),top:Math.max(...spans.map(s=>s.y+s.height)),height:median(spans.map(s=>s.height))};
  }

  function visualRegions(lines){
    const result=[];
    for(let i=0;i<lines.length;i++){
      const caption=lines[i],label=caption.text.match(/^(figure|fig\.?|table|chart|图|表)\s*([A-Z]?\d+(?:\.\d+)*|[IVX]+)[.:：\s]/iu),box=lineBox(caption);
      if(!label||!box)continue;
      if(/^\s*(?:shows?|illustrates?|depicts?|presents?|demonstrates?|compares?|summari[sz]es?|provides?|reports?|contains?|is|was|are|were)\b/iu.test(caption.text.slice(label[0].length)))continue;
      const kind=/^(?:table|表)$/iu.test(label[1])?'table':'figure',options=[];
      for(const direction of [-1,1]){
        const members=[];let edge=direction<0?caption.pageHeight:0,last=box;
        for(let j=i+direction;j>=0&&j<lines.length;j+=direction){
          const row=lines[j],r=lineBox(row);if(row.page!==caption.page||!r)break;
          if(r.right<box.left||r.left>box.right+box.height*3)continue;
          const ordinary=row.text.length>=35&&((row.text.match(/[\p{L}\p{M}]+/gu)||[]).length>=6||/\p{Script=Han}/u.test(row.text))&&/[.!?。！？]\s*$/.test(row.text)||/\p{L}[^\n]*[(（](?:19|20)\d{2}[a-z]?[)）]/u.test(row.text);
          const heading=/^(?:figure|fig\.?|table|chart|图|表)\s*(?:\d|[IVX])|^(?:References|参考文献)\s*$/iu.test(row.text);
          const gap=direction<0?r.bottom-last.top:last.bottom-r.top;
          if(ordinary||heading||gap>box.height*5){edge=direction<0?r.bottom-box.height*.35:r.top+box.height*.35;break;}
          members.push(j);last=r;
        }
        const low=direction<0?box.top:Math.max(0,edge),high=direction<0?Math.min(caption.pageHeight,edge):box.bottom;
        const numeric=members.filter(j=>(lines[j].text.match(/(?:^|\s)[−-]?\d*\.?\d+(?=\s|$)/g)||[]).length>=2).length;
        const whitespace=high-low;
        if(whitespace>box.height*3&&(kind==='figure'||numeric>=3))options.push({direction,members,low,high,score:numeric*box.height+whitespace});
      }
      options.sort((a,b)=>b.score-a.score);const best=options[0];if(!best)continue;
      const boxes=[box,...best.members.map(j=>lineBox(lines[j]))],left=Math.min(...boxes.map(r=>r.left)),right=Math.max(...boxes.map(r=>r.right));
      const neighbors=lines.filter(line=>line.page===caption.page&&line.text.length>=80).map(line=>lineBox(line)).filter(r=>r&&r.left<box.right&&r.right>box.left).sort((a,b)=>Math.abs(a.bottom-box.bottom)-Math.abs(b.bottom-box.bottom)).slice(0,4);
      const columnLeft=median(neighbors.map(r=>r.left)),columnRight=median(neighbors.map(r=>r.right));
      result.push({id:'visual-'+caption.page+'-'+i,page:caption.page,kind,label:label[1]+' '+label[2],number:label[2],caption:caption.text,captionIndex:i,lineIndexes:best.members,
        bounds:{left:neighbors.length?Math.min(left,columnLeft):left,right:neighbors.length?Math.max(right,columnRight):right,bottom:best.low,top:best.high},evidence:['caption','bounded-neighborhood',...(kind==='table'?['numeric-row-support']:['available-space'])],confidence:kind==='table'?'supported':'candidate'});
    }
    return result;
  }

  async function cropVisualRegions(page,regions){
    if(!regions.length)return regions;
    const viewport=page.getViewport({scale:.65}),canvas=typeof global.OffscreenCanvas==='function'?new global.OffscreenCanvas(Math.ceil(viewport.width),Math.ceil(viewport.height)):global.document?.createElement('canvas');
    if(!canvas)return regions;
    canvas.width=Math.ceil(viewport.width);canvas.height=Math.ceil(viewport.height);
    const context=canvas.getContext('2d',{willReadFrequently:true});
    await page.render({canvasContext:context,viewport}).promise;
    return regions.map(region=>{
      const b=region.bounds,a=viewport.convertToViewportPoint(b.left,b.bottom),z=viewport.convertToViewportPoint(b.right,b.top);
      const x=Math.max(0,Math.floor(Math.min(a[0],z[0]))),y=Math.max(0,Math.floor(Math.min(a[1],z[1]))),width=Math.min(canvas.width-x,Math.ceil(Math.abs(z[0]-a[0]))),height=Math.min(canvas.height-y,Math.ceil(Math.abs(z[1]-a[1])));
      if(width<=0||height<=0)return region;
      const pixels=context.getImageData(x,y,width,height).data;let left=width,right=-1,top=height,bottom=-1;
      for(let row=0;row<height;row++)for(let column=0;column<width;column++){
        const at=(row*width+column)*4;if(pixels[at+3]<64||Math.min(pixels[at],pixels[at+1],pixels[at+2])>240)continue;
        left=Math.min(left,column);right=Math.max(right,column);top=Math.min(top,row);bottom=Math.max(bottom,row);
      }
      if(right<left||bottom<top)return region;
      const p=viewport.convertToPdfPoint(x+left,y+top),q=viewport.convertToPdfPoint(x+right+1,y+bottom+1);
      return {...region,bounds:{left:Math.min(p[0],q[0]),right:Math.max(p[0],q[0]),bottom:Math.min(p[1],q[1]),top:Math.max(p[1],q[1])},evidence:[...region.evidence,'rendered-ink-bounds']};
    });
  }

  // Paragraph membership is separate from physical rows and heading blocks.
  // A layout transition needs compatible face/width plus unfinished syntax;
  // large gaps and floating material are never joined by proximity alone.
  function paragraphFlow(lines,structure,referenceIndexes,headingIndexes){
    const meta=new Map(),links=[],profiles=new Map(),roles=structure.roles||[];
    const eligible=i=>!referenceIndexes.has(i)&&!headingIndexes.has(i)&&!lines[i].rotated&&(!roles[i]||roles[i].kind==='body');
    const face=line=>(line.sourceSpans?.[0]?.fontName||'').replace(/^[A-Z]{6}\+/,'');
    for(let i=1;i<lines.length;i++){
      const a=lines[i-1],b=lines[i],x=lineBox(a),y=lineBox(b);
      if(!eligible(i-1)||!eligible(i)||a.page!==b.page||!x||!y||Math.abs(x.left-y.left)>y.height*.4)continue;
      const gap=x.bottom-y.bottom;if(gap<y.height*.8||gap>y.height*2.5)continue;
      const key=face(b);if(!profiles.has(key))profiles.set(key,[]);profiles.get(key).push(gap/y.height);
    }
    let previous=-1,id=0;
    for(let i=0;i<lines.length;i++){
      if(!eligible(i))continue;
      const current=lines[i],prior=lines[previous],c=lineBox(current),p=prior&&lineBox(prior),normal=median(profiles.get(face(current))||[])||1.3;
      const skipped=previous>=0?lines.slice(previous+1,i):[],float=skipped.length>0&&skipped.every((_,j)=>['table','caption','figure'].includes(roles[previous+j+1]?.kind));
      const lineNumbers=skipped.length>0&&skipped.every((_,j)=>roles[previous+j+1]?.kind==='line-number');
      const uninterrupted=i===previous+1||float||lineNumbers,compatible=p&&c&&face(prior)===face(current)&&Math.abs(p.height-c.height)<c.height*.15;
      const terminal=prior&&/[.!?。！？][”’"')）\]]?\s*$/.test(prior.text),unfinished=prior&&!terminal&&(/[,;:，；：\-‐‑]\s*$/.test(prior.text)||/^\p{Ll}/u.test(current.text)||/[（(][^）)]*$/.test(prior.text));
      const sameColumn=prior&&prior.page===current.page&&(prior.readingColumn??null)===(current.readingColumn??null)&&p&&c&&Math.abs(p.left-c.left)<c.height*.5;
      const local=sameColumn&&p.bottom>c.bottom&&p.bottom-c.bottom<=normal*c.height*1.4;
      const transition=prior&&p&&c&&(current.page===prior.page+1||prior.page===current.page&&c.bottom>p.bottom+c.height*2)&&Math.abs((p.right-p.left)-(c.right-c.left))<Math.max(p.right-p.left,c.right-c.left)*.35;
      const continuation=Boolean(compatible&&uninterrupted&&unfinished&&(local||transition||float));
      if(!continuation)id++;
      const evidence=continuation?[float?'floating-region':lineNumbers?'manuscript-line-number':transition?'column-or-page-transition':'local-line-spacing','compatible-face','unfinished-syntax']:[];
      // A new paragraph requires positive gap/indent evidence, not just a failed
      // continuation. Unknown face changes remain available to citation parsing.
      const paragraphStart=Boolean(compatible&&sameColumn&&terminal&&p.bottom-c.bottom>normal*c.height*1.5);
      meta.set(i,{pdfParagraphID:'pdf-paragraph-'+id,paragraphStart,sourceLineIndex:i,...(continuation?{pdfContinuation:{from:previous,evidence}}:{})});
      if(continuation)links.push({from:previous,to:i,evidence});previous=i;
    }
    return {meta,links};
  }

  function navigationLinks(lines,structure){
    const result=[],seen=new Set();
    for(const line of lines)for(const link of line.nativeLinks||[]){const key=JSON.stringify([link.page,link.rect,link.destination]);if(!seen.has(key)){seen.add(key);result.push(link);}}
    for(const line of lines)for(const link of line.pdfLinks||[]){
      if(!link.destination)continue;
      for(const rect of link.rects||[]){const key=JSON.stringify([line.page,rect,link.destination]);if(seen.has(key))continue;seen.add(key);result.push({kind:'native',page:line.page,rect,destination:link.destination,label:line.text.slice(link.start,link.end)});}
    }
    const headings=structure.headings||[],canonical=value=>String(value||'').replace(/[.)、:]$/,'').toUpperCase();
    const chapterAt=index=>headings.filter(h=>h.kind==='chapter'&&h.index<=index&&h.endIndex>index).at(-1)?.id;
    const headingID=h=>canonical(h.marker||h.title?.match(/^(?:chapter|part|appendix|annex|附录)\s*([A-Z\dIVXLCDM.]+)/iu)?.[1]||h.evidence?.numberPath?.join('.'));
    for(let index=0;index<lines.length;index++)for(const token of global.CitationTokens?.structuralReferences(lines[index].text)||[]){
      const line=lines[index],choices=[],keys=new Set(),unresolvedTargets=[];
      if(token.unresolvedRange)continue;
      for(const member of token.members||[]){
        const identifier=canonical(member.identifier);let targets=[];
        if(['figure','table'].includes(member.kind))targets=(structure.visualRegions||[]).filter(r=>r.kind===member.kind&&canonical(r.number)===identifier&&r.captionIndex!==index&&r.caption!==line.text).map(r=>({index:r.captionIndex,label:r.caption||r.label||member.label,page:r.page,destination:{page:r.page,mode:'FitR',rect:[r.bounds.left,r.bounds.bottom,r.bounds.right,r.bounds.top]}}));
        else if(['section','chapter','appendix'].includes(member.kind))targets=headings.filter(h=>h.index!==index&&headingID(h)===identifier&&(member.kind==='appendix'?h.kind==='appendix':member.kind==='chapter'?h.kind==='chapter':['section','chapter'].includes(h.kind))).flatMap(h=>{
          const spans=h.sourceSpans||[],page=spans[0]?.page,box=lineBox({sourceSpans:spans.filter(s=>s.page===page)});
          return box&&Number.isInteger(page)?[{index:h.index,label:h.title,page,destination:{page,mode:'FitR',rect:[box.left,box.bottom,box.right,box.top]}}]:[];
        });
        const scope=chapterAt(index),local=scope?targets.filter(t=>chapterAt(t.index)===scope):[];
        if(local.length===1)targets=local;
        if(!targets.length)unresolvedTargets.push(member.label);
        for(const target of targets){const key=JSON.stringify(target.destination);if(keys.has(key))continue;keys.add(key);choices.push({label:target.label,destination:target.destination});}
      }
      if(!choices.length)continue;
      let spans=sourceRangeSpans(line,...token.range,{requirePrecise:true});
      // If character advances are unavailable, retain the actual PDF text
      // item as the hit area only when it contains one structural reference.
      // This avoids inventing a character position within the item.
      if(!spans.length){
        const tokens=global.CitationTokens?.structuralReferences(line.text)||[];
        spans=(line.sourceSpans||[]).filter(span=>span.start<=token.range[0]&&span.end>=token.range[1]&&tokens.filter(t=>t.range[0]<span.end&&t.range[1]>span.start).length===1);
      }
      for(const span of spans)result.push({kind:'structure',page:line.page,rect:[span.x,span.y,span.x+span.width,span.y+span.height],label:token.raw,sourceRange:token.range.slice(),...(choices.length===1&&!unresolvedTargets.length?{destination:choices[0].destination}:{}),choices,unresolvedTargets});
    }
    return result;
  }

  function documentFromLines(lines, pageCount, pageLabels, manualBounds) {
    const splitter=global.CitationReferenceSplitter;
    if(!manualBounds)lines=isolateBiographyPanels(lines);
    const bounds = manualBounds ? {...manualBounds,found:true,manual:true} : splitter?.findDocumentSectionBounds(lines, line => cleanText(line?.text)) || { found: false, headingIndex: -1, referenceStart: -1, referenceEnd: lines.length, appendixIndex: -1 };
    const structure=bounds.structure||splitter?.analyzeDocumentStructure(lines)||{headings:[],roles:[]};
    for(let i=0;i<lines.length;i++)if(lines[i].biographyPanel)structure.roles[i]={kind:'author-biography',evidence:['named-person','institution-and-role','separate-column']};
    structure.visualRegions=lines.flatMap((line,index)=>(line.visualRegions||[]).map(region=>({...region,captionIndex:index,lineIndexes:region.lineIndexes.map(i=>i+index-region.captionIndex)})));
    if(!structure.visualRegions.length)structure.visualRegions=visualRegions(lines);
    for(const heading of structure.headings||[]){
      if(heading.evidence?.semanticHeading||heading.evidence?.wordLevel!=null)continue;
      const span=heading.sourceSpans?.[0];if(!span)continue;
      if(structure.visualRegions.some(r=>r.kind==='table'&&r.page===span.page&&r.evidence.includes('numeric-row-support')&&span.x>=r.bounds.left-2&&span.x+span.width<=r.bounds.right+2&&span.y>=r.bounds.bottom-2&&span.y+span.height<=r.bounds.top+2))heading.outlineVisible=false;
    }
    structure.navigationLinks=navigationLinks(lines,structure);
    const regions=(bounds.found?(bounds.referenceRegions||[bounds]):[]).map(region=>{
      const result={...region};delete result.structure;delete result.referenceRegions;
      if(!bounds.manual){const end=referenceSectionEnd(lines,result);if(end<result.referenceEnd){result.referenceEnd=end;result.appendixIndex=end;}}
      return result;
    });
    if(regions.length){Object.assign(bounds,regions[0]);bounds.referenceRegions=regions;}
    const referenceIndexes=new Set(),headingIndexes=new Set();
    const nonReference=index=>['reference-note','citation-notice','author-biography','page-furniture'].includes(structure.roles[index]?.kind);
    for(const region of regions){if(region.referenceStart>region.headingIndex)headingIndexes.add(region.headingIndex);for(let i=region.referenceStart;i<region.referenceEnd;i++)if(!nonReference(i))referenceIndexes.add(i);for(const i of region.excludedHeadings||[])headingIndexes.add(i);}
    for(const region of structure.visualRegions){
      if(referenceIndexes.has(region.captionIndex))continue;
      for(const index of region.lineIndexes){
        const row=lines[index];if(!row||referenceIndexes.has(index)||headingIndexes.has(index)||structure.roles[index]?.kind!=='body')continue;
        const compact=row.text.length<50&&!/\b(?:1[5-9]|20|21)\d{2}\b/.test(row.text)&&!/[.!?。！？]\s*$/.test(row.text)&&!/[,.，。]\s+\p{L}/u.test(row.text);
        if(compact&&region.evidence.includes('rendered-ink-bounds'))structure.roles[index]={kind:region.kind,evidence:['visual-neighborhood','rendered-ink-bounds']};
      }
    }
    const bodyEntries=lines.map((line,index)=>({line,index})).filter(({index})=>!referenceIndexes.has(index)&&!headingIndexes.has(index));
    const bodyLines=bodyEntries.map(({line})=>line),bodyText=bodyLines.map(l=>l.text).join('\n');
    const authorYearIndex=global.CitationTokens?.authorYearIndex(bodyEntries.map(({line,index})=>nonReference(index)?' '.repeat(line.text.length):line.text).join('\n'));
    const grouped=[],groupSections=[],boundaries=[],lineDecisions=[];
    for(const region of regions){
      const selected=lines.slice(region.referenceStart,region.referenceEnd).filter((line,i)=>!headingIndexes.has(region.referenceStart+i)&&!nonReference(region.referenceStart+i));
      const splitLines=splitReferenceLines(selected),referenceLines=splitter?.orderReferenceLines(splitLines)||splitLines;
      const analysis=splitter?.analyzeReferenceBoundaries(referenceLines,line=>line?.text,{body:bodyText,authorYearIndex});
      const groups=analysis?.groups||splitter?.groupReferenceLines(referenceLines,line=>line?.text)||referenceLines.map(line=>[line]);
      const base=grouped.length;grouped.push(...groups);groupSections.push(...groups.map(()=>region.sectionID||null));
      for(const boundary of analysis?.boundaries||[]){const localIndex=groups.findIndex(g=>g.includes(referenceLines[boundary.index]));boundaries.push({...boundary,sectionID:region.sectionID,referenceIndex:localIndex<0?-1:base+localIndex});}
      lineDecisions.push(...(analysis?.lineDecisions||[]).map(d=>({...d,sectionID:region.sectionID})));
    }
    const lastEnd=regions.at(-1)?.referenceEnd??lines.length;
    const noticeIndexes=new Set();
    for(const notice of structure.citationNotices||[])for(let i=notice.start;i<notice.end;i++)noticeIndexes.add(i);
    const flow=paragraphFlow(lines,structure,referenceIndexes,headingIndexes);structure.paragraphLinks=flow.links;
    let bodyBlocks = bodyEntries.map(({line,index}) => {
      const summary=regions.some(region=>region.journalAbstractPage===line.page&&index>=region.referenceEnd);
      const role=summary?'journal-abstracts':line.tableCell?'table':structure.roles[index]?.kind||'body',section=[...structure.headings].reverse().find(h=>h.index<=index&&h.endIndex>index);
      const notice=noticeIndexes.has(index);
      const metadata=notice||['author-biography','reference-note','page-furniture','journal-abstracts'].includes(role);
      return {...combineLines([line]),...flow.meta.get(index),readingColumn:line.readingColumn??null,sourceTokens:line.sourceTokens||geometryTokens(line),referenceSearchEligible:!metadata&&(!bounds.found||index<lastEnd&&!['declaration','auxiliary'].includes(section?.kind)),
        referenceRegionConfirmed:bounds.found&&regions.some(region=>region.status!=='uncertain'),regionRole:notice?'citation-notice':role,sectionID:section?.id||null,
        citationSearchEligible:!metadata&&!['contents','line-number'].includes(role)};
    });
    const referenceBlocks = grouped.map((group,index)=>({...combineLines(group),referenceSectionID:groupSections[index],referenceBoundary:true,
      regionConfirmed:regions.some(region=>region.status!=='uncertain')})).filter(block => block.text);
    bodyBlocks=referenceLinkTargets(bodyBlocks,referenceBlocks);
    for(const boundary of boundaries){
      if(boundary.status!=='uncertain')continue;
      const blockIndex=boundary.referenceIndex;
      if(blockIndex>=0)(referenceBlocks[blockIndex].boundaryCandidates||=[]).push(boundary);
    }
    const body = bodyBlocks.map(block => block.text).join('\n');
    const references = referenceBlocks.map(block => block.text).join('\n\n');
    return {
      body,
      references,
      text: lines.map(line => line?.text || '').filter(Boolean).join('\n'),
      bodyBlocks,
      referenceBlocks,
      sectionBounds:bounds,
      referenceRegions:regions,
      documentStructure:structure,
      partitionLines:lines,
      ...(!bounds.found?{unpartitionedLines:lines}:{}),
      referenceBoundaries:boundaries,
      referenceLineDecisions:lineDecisions,
      hasPageInfo: true,
      pageCount,
      pageLabels,
      styleInfoAvailable: [...bodyBlocks, ...referenceBlocks].some(block => block.styleInfoAvailable)
    };
  }

  // A publisher watermark can be extracted into the same row as a DOI.
  // Match only explicit download notices, then slice the original geometry.
  function withoutDownloadNotice(line){
    if(!/d\s*o\s*w\s*n\s*l\s*o\s*a\s*d\s*e\s*d/i.test(line.text))return line;
    const compact=line.text.replace(/\s/g,'');
    const notice=/downloadedfromhttps?:\/\/(?:onlinelibrary\.wiley\.com\/|academic\.oup\.com\/|www\.cambridge\.org\/core\/)/i.exec(compact);
    if(!notice)return line;
    let offset=0,count=0;
    while(count<notice.index)if(!/\s/.test(line.text[offset++]))count++;
    const prefix=line.text.slice(0,offset).trimEnd();
    if(!prefix)return null;
    if(!line.rotated&&!/(?:https?:\/\/\S+|[.。)]|\d{4},)$/.test(prefix))return line;
    return sliceSourceLine(line,0,offset);
  }

  function splitReferenceLines(lines) {
    lines=lines.map(withoutDownloadNotice).filter(Boolean);
    const splitter=global.CitationReferenceSplitter;
    const layouts=splitter?.referenceLineLayouts(lines)||[];
    return lines.flatMap((original,lineIndex) => {
      const layout=layouts[lineIndex];
      const line=layout?{...original,referenceLayout:layout}:original;
      const offsets = splitter?.confirmedLineStartOffsets(line,layout) || [];
      const cuts = [0, ...offsets.filter(offset => offset > 0), line.text.length];
      if (cuts.length === 2) return [line];
      return cuts.slice(0, -1).map((start, index) => {
        const end = cuts[index + 1];
        const sliced=sliceSourceLine(line,start,end);
        if(!sliced)return null;
        return {...sliced,
          // Multiple confirmed entries on this original row also validate its
          // first header; an unfinished author list is still joined by grouping.
          referenceBoundary: offsets.includes(start) };
      }).filter(Boolean);
    });
  }

  // Preserve the original glyph geometry and styles when one physical row
  // contains text from independent columns (or several reference entries).
  function sliceSourceLine(line,start,end){
    const raw=line.text.slice(start,end),trimmed=raw.trim();
    if(!trimmed)return null;
    const from=start+raw.indexOf(trimmed),to=from+trimmed.length;
    const clipRanges = ranges => (ranges || []).map(([s, e]) => [Math.max(s, from) - from, Math.min(e, to) - from]).filter(([s, e]) => e > s);
    const italics = clipRanges(line.italics), bolds = clipRanges(line.bolds), superscripts=clipRanges(line.superscripts);
    const italicStyleRanges = line.italicStyleRanges?.map(([s, e, state]) => [Math.max(s, from) - from, Math.min(e, to) - from, state]).filter(([s, e]) => e > s);
    const boundaries = [...new Set([0, trimmed.length, ...italics.flat(), ...bolds.flat()])].sort((a, b) => a - b);
    const html = boundaries.slice(0, -1).map((s, i) => {
      const e = boundaries[i + 1];
      let segment = esc(trimmed.slice(s, e));
      if (italics.some(([a, b]) => a <= s && b >= e)) segment = '<em>' + segment + '</em>';
      if (bolds.some(([a, b]) => a <= s && b >= e)) segment = '<strong>' + segment + '</strong>';
      return segment;
    }).join('');
    const sourceSpans = sourceRangeSpans(line,from,to).map(span=>({...span,start:span.start-from,end:span.end-from}));
    const pdfLinks = (line.pdfLinks || []).flatMap(link => {
      const start = Math.max(link.start, from), end = Math.min(link.end, to);
      return end > start ? [{ ...link, start: start - from, end: end - from }] : [];
    });
    const result={...line,text:trimmed,html,italics,...(italicStyleRanges?{italicStyleRanges}:{}),bolds,superscripts,sourceSpans,pdfLinks};
    result.sourceTokens=geometryTokens(result);
    return result;
  }

  function isolateBiographyPanels(lines){
    const marked=new Map(),splitter=global.CitationReferenceSplitter;
    if(!splitter?.authorBiographyStart)return lines;
    for(let index=0;index<lines.length;index++){
      const row=lines[index],spans=row.sourceSpans||[];
      if(row.rotated||row.tableCell||spans.length<2)continue;
      for(let at=1;at<spans.length;at++){
        const span=spans[at],prior=spans[at-1],height=Math.max(span.height,prior.height);
        // A name in the same column is ordinary reference content. Require
        // an independent column gap before considering its following bio.
        if(span.x-prior.x-prior.width<Math.max(height*4,row.pageWidth*.04))continue;
        const name=sliceSourceLine(row,span.start,row.text.length);
        if(!name||!/^[\p{Script=Han}]{2,4}$/u.test(name.text))continue;
        for(let next=index+1;next<Math.min(lines.length,index+7);next++){
          const description=lines[next],first=description.sourceSpans?.[0];
          if(description.page!==row.page)break;
          if(!first||Math.abs(first.x-span.x)>height||row.y-description.y>height*3)continue;
          if(!splitter.authorBiographyStart([name,description],0))continue;
          marked.set(index,{from:span.start,to:row.text.length});
          marked.set(next,{from:0,to:description.text.length});
          break;
        }
      }
    }
    return lines.flatMap((line,index)=>{
      const range=marked.get(index);if(!range)return [line];
      return [sliceSourceLine(line,0,range.from),{...sliceSourceLine(line,range.from,range.to),biographyPanel:true},sliceSourceLine(line,range.to,line.text.length)].filter(Boolean);
    });
  }

  async function parse(file, onProgress, options={}) {
    if (!file) throw new Error('没有选择 PDF 文件');
    if (!/\.pdf$/i.test(file.name || '') && file.type !== 'application/pdf') throw new Error('请选择 .pdf 文件');
    const pdfjs = await loadPdfJs();
    const originalBytes = new Uint8Array(await file.arrayBuffer());
    if(options.signal?.aborted)throw Object.assign(new Error('导入已取消。'),{name:'AbortError'});
    const loadingTask = pdfjs.getDocument(documentOptions(originalBytes.slice(), { fontExtraProperties: true }));
    const abort=()=>loadingTask.destroy();
    options.signal?.addEventListener('abort',abort,{once:true});
    try {
    const pdf = await loadingTask.promise;
    const pageLabels = await pdf.getPageLabels().catch(() => null);
    const pages = [],destinations=new Map();
    let characterCount = 0;
    for (let pageNumber = 1; pageNumber <= pdf.numPages; pageNumber++) {
      if(options.signal?.aborted)throw Object.assign(new Error('导入已取消。'),{name:'AbortError'});
      onProgress?.(pageNumber, pdf.numPages);
      const page = await pdf.getPage(pageNumber);
      const operators = await page.getOperatorList({ intent: 'display' });
      const textContent = attachGlyphMetrics(page,restoreEncodedCase(page, await getTextContentCompat(page), operators, pdfjs.OPS),operators,pdfjs.OPS);
      const rawAnnotations = await page.getAnnotations({ intent: 'display' }).catch(() => []);
      const annotations=await Promise.all(rawAnnotations.map(async annotation=>{
        if(annotation.subtype!=='Link'||!annotation.dest)return annotation;
        const key=JSON.stringify(annotation.dest);
        if(!destinations.has(key))destinations.set(key,resolveDestination(pdf,annotation.dest));
        const resolvedDestination=await destinations.get(key);return {...annotation,resolvedDestination};
      }));
      const lines = pageLines(page, pageNumber, pageLabels?.[pageNumber - 1] || String(pageNumber), textContent, annotations,paintedTableCells(operators,pdfjs.OPS,page.getViewport({scale:1}).width));
      let regions=visualRegions(lines);
      try{regions=await cropVisualRegions(page,regions);}catch(error){if(options.signal?.aborted)throw error;/* Geometry remains usable when rendering is unavailable. */}
      // A float can share its column with prose above or below it. The ink
      // crop sees both, so stop at the nearest independently identified prose
      // line instead of highlighting the neighboring paragraph as the figure.
      for(const region of regions.filter(r=>r.kind==='figure')){
        const caption=lineBox(lines[region.captionIndex]);if(!caption)continue;
        const prose=lines.filter((line,i)=>i!==region.captionIndex&&line.text.length>=50&&(line.text.match(/[\p{L}\p{M}]+/gu)||[]).length>=7).map(lineBox).filter(box=>box&&box.height>=caption.height*1.05&&box.left<region.bounds.right&&box.right>region.bounds.left);
        if(region.bounds.bottom>=caption.top-2){
          const above=prose.filter(box=>box.bottom>=caption.top&&box.bottom<region.bounds.top).sort((a,b)=>a.bottom-b.bottom)[0];
          if(above&&above.bottom-caption.top>caption.height*3)region.bounds.top=Math.min(region.bounds.top,above.bottom-caption.height*.15);
        }else if(region.bounds.top<=caption.bottom+2){
          const below=prose.filter(box=>box.top<=caption.bottom&&box.top>region.bounds.bottom).sort((a,b)=>b.top-a.top)[0];
          if(below&&caption.bottom-below.top>caption.height*3)region.bounds.bottom=Math.max(region.bounds.bottom,below.top+caption.height*.15);
        }
      }
      for(const region of regions)(lines[region.captionIndex].visualRegions||=[]).push(region);
      if(lines.length)lines[0].nativeLinks=annotations.filter(a=>a.resolvedDestination&&Array.isArray(a.rect)).flatMap(a=>{
        const rects=a.quadPoints?.length?Array.from({length:Math.floor(a.quadPoints.length/8)},(_,i)=>{const p=Array.from(a.quadPoints.slice(i*8,i*8+8));return [Math.min(p[0],p[2],p[4],p[6]),Math.min(p[1],p[3],p[5],p[7]),Math.max(p[0],p[2],p[4],p[6]),Math.max(p[1],p[3],p[5],p[7])];}):[a.rect];
        return rects.map(rect=>({kind:'native',page:pageNumber,rect,destination:a.resolvedDestination,label:'文档内部链接'}));
      });
      characterCount += lines.reduce((sum, line) => sum + line.text.length, 0);
      pages.push(lines);
      page.cleanup();
    }
    if (characterCount < 20) {
      await loadingTask.destroy();
      throw new Error('未读取到可用文字。请确认 PDF 是由 Word 导出且未设置禁止读取或加密限制。');
    }
    const usefulLines = stripRepeatedMargins(pages).flat();
    const result = global.CitationAnalysis ? await global.CitationAnalysis.structure(usefulLines,pdf.numPages,pageLabels,{scope:options.scope||'pdf-import',signal:options.signal,onStage:options.onStage}) : documentFromLines(usefulLines, pdf.numPages, pageLabels);
    const kept=new Set(usefulLines);
    result.layoutExclusions=pages.flat().filter(line=>!kept.has(line)).map(line=>({...line,regionRole:'page-furniture',citationSearchEligible:false,referenceSearchEligible:false}));
    result.pdfBytes = originalBytes;
    result.sourceType = 'pdf';
    return result;
    } finally {
      options.signal?.removeEventListener('abort',abort);
      await loadingTask.destroy();
    }
  }

  function createViewer(container) {
    let pdf = null, loadingTask = null, pdfjs = null, pageNumber = 1, zoom = 1, labels = null, selectedAnchor = null, renderSerial = 0;
    let loadSerial=0,citationLinks=[],onCitation=null,lastViewport=null,activeTextLayer=null,navigation=[],beforeNavigate=null;
    let referenceLinks=[],referenceRenderer=null;
    let navigationChoices=null,navigationChoiceTrigger=null,navigationChoiceDocuments=[];
    function closeNavigationChoices(focus=false){
      if(!navigationChoices)return;
      navigationChoices.remove();navigationChoices=null;
      for(const doc of navigationChoiceDocuments){doc.removeEventListener('pointerdown',dismissNavigationChoices,true);doc.removeEventListener('keydown',navigationChoiceKey,true);}
      navigationChoiceDocuments=[];
      if(navigationChoiceTrigger){navigationChoiceTrigger.removeAttribute('aria-expanded');if(focus)navigationChoiceTrigger.focus({preventScroll:true});}navigationChoiceTrigger=null;
    }
    function dismissNavigationChoices(event){if(navigationChoices&&!navigationChoices.contains(event.target)&&event.target!==navigationChoiceTrigger)closeNavigationChoices();}
    function navigationChoiceKey(event){if(event.key==='Escape'&&navigationChoices){event.preventDefault();event.stopPropagation();closeNavigationChoices(true);}}
    function openNavigationChoices(link,trigger){
      closeNavigationChoices();outline.open=false;removeOutlineDismiss();navigationChoiceTrigger=trigger;
      const panel=document.createElement('div');navigationChoices=panel;panel.className='pdf-navigation-choices';panel.setAttribute('role','dialog');panel.setAttribute('aria-label','选择跳转目标');
      const head=document.createElement('div'),title=document.createElement('strong'),close=document.createElement('button');head.className='pdf-navigation-choices-head';title.textContent=link.label;title.setAttribute('translate','no');close.type='button';close.textContent='关闭';close.addEventListener('click',()=>closeNavigationChoices(true));head.appendChild(title);head.appendChild(close);panel.appendChild(head);
      for(const choice of link.choices||[]){
        const button=document.createElement('button'),label=document.createElement('span'),page=document.createElement('small');button.type='button';button.className='pdf-navigation-choice';label.textContent=choice.label;label.setAttribute('translate','no');page.textContent='第 '+choice.destination.page+' 页';button.appendChild(label);button.appendChild(page);
        button.addEventListener('click',async event=>{event.stopPropagation();closeNavigationChoices();beforeNavigate?.(trigger);await navigate(choice.destination);});panel.appendChild(button);
      }
      if(link.unresolvedTargets?.length){const pending=document.createElement('p');pending.textContent='部分目标尚未定位';pending.title=link.unresolvedTargets.join('；');panel.appendChild(pending);}
      container.appendChild(panel);trigger.setAttribute('aria-expanded','true');
      const rect=trigger.getBoundingClientRect(),width=Math.min(360,global.innerWidth-32);panel.style.width=width+'px';panel.style.left=Math.max(16,Math.min(rect.left,global.innerWidth-width-16))+'px';panel.style.top=Math.max(16,Math.min(rect.bottom+6,global.innerHeight-Math.min(360,panel.getBoundingClientRect().height)-16))+'px';
      navigationChoiceDocuments=outlineDocuments;for(const doc of navigationChoiceDocuments){doc.addEventListener('pointerdown',dismissNavigationChoices,true);doc.addEventListener('keydown',navigationChoiceKey,true);}
      global.CitationI18n?.translateDOM(panel);panel.querySelector('.pdf-navigation-choice')?.focus({preventScroll:true});
    }
    container.innerHTML = '<div class="pdf-source-toolbar"><details class="pdf-outline" hidden><summary aria-label="打开章节目录">目录</summary><nav class="pdf-outline-panel" aria-label="识别的 PDF 章节"></nav></details><button type="button" data-pdf-action="prev" aria-label="上一页">‹</button><label>第 <input type="text" inputmode="text" data-pdf-page-input value="1" aria-label="跳转到 PDF 页码"> / <b data-pdf-total>1</b> 页</label><button type="button" data-pdf-action="go" aria-label="跳转到页码">跳转</button><button type="button" data-pdf-action="next" aria-label="下一页">›</button><span data-pdf-page-label class="pdf-page-label"></span><span data-pdf-page-error class="pdf-page-error" role="status" aria-live="polite"></span><span class="pdf-toolbar-gap"></span><button type="button" data-pdf-action="out" aria-label="缩小">−</button><span data-pdf-zoom>100%</span><button type="button" data-pdf-action="in" aria-label="放大">＋</button></div><div class="pdf-page-stage"><div class="pdf-page-surface"><canvas></canvas><div class="pdf-text-layer textLayer"></div><div class="pdf-highlight-layer"></div></div></div>';
    let activeRenderTask = null;
    const toolbar = container.querySelector('.pdf-source-toolbar');
    const pageInput = container.querySelector('[data-pdf-page-input]');
    const totalEl = container.querySelector('[data-pdf-total]');
    const pageLabelEl = container.querySelector('[data-pdf-page-label]');
    const pageErrorEl = container.querySelector('[data-pdf-page-error]');
    const zoomEl = container.querySelector('[data-pdf-zoom]');
    const outline=container.querySelector('.pdf-outline'),outlinePanel=container.querySelector('.pdf-outline-panel'),outlineSummary=container.querySelector('.pdf-outline summary');
    let outlineHeadings=[],outlineButtons=[],outlineFrame=null,outlineTracking=false,outlineNavigation=null;
    const outlineDocuments=[document];
    try{if(global.parent&&global.parent!==global)outlineDocuments.push(global.parent.document);}catch(_){}
    function dismissOutline(event){if(outline.open&&!outline.contains(event.target))outline.open=false;}
    function removeOutlineDismiss(){for(const doc of outlineDocuments)doc?.removeEventListener?.('pointerdown',dismissOutline,true);}
    function setOutline(structure,onNavigate){
      closeNavigationChoices();
      outline.open=false;outlinePanel.replaceChildren();outlineButtons=[];outlineNavigation=null;
      navigation=structure?.navigationLinks||[];beforeNavigate=onNavigate||null;
      outlineHeadings=(structure?.headings||[]).filter(h=>h.outlineVisible!==false&&h.title&&h.sourceSpans?.some(s=>Number.isFinite(s.page)&&s.page>0));
      // The source stream can interleave columns around figures. Order section
      // headings by column only when the page supplies distinct column anchors.
      let reordered=false;
      const pages=new Map();for(const h of outlineHeadings){const p=h.sourceSpans[0].page;if(!pages.has(p))pages.set(p,[]);pages.get(p).push(h);}
      for(const group of pages.values()){
        const xs=group.map(h=>h.sourceSpans[0].x).filter(Number.isFinite).sort((a,b)=>a-b);
        const gaps=xs.slice(1).map((x,i)=>({gap:x-xs[i],cut:(x+xs[i])/2})).sort((a,b)=>b.gap-a.gap);
        if(!gaps.length||gaps[0].gap<100)continue;
        const cut=gaps[0].cut,sorted=[...group].sort((a,b)=>Number(a.sourceSpans[0].x>=cut)-Number(b.sourceSpans[0].x>=cut)||b.sourceSpans[0].y-a.sourceSpans[0].y);
        if(sorted.some((h,i)=>h!==group[i])){pages.set(group[0].sourceSpans[0].page,sorted);reordered=true;}
      }
      if(reordered){
        const stack=[];outlineHeadings=[...pages.values()].flat().map(h=>{
          const level=h.level||1;while(stack.length&&stack.at(-1).level>=level)stack.pop();
          const copy={...h,parentID:stack.at(-1)?.id||null};stack.push(copy);return copy;
        });
      }
      const visuals=structure?.visualRegions||[];
      outline.hidden=!outlineHeadings.length&&!visuals.length;
      const root=document.createElement('ol'),lists=new Map(),nodes=new Map();outlinePanel.appendChild(root);
      for(const h of outlineHeadings){
        const li=document.createElement('li'),button=document.createElement('button'),title=document.createElement('span'),number=document.createElement('span');
        const label=h.displayTitle||h.title;
        button.type='button';button.dataset.pdfSection=h.id;button.title=label;title.textContent=label;number.textContent=String(h.sourceSpans[0].page);number.className='pdf-outline-page';
        button.appendChild(title);button.appendChild(number);li.appendChild(button);nodes.set(h.id,li);
        const parent=nodes.get(h.parentID);
        if(parent){if(!lists.has(h.parentID)){const list=document.createElement('ol');parent.appendChild(list);lists.set(h.parentID,list);}lists.get(h.parentID).appendChild(li);}else root.appendChild(li);
        button.addEventListener('click',async()=>{beforeNavigate?.(button);outline.open=false;outlineSummary.focus({preventScroll:true});await locate({page:h.sourceSpans[0].page,sourceSpans:h.sourceSpans,sectionID:h.id});});
        outlineButtons.push({button,heading:h});
      }
      for(const region of visuals){
        const li=document.createElement('li'),button=document.createElement('button');button.type='button';button.dataset.pdfVisual=region.id;button.textContent=region.label+' · 第 '+region.page+' 页';button.title=region.caption;
        button.addEventListener('click',async()=>{beforeNavigate?.(button);outline.open=false;await navigate({page:region.page,mode:'FitR',rect:[region.bounds.left,region.bounds.bottom,region.bounds.right,region.bounds.top]});});li.appendChild(button);root.appendChild(li);
      }
      updateOutline();drawCitations();
    }
    function outlineReadingBounds(){
      let top=0,bottom=global.innerHeight,atEnd=false;
      for(let node=surface.parentElement;node;node=node.parentElement){
        if(!/(auto|scroll|hidden|clip)/.test(global.getComputedStyle(node).overflowY))continue;
        const rect=node.getBoundingClientRect(),edge=rect.top+node.clientTop;
        top=Math.max(top,edge);bottom=Math.min(bottom,edge+node.clientHeight);
        if(node.scrollHeight>node.clientHeight+2&&node.scrollTop>=node.scrollHeight-node.clientHeight-2)atEnd=true;
      }
      const rootScroll=document.scrollingElement;
      if(rootScroll&&rootScroll.scrollHeight>global.innerHeight+2&&rootScroll.scrollTop>=rootScroll.scrollHeight-global.innerHeight-2)atEnd=true;
      const clipTop=top;
      for(const bar of [toolbar,document.getElementById('reviewToolbarStack')]){
        if(!bar)continue;const rect=bar.getBoundingClientRect();
        if(rect.height&&rect.top<=top+1&&rect.bottom>top)top=rect.bottom;
      }
      return {clipTop,line:Math.min(bottom,top+32),bottom,atEnd};
    }
    function updateOutline(){
      if(!outlineButtons.length)return;
      let current=outlineButtons.filter(({heading:h})=>h.sourceSpans[0].page<pageNumber).at(-1);
      if(lastViewport){
        const rect=surface.getBoundingClientRect(),bounds=outlineReadingBounds();
        if(rect.height>0){
          // Reading position and heading starts share PDF viewport coordinates,
          // so zoom, rotation and different page sizes retain the same intervals.
          const line=bounds.atEnd&&rect.bottom<=bounds.bottom+2?bounds.bottom-2:bounds.line;
          const offset=Math.max(0,Math.min(lastViewport.height,(line-rect.top)*lastViewport.height/rect.height));
          let nearest=-Infinity;
          for(const item of outlineButtons){
            const spans=item.heading.sourceSpans.filter(s=>s.page===pageNumber);
            const starts=spans.filter(s=>[s.x,s.y,s.width,s.height].every(Number.isFinite)).map(s=>Math.min(lastViewport.convertToViewportPoint(s.x,s.y)[1],lastViewport.convertToViewportPoint(s.x+s.width,s.y+s.height)[1]));
            const start=Math.min(...starts);
            if(starts.length&&start<=offset+1&&start>=nearest){current=item;nearest=start;}
          }
          // A section near the page bottom cannot always reach the reading
          // line. Keep an explicit navigation target until the page moves;
          // queued scroll events at the same position must not select its tail.
          if(outlineNavigation&&outlineNavigation.page===pageNumber&&Math.abs(outlineNavigation.top-rect.top)<1&&outlineNavigation.height===lastViewport.height)current=outlineButtons.find(item=>item.heading.id===outlineNavigation.id)||current;
          else outlineNavigation=null;
        }
      }
      for(const item of outlineButtons)if(item===current)item.button.setAttribute('aria-current','location');else item.button.removeAttribute('aria-current');
    }
    function scheduleOutline(){
      if(!pdf||outlineFrame!==null)return;
      outlineFrame=global.requestAnimationFrame(()=>{outlineFrame=null;updateOutline();});
    }
    function startOutlineTracking(){
      if(outlineTracking)return;
      document.addEventListener('scroll',scheduleOutline,{capture:true,passive:true});
      global.addEventListener('resize',scheduleOutline,{passive:true});outlineTracking=true;
    }
    function stopOutlineTracking(){
      document.removeEventListener('scroll',scheduleOutline,true);global.removeEventListener('resize',scheduleOutline);outlineTracking=false;
      if(outlineFrame!==null)global.cancelAnimationFrame(outlineFrame);outlineFrame=null;
    }
    outline.addEventListener('toggle',()=>{
      removeOutlineDismiss();if(!outline.open)return;
      for(const doc of outlineDocuments)doc?.addEventListener?.('pointerdown',dismissOutline,true);
      const rect=outline.getBoundingClientRect(),below=global.innerHeight-rect.bottom-18,above=rect.top-18,flip=below<160&&above>below;
      outlinePanel.style.top=flip?'auto':'calc(100% + 8px)';outlinePanel.style.bottom=flip?'calc(100% + 8px)':'auto';
      outlinePanel.style.maxHeight=Math.max(80,Math.min(420,flip?above:below))+'px';
      outlinePanel.style.left=Math.min(0,global.innerWidth-16-rect.left-Math.min(320,global.innerWidth-48))+'px';
    });
    outline.addEventListener('keydown',event=>{if(event.key==='Escape'){event.preventDefault();outline.open=false;outlineSummary.focus({preventScroll:true});}});
    const stage = container.querySelector('.pdf-page-stage');
    const surface = container.querySelector('.pdf-page-surface');
    const canvas = container.querySelector('canvas');
    const textLayer = container.querySelector('.pdf-text-layer');
    const highlightLayer = container.querySelector('.pdf-highlight-layer');
    const citationLayer=document.createElement('div');citationLayer.className='pdf-citation-layer';surface.appendChild(citationLayer);
    const referenceLayer=document.createElement('div');referenceLayer.className='pdf-reference-links';referenceLayer.setAttribute('data-source-ui','');stage.appendChild(referenceLayer);
    function drawReferenceLinks(){
      referenceLayer.replaceChildren();if(!lastViewport||!referenceRenderer)return;
      Object.assign(referenceLayer.style,{left:(surface.offsetLeft||0)+'px',top:(surface.offsetTop||0)+'px',width:lastViewport.width+'px',height:lastViewport.height+'px'});
      const rectangles=referenceLinks.map(link=>{
        const spans=(link.anchor?.sourceSpans||[]).filter(s=>s.page===pageNumber);
        const rects=spans.map(s=>{const a=lastViewport.convertToViewportPoint(s.x,s.y),b=lastViewport.convertToViewportPoint(s.x+s.width,s.y+s.height);return {left:Math.min(a[0],b[0]),right:Math.max(a[0],b[0]),top:Math.min(a[1],b[1]),bottom:Math.max(a[1],b[1])};});
        return {link,rects};
      }).filter(item=>item.rects.length);
      const placed=[];
      for(const {link,rects} of rectangles){
        const control=referenceRenderer(link.index);if(!control)continue;
        referenceLayer.appendChild(control);
        const fullWidth=Math.ceil(control.getBoundingClientRect?.().width||62);
        const top=Math.min(...rects.map(r=>r.top)),columnLeft=Math.min(...rects.map(r=>r.left));
        const column=rectangles.filter(item=>Math.abs(Math.min(...item.rects.map(r=>r.left))-columnLeft)<24);
        const right=Math.max(...column.flatMap(item=>item.rects.map(r=>r.right)));
        const neighbor=rectangles.flatMap(item=>item.rects).filter(r=>r.left>right&&r.top<top+26&&r.bottom>top-3).reduce((edge,r)=>Math.min(edge,r.left),lastViewport.width);
        // Use the column's whitespace. Very narrow gutters get a compact label;
        // when neither label fits, use the viewer gutter outside the PDF page.
        const gap=neighbor-right-10,compact=gap<fullWidth;
        let left=right+6,y=top-4,width=compact?38:fullWidth;
        if(gap<width){left=lastViewport.width+6;width=fullWidth;}
        while(placed.some(r=>r.left<left+width&&r.right>left&&r.top<y+24&&r.bottom>y))y+=24;
        placed.push({left,right:left+width,top:y,bottom:y+24});
        if(compact&&gap>=38)control.classList.add('reference-backlink-compact');
        Object.assign(control.style,{position:'absolute',left:left+'px',top:y+'px',maxWidth:width+'px'});
      }
    }
    function drawCitations(){
      closeNavigationChoices();
      citationLayer.replaceChildren();
      if(!lastViewport)return;
      for(const link of citationLinks){
        for(const span of (link.anchor?.sourceSpans||[]).filter(s=>s.page===pageNumber)){
          const a=lastViewport.convertToViewportPoint(span.x,span.y),b=lastViewport.convertToViewportPoint(span.x+span.width,span.y+span.height);
          const button=document.createElement('button');button.type='button';button.className='pdf-citation-link';button.dataset.citationGroup=link.groupID;
          if(Number.isInteger(link.memberIndex))button.dataset.citationMember=String(link.memberIndex);
          button.setAttribute('aria-label','查看引用：'+link.raw);button.title='查看引用与对应参考文献';
          Object.assign(button.style,{left:Math.min(a[0],b[0])+'px',top:Math.min(a[1],b[1])+'px',width:Math.max(3,Math.abs(a[0]-b[0]))+'px',height:Math.max(3,Math.abs(a[1]-b[1]))+'px'});
          button.addEventListener('click',event=>{event.stopPropagation();onCitation?.(link.groupID,button,link.memberIndex);});citationLayer.appendChild(button);
        }
      }
      const overlaps=(a,b)=>Math.min(a[2],b[2])>Math.max(a[0],b[0])&&Math.min(a[3],b[3])>Math.max(a[1],b[1]);
      const occupied=citationLinks.flatMap(link=>(link.anchor?.sourceSpans||[]).filter(s=>s.page===pageNumber).map(s=>[s.x,s.y,s.x+s.width,s.y+s.height]));
      for(const link of navigation.filter(link=>link.page===pageNumber)){
        if(!Array.isArray(link.rect)||link.rect.length!==4||!link.rect.every(Number.isFinite)||occupied.some(rect=>overlaps(rect,link.rect)))continue;
        occupied.push(link.rect);
        const a=lastViewport.convertToViewportPoint(link.rect[0],link.rect[1]),b=lastViewport.convertToViewportPoint(link.rect[2],link.rect[3]);
        const button=document.createElement('button');button.type='button';button.className='pdf-citation-link pdf-navigation-link';button.dataset.pdfNavigation=link.kind;
        button.setAttribute('aria-label','转至：'+(link.label||'文档内部位置'));button.title=link.label||'转至文档内部位置';
        Object.assign(button.style,{left:Math.min(a[0],b[0])+'px',top:Math.min(a[1],b[1])+'px',width:Math.max(3,Math.abs(a[0]-b[0]))+'px',height:Math.max(3,Math.abs(a[1]-b[1]))+'px'});
        if((link.choices?.length||0)>1||link.unresolvedTargets?.length){button.setAttribute('aria-haspopup','dialog');button.addEventListener('click',event=>{event.stopPropagation();openNavigationChoices(link,button);});}
        else button.addEventListener('click',async event=>{event.stopPropagation();beforeNavigate?.(button);await navigate(link.destination);});citationLayer.appendChild(button);
      }
    }

    async function navigate(destination){
      if(!pdf||!destination||!Number.isInteger(destination.page)||destination.page<1||destination.page>pdf.numPages)return false;
      const document=pdf,token=loadSerial,page=await document.getPage(destination.page);
      if(pdf!==document||loadSerial!==token)return false;
      const viewport=page.getViewport({scale:1}),view=page.view||[0,0,viewport.width,viewport.height],r=destination.rect;
      const left=destination.left??view[0],top=destination.top??view[3];
      return locate({page:destination.page,sourceSpans:[r?{page:destination.page,x:r[0],y:r[1],width:r[2]-r[0],height:r[3]-r[1]}:{page:destination.page,x:left,y:top-10,width:Math.min(160,view[2]-left),height:10}]});
    }

    function clearPageError() {
      pageErrorEl.textContent = '';
      pageInput.removeAttribute('aria-invalid');
    }

    function updatePageControls() {
      pageInput.value = String(pageNumber);
      const label = labels?.[pageNumber - 1];
      const pageLabel=label&&label!==String(pageNumber)?label:'';
      pageLabelEl.textContent=pageLabel;
      pageLabelEl.setAttribute('data-i18n-source','');
      if(pageLabel){pageLabelEl.title=`文档页码：${pageLabel}`;pageLabelEl.setAttribute('aria-label',pageLabelEl.title);global.CitationI18n?.translateDOM(pageLabelEl);}
      else{pageLabelEl.removeAttribute('title');pageLabelEl.removeAttribute('aria-label');}
      clearPageError();updateOutline();
    }

    function showPageError(value) {
      pageErrorEl.textContent = `找不到页码“${String(value || '').trim()}”`;
      pageInput.setAttribute('aria-invalid', 'true');
    }

    async function goToPage(value) {
      if (!pdf) return false;
      const target = resolvePageNumber(value, labels, pdf.numPages);
      if (!target) { showPageError(value); return false; }
      pageNumber = target;outlineNavigation=null;
      await render();
      return true;
    }

    async function render() {
      if (!pdf) return;
      const serial = ++renderSerial;delete canvas.dataset.pdfPage;
      activeRenderTask?.cancel();
      activeTextLayer?.cancel?.();
      const page = await pdf.getPage(pageNumber);
      if (serial !== renderSerial || !pdf) return;
      const available = Math.max(320, stage.clientWidth - 28);
      const base = page.getViewport({ scale: 1 });
      const scale = Math.min(1.6, available / base.width) * zoom;
      const viewport = page.getViewport({ scale });
      lastViewport=viewport;
      const ratio = Math.min(2, global.devicePixelRatio || 1);
      canvas.width = Math.floor(viewport.width * ratio);
      canvas.height = Math.floor(viewport.height * ratio);
      canvas.style.width = viewport.width + 'px';
      canvas.style.height = viewport.height + 'px';
      surface.style.width = viewport.width + 'px';
      surface.style.height = viewport.height + 'px';
      surface.style.setProperty('--total-scale-factor', String(scale));
      const context = canvas.getContext('2d', { alpha: false });
      const task = page.render({ canvasContext: context, viewport, transform: ratio === 1 ? null : [ratio, 0, 0, ratio, 0, 0] });
      activeRenderTask = task;
      try { await task.promise; }
      catch (error) { if (error?.name === 'RenderingCancelledException') return; throw error; }
      finally { if (activeRenderTask === task) activeRenderTask = null; }
      if (serial !== renderSerial) return;
      textLayer.replaceChildren();
      const content = await getTextContentCompat(page);
      const layer = new pdfjs.TextLayer({ textContentSource: content, container: textLayer, viewport });
      activeTextLayer=layer;
      await layer.render();
      if (serial !== renderSerial) return;
      highlightLayer.replaceChildren();
      highlightLayer.style.width = viewport.width + 'px';
      highlightLayer.style.height = viewport.height + 'px';
      const spans = (selectedAnchor?.sourceSpans || []).filter(span => span.page === pageNumber);
      for (const span of spans) {
        const p1 = viewport.convertToViewportPoint(span.x, span.y);
        const p2 = viewport.convertToViewportPoint(span.x + span.width, span.y + span.height);
        const rect = [p1[0], p1[1], p2[0], p2[1]];
        const marker = document.createElement('span');
        marker.className = 'pdf-source-highlight' + (selectedAnchor.decoration === 'underline' ? ' pdf-source-underline' : '');
        marker.style.left = Math.min(rect[0], rect[2]) + 'px';
        marker.style.top = Math.min(rect[1], rect[3]) + 'px';
        marker.style.width = Math.max(3, Math.abs(rect[2] - rect[0])) + 'px';
        marker.style.height = Math.max(3, Math.abs(rect[3] - rect[1])) + 'px';
        highlightLayer.appendChild(marker);
      }
      totalEl.textContent = pdf.numPages;
      zoomEl.textContent = Math.round(zoom * 100) + '%';
      updatePageControls();
      drawCitations();drawReferenceLinks();canvas.dataset.pdfPage=String(pageNumber);
      return true;
    }

    async function load(bytes, pageLabels, sourceLines) {
      const token=++loadSerial;
      renderSerial++;activeRenderTask?.cancel();activeTextLayer?.cancel?.();
      selectedAnchor=null;citationLinks=[];onCitation=null;referenceLinks=[];referenceRenderer=null;lastViewport=null;citationLayer.replaceChildren();referenceLayer.replaceChildren();setOutline(null);
      searchPages = null;
      searchIndex = null;
      if(sourceLines?.length){
        const pages=new Map();
        for(const line of sourceLines){
          if(!line.text||!line.sourceSpans?.length)continue;
          const number=line.page||line.sourceSpans[0].page;
          if(!pages.has(number))pages.set(number,[]);
          pages.get(number).push(line);
        }
        if(pages.size)searchPages=Promise.resolve([...pages].sort(([a],[b])=>a-b).map(([,lines])=>combineLines(lines)));
      }
      if (!bytes?.byteLength) return;
      if (loadingTask) await loadingTask.destroy();
      pdfjs = await loadPdfJs();
      if(token!==loadSerial)return;
      labels = pageLabels || null;
      pageNumber = selectedAnchor?.page || selectedAnchor?.sourceSpans?.[0]?.page || 1;
      zoom = 1;
      const nextTask=pdfjs.getDocument(documentOptions(new Uint8Array(bytes).slice()));loadingTask=nextTask;
      const nextPdf=await nextTask.promise;
      if(token!==loadSerial){await nextTask.destroy();return;}
      pdf = nextPdf;
      startOutlineTracking();
      pageNumber = Math.max(1, Math.min(pdf.numPages, pageNumber));
      totalEl.textContent = pdf.numPages;
      updatePageControls();
      await render();
    }

    let searchPages = null;
    let searchIndex = null;
    async function search(query) {
      if (!pdf || !global.CitationDocumentSearch) return [];
      const document = pdf;
      if (!searchPages) {
        const pending = (async () => {
          const blocks = [];
          for (let number = 1; number <= document.numPages; number++) {
            if(pdf!==document)return [];
            const page = await document.getPage(number);
            const content = await getTextContentCompat(page);
            blocks.push(combineLines(pageLines(page, number, labels?.[number - 1] || String(number), content)));
            if(number%4===0)await new Promise(resolve=>setTimeout(resolve,0));
          }
          return blocks;
        })();
        searchPages=pending;
        pending.catch(()=>{if(searchPages===pending){searchPages=null;searchIndex=null;}});
      }
      const blocks = await searchPages;
      if (pdf !== document) return [];
      if(!searchIndex)searchIndex=global.CitationDocumentSearch.createIndex(blocks,{ignoreWhitespace:true});
      return searchIndex.find(query);
    }
    function clearSearch() {
      if (!selectedAnchor?.searchMatch) return;
      selectedAnchor = null;
      highlightLayer.replaceChildren();
    }

    async function locate(anchor) {
      if (!anchor) return;
      outlineNavigation=null;
      selectedAnchor = anchor;
      if (!pdf) return;
      const target = anchor.page || anchor.sourceSpans?.[0]?.page || 1;
      pageNumber = Math.max(1, Math.min(pdf.numPages, target));
      const rendered = await render();
      if (!rendered || selectedAnchor !== anchor) return;
      const marker = highlightLayer.querySelector('.pdf-source-highlight');
      // The page can be taller than the document pane. Scroll to the actual source
      // position after painting, rather than leaving citations below the fold.
      if(marker&&anchor.sectionID){const bounds=outlineReadingBounds();marker.style.scrollMarginTop=Math.max(0,bounds.line-bounds.clipTop)+'px';}
      (marker || stage).scrollIntoView({ block: marker&&!anchor.sectionID ? 'center' : 'start', inline: 'nearest', behavior: 'instant' });
      if(anchor.sectionID)outlineNavigation={id:anchor.sectionID,page:pageNumber,top:surface.getBoundingClientRect().top,height:lastViewport.height};
      updateOutline();scheduleOutline();
    }

    toolbar.addEventListener('click', event => {
      const action = event.target.closest('[data-pdf-action]')?.dataset.pdfAction;
      if (!action || !pdf) return;
      if (action === 'prev') pageNumber = Math.max(1, pageNumber - 1);
      if (action === 'next') pageNumber = Math.min(pdf.numPages, pageNumber + 1);
      if (action === 'out') zoom = Math.max(0.6, zoom - 0.15);
      if (action === 'in') zoom = Math.min(2.5, zoom + 0.15);
      if (action === 'go') { goToPage(pageInput.value); return; }
      render();
    });

    pageInput.addEventListener('keydown', event => {
      if (event.key !== 'Enter') return;
      event.preventDefault();
      goToPage(pageInput.value);
    });

    async function destroy() {
      removeOutlineDismiss();
      stopOutlineTracking();
      setOutline(null);loadSerial++;activeTextLayer?.cancel?.();citationLinks=[];onCitation=null;referenceLinks=[];referenceRenderer=null;lastViewport=null;citationLayer.replaceChildren();referenceLayer.replaceChildren();
      activeRenderTask?.cancel();
      searchPages = null;
      searchIndex = null;
      renderSerial++;
      const oldTask=loadingTask;
      pdf = null;
      loadingTask = null;
      selectedAnchor = null;
      canvas.width = canvas.height = 0;
      textLayer.replaceChildren();
      highlightLayer.replaceChildren();
      if(oldTask)await oldTask.destroy();
    }

    function getReadingPosition(){const scroll=container.closest?.('.td-doc-scroll')||stage;return {page:pageNumber,zoom,top:scroll.scrollTop||0,left:scroll.scrollLeft||0};}
    async function restoreReadingPosition(position){if(!pdf||!position||position.page>pdf.numPages)return false;const document=pdf,token=loadSerial;pageNumber=position.page;zoom=position.zoom;selectedAnchor=null;outlineNavigation=null;const rendered=await render();if(!rendered||pdf!==document||token!==loadSerial)return false;const scroll=container.closest?.('.td-doc-scroll')||stage;scroll.scrollTop=position.top;scroll.scrollLeft=position.left;updateOutline();scheduleOutline();return true;}
    return { load, locate, search, clearSearch, goToPage, render, destroy,setOutline,getReadingPosition,restoreReadingPosition,hasDocument:()=>Boolean(pdf),setCitationLinks(links,callback){citationLinks=links||[];onCitation=callback;drawCitations();},setReferenceLinks(links,renderer){referenceLinks=links||[];referenceRenderer=renderer;drawReferenceLinks();}, get pageNumber() { return pageNumber; } };
  }

  global.CitationPdfImporter = Object.freeze({ parse, documentFromLines, createViewer, loadPdfJs, resolvePageNumber, resolveDestination, sourceRangeSpans });
})(window);
