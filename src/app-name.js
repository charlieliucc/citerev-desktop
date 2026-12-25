'use strict';

function appDisplayName(languages) {
  const language = languages[0] || 'en';
  return /^zh(?:[-_]|$)/i.test(language) ? '引用审查' : 'Citerev';
}

module.exports = { appDisplayName };
