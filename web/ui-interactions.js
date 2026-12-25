/* Movement follows the current accessibility preference, including changes while open. */
(function(global){
  'use strict';
  global.CitationMotion=Object.freeze({scrollBehavior(){return global.matchMedia?.('(prefers-reduced-motion: reduce)').matches?'instant':'smooth';}});
})(window);
