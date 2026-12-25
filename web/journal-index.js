(function (global) {
  'use strict';
  // Compare complete names only. Typography, case and “&”/“and” differences
  // are harmless; abbreviations and partial/fuzzy names must not create tags.
  const normalize = name => String(name || '')
    .replace(/&(?:amp|#38|#x26);/gi, '&')
    .normalize('NFKD').replace(/\p{M}/gu, '').toLowerCase()
    .replace(/&/g, ' and ').replace(/[^\p{L}\p{N}]+/gu, ' ').trim();
  const catalog = global.CitationJournalCatalog2025;
  if (!catalog) throw new Error('2025 SCI/SSCI 期刊数据未加载');
  const index = new Map();
  for (const label of ['SCI', 'SSCI']) {
    for (const name of catalog[label]) {
      const key = normalize(name);
      const tags = index.get(key) || [];
      if (!tags.includes(label)) tags.push(label);
      index.set(key, tags);
    }
  }
  global.CitationJournalIndex = Object.freeze({
    year: catalog.year,
    lookup(name) { return [...(index.get(normalize(name)) || [])]; }
  });
})(window);
