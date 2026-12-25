/* Isolated local-only batch runner. It never mounts or replaces the active review document. */
(function(root){
  'use strict';
  root.CitationBatch=Object.freeze({async run(source,config,signal){
    await root.CitationRuleRuntime.ready;
    root.CitationReviewSession.setScope(config.reviewScope);
    root.CitationReviewSession.setPersistence(false);
    root.CitationReviewSession.clearScope();
    root.CitationReviewSession.importRecords(config.reviews||[]);
    root.CitationReview.change(config.reviewOptions,false);
    root.dispatchEvent(new CustomEvent('cr:rule-bundle',{detail:{activeID:config.ruleProfile.id,profiles:[config.ruleProfile]}}));
    const file=new File([source.bytes],source.name),pdf=/\.pdf$/i.test(source.name);
    const parsed=await root.CitationAnalysis.parseFile(file,()=>pdf?root.CitationPdfImporter.parse(file,null,{signal,scope:'batch-import'}):root.CitationReportEngine.parseDocx(file),{signal});
    if(signal.aborted)throw Object.assign(new Error('批量检查已停止'),{name:'AbortError'});
    const document={...parsed,fileName:file.name,sourceType:pdf?'pdf':'word',fullText:parsed.text||'',bodyText:parsed.body||'',referencesText:parsed.references||'',pdfBytes:pdf?source.bytes:null,docxBytes:pdf?null:source.bytes};
    const {reviewData,...local}=await root.CitationReportEngine.localAnalysis(document.bodyText,(document.referenceBlocks||[]).map(x=>x.text),document.referenceBlocks,document.bodyBlocks,{signal,scope:'batch-analysis',sourceID:document.sourceID,includeReviewData:true});
    const snapshot={refCount:local.blocks.length,local,verification:[],distribution:root.CitationReportEngine.distribution(local),ruleName:local.ruleName,fileName:file.name,generatedAt:new Date().toLocaleString(root.CitationI18n.locale),generatedAtISO:new Date().toISOString(),locale:root.CitationI18n.locale,verificationIncluded:false};
    const {pdfBytes,docxBytes,...parsedDocument}=document;
    return {document:parsedDocument,reviewData,reviews:root.CitationReviewSession.exportDocument(document),snapshot};
  },cancel(){root.CitationAnalysis.cancelAll();root.CitationRuleRuntime.cancel();}});
})(window);
