/* Shared JSON data contract used by the Web runtime and Electron main process. */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.CitationRuleProfile = factory();
})(typeof window === 'object' ? window : globalThis, function () {
  'use strict';
  const defaults = {
    headingKeywords: ['references', 'reference list', 'references cited', 'bibliography', 'bibliographies', 'works cited', 'works consulted', 'literature cited', 'sources consulted', 'sources referenced', '参考文献'],
    nonRefMarkers: ['response to feedback', '本次修改', '本次修订', '修订', '修改', '反馈', 'reviewer', 'comment', 'comments', 'revision', "editor's comment", 'note', '说明', '回复'],
    ignoreLeadingArticles: ['a', 'an', 'the'], etAlThreshold: 3, narrativeUsesAnd: true,
    useAmpersandForLastTwo: true, noEtAlInRefList: true, doiUrlPrefix: 'https://doi.org/',
    pageNotation: 'pp.', referenceOrder: 'author-year', referenceTypeLabel: '参考文献'
  };
  const builtIn = { schemaVersion: 1, id: 'apa7', name: 'APA 7th（内置）', version: '1.0.0', config: defaults };
  const plain = value => value !== null && typeof value === 'object' && !Array.isArray(value);
  const clone = value => JSON.parse(JSON.stringify(value));
  function validate(profile, { allowBuiltIn = false } = {}) {
    const errors = [];
    const fail = message => errors.push(message);
    const checkKeys = (object, allowed, label) => {
      for (const key of Object.keys(object)) if (!allowed.includes(key)) fail(`${label} 包含不支持的字段：${key}`);
    };
    function dangerous(value) {
      if (!value || typeof value !== 'object') return false;
      return Object.keys(value).some(key => ['__proto__', 'prototype', 'constructor'].includes(key) || dangerous(value[key]));
    }
    if (!plain(profile)) return { ok: false, errors: ['规则必须是 JSON 对象。'] };
    if (dangerous(profile)) fail('规则包含禁止的属性。');
    if (JSON.stringify(profile).length > 262144) fail('规则大小不得超过 256 KB。');
    checkKeys(profile, ['schemaVersion', 'id', 'name', 'version', 'description', 'baseStyle', 'ruleType', 'config', 'rules'], '规则');
    if (profile.schemaVersion !== 1) fail('schemaVersion 必须为 1。');
    if (typeof profile.id !== 'string' || !/^[a-z0-9][a-z0-9._-]{0,63}$/i.test(profile.id)) fail('id 必须是 1–64 位字母、数字、点、下划线或连字符。');
    if (typeof profile.name !== 'string' || !profile.name.trim() || profile.name.length > 120) fail('name 必须是 1–120 位名称。');
    for (const key of ['description', 'version']) if (profile[key] !== undefined && (typeof profile[key] !== 'string' || profile[key].length > 2000)) fail(`${key} 格式无效。`);
    if (profile.id === 'apa7') {
      if (!allowBuiltIn || profile.baseStyle !== undefined || profile.ruleType !== undefined) fail('apa7 是保留的内置 ID。');
    } else if (profile.ruleType === 'independent') {
      if (profile.baseStyle !== undefined || !plain(profile.rules) || !plain(profile.config)) fail('独立规则需要 config 和 rules，且不能设置 baseStyle。');
    } else if (profile.baseStyle !== 'apa7' || profile.ruleType !== undefined || profile.rules !== undefined) fail('APA 参数规则须设置 baseStyle: "apa7"；独立规则须设置 ruleType: "independent"。');
    if (profile.config !== undefined) {
      if (!plain(profile.config)) fail('config 必须是对象。');
      else {
        checkKeys(profile.config, Object.keys(defaults), 'config');
        for (const [key, value] of Object.entries(profile.config)) {
          if (Array.isArray(defaults[key])) {
            if (!Array.isArray(value) || value.length > 50 || value.some(x => typeof x !== 'string' || !x.trim() || x.length > 120)) fail(`${key} 必须是最多 50 项的短字符串数组。`);
          } else if (typeof defaults[key] === 'boolean') { if (typeof value !== 'boolean') fail(`${key} 必须是布尔值。`); }
          else if (key === 'etAlThreshold') { if (!Number.isInteger(value) || value < 2 || value > 50) fail('etAlThreshold 必须是 2–50 的整数。'); }
          else if (typeof value !== 'string' || !value || value.length > 120) fail(`${key} 必须是短字符串。`);
        }
        if (profile.config.referenceOrder && !['author-year', 'year-author', 'appearance'].includes(profile.config.referenceOrder)) fail('referenceOrder 无效。');
        if (profile.config.doiUrlPrefix && !/^https:\/\/[a-z0-9.-]+\/$/i.test(profile.config.doiUrlPrefix)) fail('doiUrlPrefix 必须是 HTTPS 前缀。');
      }
    }
    if (plain(profile.rules)) {
      const groups = ['reference', 'inTextStructural', 'inTextStyle'];
      checkKeys(profile.rules, groups, 'rules');
      let count = 0;
      const ids = new Set();
      for (const group of groups) {
        const rules = profile.rules[group] || [];
        if (!Array.isArray(rules)) { fail(`rules.${group} 必须是数组。`); continue; }
        count += rules.length;
        for (const rule of rules) {
          if (!plain(rule)) { fail('检查项必须是对象。'); continue; }
          checkKeys(rule, ['id', 'pattern', 'flags', 'condition', 'severity', 'label', 'message', 'color'], '检查项');
          if (typeof rule.id !== 'string' || !/^[a-z0-9][a-z0-9._-]{0,63}$/i.test(rule.id) || ids.has(rule.id)) fail('检查项 id 无效或重复。');
          ids.add(rule.id);
          if (typeof rule.pattern !== 'string' || !rule.pattern || rule.pattern.length > 2000) fail('pattern 必须是 1–2000 位字符串。');
          if (rule.flags !== undefined && (typeof rule.flags !== 'string' || !/^(?!.*(.).*\1)[imsu]*$/.test(rule.flags))) fail('flags 只支持不重复的 i、m、s、u。');
          if (!['mustMatch', 'mustNotMatch'].includes(rule.condition)) fail('condition 必须是 mustMatch 或 mustNotMatch。');
          if (rule.severity !== undefined && !['bad', 'warn'].includes(rule.severity)) fail('severity 必须是 bad 或 warn。');
          if (rule.color !== undefined && !['style', 'mismatch'].includes(rule.color)) fail('color 必须是 style 或 mismatch。');
          for (const key of ['message', 'label']) if (rule[key] !== undefined && (typeof rule[key] !== 'string' || rule[key].length > 2000)) fail(`${key} 格式无效。`);
          try { new RegExp(rule.pattern, rule.flags === undefined ? 'i' : rule.flags); } catch (_) { fail(`检查项 ${rule.id || ''} 的正则表达式无效。`); }
        }
      }
      if (count > 120) fail('检查项总数不得超过 120。');
    }
    return { ok: errors.length === 0, errors };
  }
  return Object.freeze({ builtIn, defaults, validate, clone });
});
