'use strict';
// Reuse canonical questions, answer scales and keys. Context-specific wording
// belongs to this test only, even when the underlying component is shared.
const translations = require('./overrides.json');
const newsletterEdition = '2027-01-01.1';
const wording = L => translations[L.lang] || {};
function merge(base, patch) {
  if (!patch) return base;
  const result = Array.isArray(base) ? base.slice() : {...base};
  for (const [k,v] of Object.entries(patch)) {
    result[k] = typeof v === 'string' ? v : merge(base?.[k],v);
  }
  return result;
}
const questionnaire = L => merge(L.content.bigfive, wording(L).bigfive);
module.exports = { wording, merge, questionnaire, newsletterEdition };
