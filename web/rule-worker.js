/* RegExp evaluation runs off the UI thread; its owner enforces a timeout. */
'use strict';
self.onmessage = ({ data }) => {
  try {
    const result = {};
    for (const group of ['reference', 'inTextStructural', 'inTextStyle']) {
      const rules = (data.rules[group] || []).map(rule => ({ ...rule, regex: new RegExp(rule.pattern, rule.flags === undefined ? 'i' : rule.flags) }));
      result[group] = data[group].map(text => rules.flatMap(({ regex, ...rule }) => {
        const matches = regex.test(text);
        return (rule.condition === 'mustMatch' ? !matches : matches) ? [rule] : [];
      }));
    }
    self.postMessage({ result });
  } catch (error) { self.postMessage({ error: error.message }); }
};
