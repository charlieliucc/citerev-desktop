/* Render the imported Word file with docx-preview and attach CiteRev comments
 * to its text nodes without replacing the document's layout or styles.
 */
(function (global) {
  'use strict';

  const normalize = value => String(value || '').replace(/\s+/g, ' ').trim().toLowerCase();
  const escapeRegExp = value => value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

  async function localBytes(data) {
    // JSZip checks instanceof in its own window; workspace bytes may come from
    // the parent iframe realm. Rebuild the view here, preserving slice offsets.
    if (ArrayBuffer.isView(data)) return new Uint8Array(new Uint8Array(data.buffer, data.byteOffset, data.byteLength));
    const type = Object.prototype.toString.call(data);
    if (type === '[object ArrayBuffer]') return new Uint8Array(data);
    if ((type === '[object Blob]' || type === '[object File]') && typeof data.arrayBuffer === 'function') return new Uint8Array(await data.arrayBuffer());
    throw new TypeError('Word 文件数据类型不受支持，请重新导入 .docx 文件。');
  }

  function findParagraph(paragraphs, text, start) {
    const needle = normalize(text);
    if (!needle) return -1;
    const prefix = needle.slice(0, Math.min(needle.length, 32));
    for (let i = start; i < paragraphs.length; i++) {
      const visible = normalize(paragraphs[i].textContent);
      if (visible === needle || visible.startsWith(needle) || (prefix.length >= 8 && visible.startsWith(prefix))) return i;
    }
    return -1;
  }

  function textPosition(haystack, needle, occurrence) {
    let from = 0, found = -1;
    for (let i = 0; i <= occurrence; i++) {
      found = haystack.indexOf(needle, from);
      if (found < 0) break;
      from = found + needle.length;
    }
    if (found >= 0) return [found, found + needle.length];
    const pattern = new RegExp(needle.trim().split(/\s+/).map(escapeRegExp).join('\\s+'), 'g');
    let match;
    for (let i = 0; (match = pattern.exec(haystack)); i++) {
      if (i === occurrence) return [match.index, match.index + match[0].length];
    }
    return null;
  }

  function normalizedPositions(text) {
    const chars=[],positions=[];
    for(let i=0;i<text.length;i++){
      if(/\s/.test(text[i])){if(chars.length&&chars.at(-1)!==' '){chars.push(' ');positions.push(i);}}
      else {chars.push(text[i]);positions.push(i);}
    }
    if(chars.at(-1)===' '){chars.pop();positions.pop();}
    return {text:chars.join(''),positions};
  }

  function paragraphPositions(paragraph) {
    let logical='',rawOffset=0;const starts=[],ends=[];
    function visit(node){
      if(node.nodeType===Node.TEXT_NODE){for(let i=0;i<node.nodeValue.length;i++){logical+=node.nodeValue[i];starts.push(rawOffset);ends.push(++rawOffset);}}
      else if(node.nodeName==='BR'){logical+=' ';starts.push(rawOffset);ends.push(rawOffset);}
      else node.childNodes.forEach(visit);
    }
    visit(paragraph);
    const map=normalizedPositions(logical);
    return {text:map.text,positions:map.positions.map(i=>starts[i]),ends:map.positions.map(i=>ends[i])};
  }

  function markText(paragraph, quote, occurrence, id, className, title, citationGroup, citationMember, positionOverride, referenceIndex) {
    if (!quote) return false;
    const walker = document.createTreeWalker(paragraph, NodeFilter.SHOW_TEXT);
    const nodes = [];
    let node, length = 0;
    while ((node = walker.nextNode())) {
      const start = length;
      length += node.nodeValue.length;
      nodes.push({ node, start, end: length });
    }
    const text = nodes.map(item => item.node.nodeValue).join('');
    const position = positionOverride || textPosition(text, quote, occurrence);
    if (!position) return false;
    const [start, end] = position;
    for (const item of nodes.reverse()) {
      if (item.end <= start || item.start >= end) continue;
      const localStart = Math.max(start, item.start) - item.start;
      const localEnd = Math.min(end, item.end) - item.start;
      const selected = item.node.splitText(localStart);
      selected.splitText(localEnd - localStart);
      const mark = document.createElement('span');
      mark.className = citationGroup?'docx-text-mark citation-text-link':Number.isInteger(referenceIndex)?`docx-text-mark docx-reference-range ${id?'hl '+className:''}`:`hl docx-text-mark ${className}`;
      if(Number.isInteger(referenceIndex))mark.dataset.referenceIndex=String(referenceIndex);
      if(citationGroup){mark.dataset.citationGroup=citationGroup;if(Number.isInteger(citationMember))mark.dataset.citationMember=String(citationMember);mark.tabIndex=0;mark.setAttribute('role','button');mark.setAttribute('aria-label','查看引用与对应参考文献');}
      else mark.dataset.cmid = id;
      mark.title = title || '';
      selected.replaceWith(mark);
      mark.appendChild(selected);
    }
    return true;
  }

  function footerPageFields(paragraph) {
    let visible = '';
    const fields = [];
    const stack = [];
    function visit(node) {
      if (!node || node.type === 'deleted') return;
      if (node.type === 'text') { visible += node.text || ''; return; }
      if (node.type === 'instruction') {
        if (stack.length) stack[stack.length - 1].instruction += node.text || '';
        return;
      }
      if (node.type === 'complexField') {
        if (node.charType === 'begin') stack.push({ instruction: '', start: null });
        else if (node.charType === 'separate' && stack.length) stack[stack.length - 1].start = visible.length;
        else if (node.charType === 'end' && stack.length) {
          const field = stack.pop();
          if (/^\s*PAGE(?:\s|\\|$)/i.test(field.instruction) && field.start != null && visible.length > field.start) {
            fields.push({ start: field.start, end: visible.length });
          }
        }
        return;
      }
      if (node.type === 'simpleField') {
        const start = visible.length;
        (node.children || []).forEach(visit);
        if (/^\s*PAGE(?:\s|\\|$)/i.test(node.instruction || '') && visible.length > start) {
          fields.push({ start, end: visible.length });
        }
        return;
      }
      (node.children || []).forEach(visit);
    }
    visit(paragraph);
    return { visible, fields };
  }

  function replaceTextRange(paragraph, start, end, replacement) {
    const walker = document.createTreeWalker(paragraph, NodeFilter.SHOW_TEXT);
    let node, cursor = 0, first = null, last = null;
    while ((node = walker.nextNode())) {
      const next = cursor + node.nodeValue.length;
      if (!first && start >= cursor && start < next) first = { node, offset: start - cursor };
      if (end > cursor && end <= next) { last = { node, offset: end - cursor }; break; }
      cursor = next;
    }
    if (!first || !last) return;
    if (first.node === last.node) {
      const value = first.node.nodeValue;
      first.node.nodeValue = value.slice(0, first.offset) + replacement + value.slice(last.offset);
      return;
    }
    const range = document.createRange();
    range.setStart(first.node, first.offset);
    range.setEnd(last.node, last.offset);
    range.deleteContents();
    range.insertNode(document.createTextNode(replacement));
  }

  function updateFooterPageFields(container, documentModel) {
    const descriptors = [];
    for (const part of documentModel?.parts || []) {
      if (!/^word\/footer[^/]*\.xml$/i.test(part.path || '')) continue;
      function visit(node) {
        if (node?.type === 'paragraph') {
          const descriptor = footerPageFields(node);
          if (descriptor.fields.length) descriptors.push(descriptor);
        } else (node?.children || []).forEach(visit);
      }
      visit(part.rootElement);
    }
    if (!descriptors.length) return;
    [...container.querySelectorAll('section.docx')].forEach((sheet, index) => {
      sheet.querySelectorAll('footer p').forEach(paragraph => {
        const descriptor = descriptors.find(item => item.visible === paragraph.textContent);
        if (!descriptor) return;
        for (const field of [...descriptor.fields].sort((a, b) => b.start - a.start)) {
          replaceTextRange(paragraph, field.start, field.end, String(index + 1));
        }
      });
    });
  }

  function create(container, options = {}) {
    let generation = 0;
    let rendered = false;
    let pendingAnnotations = null,outlineToolbar=null,referenceRenderer=null;
    function drawReferenceLinks(){
      container.querySelector('.word-reference-links')?.remove();
      if(!rendered||!referenceRenderer)return;
      const layer=document.createElement('div');layer.className='word-reference-links';layer.setAttribute('data-source-ui','');
      const origin=container.getBoundingClientRect();
      container.appendChild(layer);
      for(let index=0;index<(pendingAnnotations?.referenceBlocks?.length||0);index++){
        const target=container.querySelector(`[data-reference-index="${index}"]`),rect=target?.getClientRects()[0];
        if(!rect)continue;
        const control=referenceRenderer(index);if(!control)continue;
        const edge=target.closest('article')?.getBoundingClientRect().right||rect.right;
        Object.assign(control.style,{position:'absolute',left:(edge-origin.left+container.scrollLeft+8)+'px',top:(rect.top-origin.top+container.scrollTop-3)+'px'});layer.appendChild(control);
      }
    }
    const referenceResizeObserver=new ResizeObserver(drawReferenceLinks);referenceResizeObserver.observe(container);

    function bindSourceParagraphs(documentModel) {
      if(!global.CitationDocxImporter?.fromDocument)return;
      const imported=global.CitationDocxImporter.fromDocument(documentModel),sources=imported.paragraphs;
      if(options.showOutline !== false) showNativeOutline(imported.nativeOutline);
      const rendered=[...container.querySelectorAll('section.docx > article p')];
      let cursor=0;
      for(const source of sources){
        const target=source.displayText || '';
        if(!target){if(rendered[cursor]&&!normalize(rendered[cursor].textContent))cursor++;continue;}
        let consumed=0;
        for(let i=cursor;i<rendered.length;i++){
          const visible=paragraphPositions(rendered[i]).text;
          if(!visible)continue;
          // Only exact source fragments receive offset mappings. A field or a
          // note marker can change rendered text; legacy quote search handles it.
          const start=target[consumed]===' '?consumed+1:consumed;
          if(!target.slice(start).startsWith(visible)){if(consumed)break;continue;}
          rendered[i].dataset.wordParagraphId=source.paragraphID;
          rendered[i].dataset.wordSourceStart=String(start);
          rendered[i].dataset.wordSourceEnd=String(start+visible.length);
          if(source.listLabel)rendered[i].dataset.wordListLabel=consumed===0?source.listLabel:'';
          consumed=start+visible.length;cursor=i+1;
          if(consumed>=target.length)break;
        }
      }
    }

    function showNativeOutline(outline){
      outlineToolbar?.remove();outlineToolbar=null;
      if(!outline?.headings?.length)return;
      const toolbar=document.createElement('div'),details=document.createElement('details'),summary=document.createElement('summary'),panel=document.createElement('nav'),root=document.createElement('ol');
      toolbar.className='docx-source-toolbar';details.className='pdf-outline';summary.textContent='目录';summary.setAttribute('aria-label','打开 Word 大纲');panel.className='pdf-outline-panel';panel.setAttribute('aria-label','Word 原生大纲');
      details.append(summary,panel);panel.appendChild(root);toolbar.appendChild(details);const nodes=new Map(),lists=new Map();
      for(const h of outline.headings){
        const li=document.createElement('li'),button=document.createElement('button'),title=document.createElement('span');button.type='button';button.dataset.wordSection=h.id;title.textContent=h.title;button.appendChild(title);li.appendChild(button);nodes.set(h.id,li);
        const parent=nodes.get(h.parentID);
        if(parent){if(!lists.has(h.parentID)){const list=document.createElement('ol');parent.appendChild(list);lists.set(h.parentID,list);}lists.get(h.parentID).appendChild(li);}else root.appendChild(li);
        button.addEventListener('click',()=>{
          const paragraph=container.querySelector(`[data-word-paragraph-id="${h.paragraphID}"]`);if(!paragraph)return;
          panel.querySelectorAll('[aria-current]').forEach(b=>b.removeAttribute('aria-current'));button.setAttribute('aria-current','location');details.open=false;summary.focus({preventScroll:true});
          paragraph.scrollIntoView({block:'center',inline:'nearest',behavior:'instant'});paragraph.classList.remove('flash-hl');void paragraph.offsetWidth;paragraph.classList.add('flash-hl');
        });
      }
      details.addEventListener('toggle',()=>{if(!details.open)return;
      const rect=details.getBoundingClientRect(),below=global.innerHeight-rect.bottom-18,above=rect.top-18,flip=below<160&&above>below;
      panel.style.top=flip?'auto':'calc(100% + 8px)';panel.style.bottom=flip?'calc(100% + 8px)':'auto';
      panel.style.maxHeight=Math.max(80,Math.min(420,flip?above:below))+'px';
      panel.style.left=Math.min(0,global.innerWidth-16-rect.left-Math.min(320,global.innerWidth-48))+'px';
      });
      details.addEventListener('keydown',event=>{if(event.key==='Escape'){event.preventDefault();details.open=false;summary.focus({preventScroll:true});}});
      container.before(toolbar);outlineToolbar=toolbar;
    }

    function markSource(source,start,end,id,classes,title,group,member,referenceIndex) {
      let marked=false;
      for(const r of source.wordSourceRanges || []){
        if(r.start>=end||r.end<=start||r.displayStart==null)continue;
        const a=r.displayStart+Math.max(0,start-r.start),b=r.displayEnd-Math.max(0,r.end-end);
        const paragraphs=container.querySelectorAll(`[data-word-paragraph-id="${r.paragraphID}"]`);
        for(const p of paragraphs){
          const base=Number(p.dataset.wordSourceStart),limit=Number(p.dataset.wordSourceEnd);
          const left=Math.max(a,base)-base,right=Math.min(b,limit)-base;
          if(right<=left)continue;
          const raw=p.textContent,map=paragraphPositions(p),s=map.positions[left],e=map.ends[right-1];
          if(!Number.isInteger(s)||!Number.isInteger(e))continue;
          marked=markText(p,raw.slice(s,e),0,id,classes,title,group,member,[s,e],referenceIndex)||marked;
          if(Number(source.page)>0)p.dataset.sourcePage=String(source.page);
        }
      }
      return marked;
    }

    function clearMarks() {
      container.querySelector('.word-reference-links')?.remove();
      container.querySelectorAll('.docx-text-mark').forEach(mark => {
        const parent = mark.parentNode;
        mark.replaceWith(...mark.childNodes);
        parent?.normalize();
      });
      container.querySelectorAll('.docx-reference-mark').forEach(paragraph => {
        paragraph.classList.remove('docx-reference-mark', 'hl', 'hl-unused', 'hl-format', 'hl-low', 'hl-resolved', 'active', 'flash-hl');
        delete paragraph.dataset.cmid;
        delete paragraph.dataset.cmids;
      });
      container.querySelectorAll('[data-source-page]').forEach(paragraph => { delete paragraph.dataset.sourcePage; });
      container.querySelectorAll('[data-reference-index]').forEach(paragraph => { delete paragraph.dataset.referenceIndex; });
    }

    function applyAnnotations() {
      if (!rendered || !pendingAnnotations) return;
      clearMarks();
      const { bodyText, bodyParagraphs, bodyRanges, referenceBlocks, referenceMarks, citations } = pendingAnnotations;
      const paragraphs = [...container.querySelectorAll('section.docx > article p')];
      const mappedBody = [];
      let bodyCursor = 0, textCursor = 0;
      for (const source of bodyParagraphs || []) {
        const index = findParagraph(paragraphs, source.displayText || source.text, bodyCursor);
        const start = bodyText.indexOf(source.text, textCursor);
        const end = start < 0 ? textCursor + source.text.length : start + source.text.length;
        mappedBody.push({ source, element: index < 0 ? null : paragraphs[index], start: start < 0 ? textCursor : start, end });
        if (index >= 0 && Number(source.page) > 0) paragraphs[index].dataset.sourcePage = String(source.page);
        textCursor = end;
        if (index >= 0) bodyCursor = index + 1;
      }
      let lastEnd = -1;
      for (const range of [...(bodyRanges || [])].sort((a, b) => a.s - b.s)) {
        if (range.s < lastEnd) continue;
        lastEnd = range.e;
        let found = false;
        for (const item of mappedBody) {
          if (range.e <= item.start || range.s >= item.end) continue;
          const localStart = Math.max(0, range.s - item.start);
          const localEnd = Math.min(item.source.text.length, range.e - item.start);
          if(markSource(item.source,localStart,localEnd,range.id,range.cls,range.tip)){found=true;continue;}
          if(!item.element)continue;
          const quote = item.source.text.slice(localStart, localEnd);
          const preceding = item.source.text.slice(0, localStart);
          const occurrence = quote ? preceding.split(quote).length - 1 : 0;
          found = markText(item.element, quote, occurrence, range.id, range.cls, range.tip) || found;
        }
        if (!found) {
          const quote = bodyText.slice(range.s, range.e).trim();
          const note = [...container.querySelectorAll('section.docx > ol p, section.docx > footer p')].find(p => p.textContent.includes(quote));
          if (note) markText(note, quote, 0, range.id, range.cls, range.tip);
        }
      }

      for(const cite of citations||[])for(const [start,end] of cite.memberSourceRanges||cite.sourceRanges||[[cite.start,cite.end]])for(const item of mappedBody){
        if(start>=item.end||end<=item.start)continue;
        const a=Math.max(0,start-item.start),b=Math.min(item.source.text.length,end-item.start),quote=item.source.text.slice(a,b),occurrence=item.source.text.slice(0,a).split(quote).length-1;
        if(markSource(item.source,a,b,'','','查看引用与对应参考文献',cite.groupID,cite.memberIndex))continue;
        if(!item.element)continue;
        markText(item.element,quote,occurrence,'','','查看引用与对应参考文献',cite.groupID,cite.memberIndex);
      }
      let refCursor = 0;
      (referenceBlocks || []).forEach((block, index) => {
        const mark = referenceMarks?.[index];
        if(markSource(block,0,block.text.length,mark?.id || '',(mark?.classes || []).join(' '),'',null,null,index))return;
        const candidate = String(block.text || '').slice(0, 32);
        const found = findParagraph(paragraphs, candidate, refCursor);
        if (found < 0) return;
        refCursor = found + 1;
        paragraphs[found].dataset.referenceIndex = String(index);
        if (Number(block.page) > 0) paragraphs[found].dataset.sourcePage = String(block.page);
        if (!mark?.id) return;
        const paragraph = paragraphs[found];
        paragraph.classList.add('hl', 'docx-reference-mark', ...mark.classes);
        paragraph.dataset.cmid = mark.id;
        paragraph.dataset.cmids = mark.ids;
      });
      drawReferenceLinks();
    }

    async function load(data) {
      outlineToolbar?.remove();outlineToolbar=null;
      const token = ++generation;
      rendered = false;
      delete container.dataset.rendered;
      const stage = document.createElement('div');
      stage.className = 'docx-render-stage';
      stage.textContent = '正在渲染 Word 原文档…';
      container.replaceChildren(stage);
      if (!global.docx?.renderAsync) throw new Error('Word 渲染模块未加载。');
      const bytes = await localBytes(data);
      if (token !== generation) return;
      const documentModel = await global.docx.renderAsync(bytes, stage, null, {
        ignoreLastRenderedPageBreak: false,
        useBase64URL: true,
        renderAltChunks: false,
        renderComments: false
      });
      if (token !== generation) return;
      updateFooterPageFields(stage, documentModel);
      bindSourceParagraphs(documentModel);
      rendered = true;
      container.dataset.rendered = 'true';
      applyAnnotations();
    }

    return Object.freeze({
      load,
      annotate(annotations) { pendingAnnotations = annotations; applyAnnotations(); },
      setReferenceLinks(renderer){referenceRenderer=renderer;drawReferenceLinks();},
      clear() { outlineToolbar?.remove();outlineToolbar=null;generation++; rendered = false; pendingAnnotations = null; referenceRenderer=null;delete container.dataset.rendered; container.replaceChildren(); },
      get rendered() { return rendered; }
    });
  }

  global.CitationDocxViewer = Object.freeze({ create });
})(window);
