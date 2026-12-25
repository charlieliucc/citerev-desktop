/* Application parsing worker; independent of the PDF.js rendering worker. */
'use strict';
self.window=self;
importScripts('./citation-tokens.js?v=20261219-citations1','./consistency-engine.js?v=20261219-citations1','./reference-splitter.js?v=20261219-citations1','./pdf-import.js?v=20261219-citations1');
self.onmessage=event=>{
  const {id,type,payload}=event.data;
  try{
    const profile=payload.profile;
    if(profile)self.CitationRuleRuntime={activeID:profile.id,isHeading:text=>(profile.config?.headingKeywords||[]).some(heading=>String(text).replace(/^\s*[\d.)#*\-–—]*\s*|\s*[.:：-]*\s*$/g,'').toLocaleLowerCase()===heading.toLocaleLowerCase()),isEndHeading:text=>profile.id!=='apa7'&&(profile.config?.nonRefMarkers||[]).some(heading=>String(text).trim().toLocaleLowerCase()===heading.toLocaleLowerCase())};
    else delete self.CitationRuleRuntime;
    self.postMessage({id,stage:type==='structure'?'references':'correspondence'});
    const result=type==='structure'?self.CitationPdfImporter.documentFromLines(payload.lines,payload.pageCount,payload.pageLabels):self.CitationConsistency.analyze(payload.body,payload.blocks,payload.options);
    self.postMessage({id,result});
  }catch(error){self.postMessage({id,error:error.message||String(error)});}
};
