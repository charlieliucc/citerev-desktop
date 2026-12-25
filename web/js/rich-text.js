(function (global) {
  'use strict';
  // All clipboard HTML stays local. Only canonical text/formatting nodes leave
  // this module; source attributes, CSS, URLs and resource nodes never do.
  const blockTags = new Set(['DIV', 'P', 'LI', 'H1', 'H2', 'H3', 'H4', 'H5', 'H6', 'BLOCKQUOTE', 'PRE', 'TR']);
  const tags = [...blockTags].map(tag => tag.toLowerCase()).concat(['br', 'span', 'em', 'i', 'strong', 'b', 'u', 'sup', 'sub', 'a', 'ul', 'ol', 'table', 'thead', 'tbody', 'tfoot', 'td', 'th']);
  const initialStyle = () => ({ italic: 'unknown', bold: false, underline: false, vertical: '' });
  function styleFor(node, inherited, evidence) {
    const next = { ...inherited }, tag = node.tagName;
    const marker = evidence && node.getAttribute('data-cr-italic');
    if (['unknown', 'roman'].includes(marker) && next.italic !== 'italic') next.italic = marker;
    if (tag === 'EM' || tag === 'I') next.italic = 'italic';
    if (tag === 'STRONG' || tag === 'B') next.bold = true;
    if (tag === 'U') next.underline = true;
    if (tag === 'SUP' || tag === 'SUB') next.vertical = tag.toLowerCase();
    const css = node.style;
    if (/^(italic|oblique)(\s|$)/.test(css.fontStyle)) next.italic = 'italic';
    else if (css.fontStyle === 'normal') next.italic = 'roman';
    if (/^(bold|bolder)$/.test(css.fontWeight) || Number(css.fontWeight) >= 600) next.bold = true;
    else if (/^(normal|lighter)$/.test(css.fontWeight) || (css.fontWeight && Number(css.fontWeight) < 600)) next.bold = false;
    if (css.textDecorationLine) next.underline = css.textDecorationLine.split(/\s+/).includes('underline');
    if (['super', 'sub', 'baseline'].includes(css.verticalAlign)) next.vertical = { super: 'sup', sub: 'sub', baseline: '' }[css.verticalAlign];
    return next;
  }
  function appendRun(parent, text, style) {
    if (!text) return;
    let content = document.createTextNode(text);
    const wrap = tag => { const el = document.createElement(tag); el.appendChild(content); content = el; };
    if (style.vertical) wrap(style.vertical);
    if (style.underline) wrap('u');
    if (style.bold) wrap('strong');
    if (style.italic === 'italic') wrap('em');
    else { wrap('span'); content.setAttribute('data-cr-italic', style.italic); }
    parent.appendChild(content);
  }
  function sanitize(html, { evidence = true } = {}) {
    if (!global.DOMPurify?.isSupported) {
      // A missing sanitizer must never enable raw HTML insertion.
      const out = document.createElement('div'); out.textContent = String(html || ''); return out.innerHTML;
    }
    const source = global.DOMPurify.sanitize(String(html || ''), {
      ALLOWED_TAGS: tags, ALLOWED_ATTR: evidence ? ['style', 'data-cr-italic'] : ['style'],
      ALLOW_DATA_ATTR: false, ALLOW_ARIA_ATTR: false, RETURN_DOM_FRAGMENT: true,
      FORBID_TAGS: ['script', 'style', 'iframe', 'object', 'embed', 'svg', 'math', 'template', 'noscript', 'img', 'video', 'audio', 'source', 'link', 'meta', 'input', 'textarea', 'select', 'button', 'form'],
      FORBID_CONTENTS: ['script', 'style', 'iframe', 'object', 'svg', 'math', 'template', 'noscript', 'textarea', 'select', 'button']
    });
    const out = document.createElement('div');
    function copy(node, parent, inherited) {
      if (node.nodeType === Node.TEXT_NODE) { appendRun(parent, node.nodeValue || '', inherited); return; }
      if (node.nodeType !== Node.ELEMENT_NODE) return;
      const style = styleFor(node, inherited, evidence);
      if (node.tagName === 'BR') { parent.appendChild(document.createElement('br')); return; }
      let next = parent;
      if (blockTags.has(node.tagName)) { next = document.createElement('div'); parent.appendChild(next); }
      if (['TD', 'TH'].includes(node.tagName) && node.previousElementSibling) appendRun(next, ' ', style);
      node.childNodes.forEach(child => copy(child, next, style));
    }
    source.childNodes.forEach(node => copy(node, out, initialStyle()));
    return out.innerHTML;
  }
  function plainHtml(text) {
    const out = document.createElement('div');
    String(text || '').replace(/\r\n?/g, '\n').split('\n').forEach(text => {
      const line = document.createElement('div'); appendRun(line, text, initialStyle());
      if (!text) line.appendChild(document.createElement('br'));
      out.appendChild(line);
    });
    return out.innerHTML;
  }
  function lines(html) {
    const box = document.createElement('div'); box.innerHTML = sanitize(html);
    const result = []; let line = document.createElement('div');
    const flush = () => { if (line.textContent.trim()) result.push(line); line = document.createElement('div'); };
    function visit(node, inherited) {
      if (node.nodeType === Node.TEXT_NODE) {
        (node.nodeValue || '').split(/\r?\n/).forEach((text, i) => { if (i) flush(); appendRun(line, text, inherited); }); return;
      }
      if (node.nodeType !== Node.ELEMENT_NODE) return;
      if (node.tagName === 'BR') { flush(); return; }
      const block = blockTags.has(node.tagName); if (block) flush();
      const style = styleFor(node, inherited, true);
      node.childNodes.forEach(child => visit(child, style));
      if (block) flush();
    }
    box.childNodes.forEach(node => visit(node, initialStyle())); flush(); return result;
  }
  function lineInfo(element) {
    let raw = ''; const styles = [];
    function visit(node, inherited) {
      if (node.nodeType === Node.TEXT_NODE) {
        const text = node.nodeValue || ''; raw += text;
        for (let i = 0; i < text.length; i++) styles.push(inherited);
      } else if (node.nodeType === Node.ELEMENT_NODE) {
        const style = styleFor(node, inherited, true); node.childNodes.forEach(child => visit(child, style));
      }
    }
    visit(element, initialStyle());
    const start = raw.length - raw.trimStart().length, end = raw.trimEnd().length, text = raw.slice(start, Math.max(start, end));
    const ranges = (key, value) => {
      const result = []; let begin = -1;
      for (let i = 0; i <= text.length; i++) {
        const matches = i < text.length && styles[start + i][key] === value;
        if (matches && begin < 0) begin = i;
        if (!matches && begin >= 0) { result.push([begin, i]); begin = -1; }
      }
      return result;
    };
    const italicStyleRanges = ['italic', 'roman', 'unknown'].flatMap(state => ranges('italic', state).map(r => [...r, state])).sort((a, b) => a[0] - b[0]);
    return { text, rawText: text, html: sanitize(element.innerHTML), italics: ranges('italic', 'italic'), bolds: ranges('bold', true), underlines: ranges('underline', true), superscripts: ranges('vertical', 'sup'), subscripts: ranges('vertical', 'sub'), italicStyleRanges, styleInfoAvailable: italicStyleRanges.some(r => r[2] !== 'unknown'), page: null };
  }
  function referenceBlocks(html) {
    const infos = lines(html).map(lineInfo);
    const groups = global.CitationReferenceSplitter?.groupReferenceLines(infos, x => x.text) || infos.map(x => [x]);
    return groups.map(group => {
      const result = { text: '', html: group.map(x => x.html).join('<br>'), page: null };
      const keys = ['italics', 'bolds', 'underlines', 'superscripts', 'subscripts', 'italicStyleRanges']; keys.forEach(k => result[k] = []);
      for (const item of group) {
        if (result.text) { const i = result.text.length; result.text += ' '; result.italicStyleRanges.push([i, i + 1, 'unknown']); }
        const offset = result.text.length; result.text += item.text;
        keys.forEach(k => result[k].push(...item[k].map(([s, e, ...rest]) => [s + offset, e + offset, ...rest])));
      }
      result.rawText = result.text; result.styleInfoAvailable = result.italicStyleRanges.some(r => r[2] !== 'unknown'); return result;
    });
  }
  function insert(editor, html) {
    editor.focus();
    const selection = global.getSelection();
    if (!selection?.rangeCount || !editor.contains(selection.getRangeAt(0).commonAncestorContainer)) {
      const range = document.createRange(); range.selectNodeContents(editor); range.collapse(false); selection?.removeAllRanges(); selection?.addRange(range);
    }
    // Preserve browser undo and input events; the inserted HTML is canonical.
    document.execCommand('insertHTML', false, html);
  }
  function bind(editor) {
    for (const type of ['paste', 'drop']) editor.addEventListener(type, event => {
      const data = type === 'paste' ? event.clipboardData : event.dataTransfer;
      if (type === 'drop' && data?.files?.length) { event.preventDefault(); return; }
      event.preventDefault();
      const html = data?.getData('text/html');
      insert(editor, html ? sanitize(html, { evidence: false }) : plainHtml(data?.getData('text/plain') || ''));
    });
    editor.addEventListener('dragover', event => event.preventDefault());
  }
  global.CitationRichText = Object.freeze({ sanitize, plainHtml, lines, lineInfo, referenceBlocks, bind });
})(window);
