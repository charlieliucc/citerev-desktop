'use strict';
// Rebuild a bounded, data-only report. No renderer HTML or executable code crosses IPC.
// Review options and reference systems are validated against the structures declared by the
// shared Web modules, so the exported PDF keeps the same mode notes, system hint and citation
// counts the page shows. Every field added by Web 1.3 stays optional for older reports.
const { names: systemNames } = require('../web/js/consistency-engine');
const review = require('../web/js/review-modes');
const REVIEW_MODES = new Set(Object.keys(review.modes));
const REVIEW_CHECKS = new Set(review.checks.map(check => check.id));
function normalizeSnapshot(data) {
  if (!data || typeof data !== 'object' || JSON.stringify(data).length > 5000000) throw new Error('报告数据无效或超过 5 MB。');
  const str = value => { if (typeof value !== 'string' || value.length > 100000) throw new Error('报告文本格式无效。'); return value; };
  const count = value => { if (!Number.isInteger(value) || value < 0 || value > 1000000) throw new Error('报告计数无效。'); return value; };
  const array = value => { if (!Array.isArray(value) || value.length > 20000) throw new Error('报告列表格式无效。'); return value; };
  const runs = value => array(value).map(part=>{
    if(!part||typeof part!=='object'||Array.isArray(part)||part.italic!=null&&typeof part.italic!=='boolean'||part.literal!=null&&typeof part.literal!=='boolean')throw new Error('报告文字格式无效。');
    return {text:str(part.text),...(part.italic===true?{italic:true}:{}),...(part.literal===true?{literal:true}:{})};
  });
  const issue = value => ({ tag: str(value.tag), quote: str(value.quote || ''), desc: str(value.desc), page: value.page == null ? null : count(value.page),
    ...(value.quoteRuns!=null?{quoteRuns:runs(value.quoteRuns)}:{}),...(value.descRuns!=null?{descRuns:runs(value.descRuns)}:{}),
    ...(value.literal===true?{literal:true}:{}),...(value.literalDescription===true?{literalDescription:true}:{}),
    ...(value.confidence==='low'?{confidence:'low'}:{}),...(['open','resolved','ignored'].includes(value.reviewStatus)?{reviewStatus:value.reviewStatus}:{}),
    ...(value.reviewNote!=null?{reviewNote:str(value.reviewNote)}:{}),...(value.check!=null?{check:str(value.check)}:{}) });
  const reviewOptions = value => {
    if (value == null) return null;
    if (typeof value !== 'object' || Array.isArray(value) || !REVIEW_MODES.has(value.mode)) throw new Error('报告检查模式无效。');
    const checks = {};
    if (value.checks != null) {
      if (typeof value.checks !== 'object' || Array.isArray(value.checks)) throw new Error('报告检查项无效。');
      for (const [id, enabled] of Object.entries(value.checks)) {
        if (!REVIEW_CHECKS.has(id) || typeof enabled !== 'boolean') throw new Error('报告包含未知的检查项。');
        checks[id] = enabled;
      }
    }
    const languagePolicy=value.languagePolicy||value.chinese;
    if(languagePolicy!=null&&((languagePolicy.language!=null&&!['zh','en','ja','ko','fr','de','es','ru'].includes(languagePolicy.language))||!['follow','skip','separate'].includes(languagePolicy.mode)||typeof languagePolicy.profileID!=='string'||languagePolicy.profileID.length>64))throw new Error('多语言条目设置无效。');
    return { ...(languagePolicy?{languagePolicy:{mode:languagePolicy.mode,language:languagePolicy.language||'zh',profileID:languagePolicy.profileID}}:{}),mode: value.mode, name: str(value.name || ''), checks, revision: value.revision == null ? 0 : count(value.revision) };
  };
  const system = value => {
    if (value == null) return null;
    if (typeof value !== 'object' || Array.isArray(value) || !Object.hasOwn(systemNames, value.id)) throw new Error('报告引用体系无效。');
    const counts = {};
    if (value.counts != null) {
      if (typeof value.counts !== 'object' || Array.isArray(value.counts)) throw new Error('报告引用体系无效。');
      for (const [id, amount] of Object.entries(value.counts)) {
        if (!Object.hasOwn(systemNames, id)) throw new Error('报告引用体系无效。');
        counts[id] = count(amount);
      }
    }
    return { id: value.id, name: systemNames[value.id], counts };
  };
  if (typeof data.verificationIncluded !== 'boolean') throw new Error('报告核验状态无效。');
  if(data.reportScope!=null&&!['full','format'].includes(data.reportScope))throw new Error('问题清单范围无效。');
  if(data.locale!=null&&!['zh-CN','en-US'].includes(data.locale))throw new Error('Invalid report language.');
  if(data.generatedAtISO!=null&&(typeof data.generatedAtISO!=='string'||data.generatedAtISO.length>40||!Number.isFinite(Date.parse(data.generatedAtISO))))throw new Error('Invalid report date.');
  const options = reviewOptions(data.local.reviewOptions);
  const dominant = system(data.local.system);
  let formatSummary;
  if(data.local.formatSummary!=null){
    const value=data.local.formatSummary;
    if(!['skip','separate'].includes(value.mode)||!['zh','en','ja','ko','fr','de','es','ru'].includes(value.language||'zh'))throw new Error('格式检查摘要无效。');
    formatSummary={mode:value.mode,mainRule:str(value.mainRule),alternateRule:str(value.alternateRule??value.chineseRule??''),language:value.language||'zh'};
    for(const key of ['total','main','separate','skipped','uncertain','unchecked'])formatSummary[key]=count(value[key]);
    if(formatSummary.main+formatSummary.separate+formatSummary.skipped+formatSummary.unchecked!==formatSummary.total||formatSummary.uncertain>formatSummary.total)throw new Error('格式检查摘要计数无效。');
  }
  return {
    refCount: count(data.refCount), ruleName: str(data.ruleName), fileName: str(data.fileName), generatedAt: str(data.generatedAt), verificationIncluded: data.verificationIncluded,
    ...(data.locale?{locale:data.locale}:{}),...(data.generatedAtISO?{generatedAtISO:data.generatedAtISO}:{}),
    ...(data.reportScope?{reportScope:data.reportScope}:{}),
    local: { ...(formatSummary?{formatSummary}:{}),fullIssues: array(data.local.fullIssues).map(issue), formatIssues: array(data.local.formatIssues).map(issue),
      citations: array(data.local.citations).map(c => ({ key: str(c.key || ''), raw: str(c.raw || ''), year: str(c.year || ''), authors: array(c.authors || []).map(a => ({ surname: str(a.surname || '') })),
        ...(c.correspondence!=null?{correspondence:str(c.correspondence)}:{}),...(c.refIDs?{refIDs:array(c.refIDs).map(str)}:{}),...(c.manualConfirmed?{manualConfirmed:true}:{}) })),
      ...(options ? { reviewOptions: options } : {}), ...(dominant ? { system: dominant } : {}),
      ...(data.local.ruleID!=null ? {ruleID:str(data.local.ruleID)} : {}),
      ...(data.local.ruleVersion!=null ? {ruleVersion:str(data.local.ruleVersion)} : {}),
      ...(data.local.manualCorrections?{manualCorrections:array(data.local.manualCorrections).map(x=>({kind:str(x.kind||'')}))}:{}),
      ...(data.local.reviewKey?{reviewKey:str(data.local.reviewKey)}:{}) },
    distribution: array(data.distribution).map(d => ({ title: str(d.title), subtitle: str(d.subtitle), items: array(d.items).map(item => ({ label: str(item.label), count: count(item.count) })) })),
    verification: array(data.verification).map(v => ({ original: str(v.original), status: ['matched', 'review', 'unmatched'].includes(v.status) ? v.status : 'review', score: count(v.score),
      error: str(v.error || ''), sources: array(v.sources).map(str), checks: array(v.checks).map(c => ({label: str(c.label),value: str(c.value),status:c.status === 'match' ? 'match' : 'mismatch'})),
      record: { url: v.record?.url && /^https?:\/\//i.test(v.record.url) ? str(v.record.url) : '' } }))
  };
}
module.exports = { normalizeSnapshot };
