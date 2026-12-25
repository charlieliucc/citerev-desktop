/* US English presentation catalog. Source keys are canonical UI messages, never document text. */
(function(root,factory){
  if(typeof module==='object'&&module.exports)module.exports=factory();else root.CitationEnglish=factory();
})(typeof window==='object'?window:globalThis,function(){return [
// Decision basis dialog. Source excerpts remain opaque.
["对应关系","Reference match"],
["识别与规则","Recognition and rules"],
["查看原文与判定证据","Review the source text and supporting evidence"],
["作者或年份尚未可靠识别，请对照原文核对。","The authors or year have not been reliably recognized. Review the source text."],
["上一条参考文献","Previous reference"],
["参考文献对照","Reference comparison"],
["判定依据","Why was this flagged?"],
["检查原文","Checked source text"],
["本次判定","Finding"],
["识别信息","Recognized information"],
["识别作者","Recognized authors"],
["识别年份","Recognized year"],
["识别编号","Recognized label"],
["识别方式","Recognition method"],
["检查依据","Check basis"],
["PDF 内部链接","Internal PDF link"],
["Word 内部链接","Internal Word link"],
["参考文献作者反查","Reference author lookup"],
["表格单元格识别","Table cell recognition"],
["作者与年份词元召回","Author and year token retrieval"],
["姓氏与年份检索","Surname and year lookup"],
["当前参考文献","Current reference"],
["对应参考文献","Corresponding reference"],
["候选参考文献","Candidate reference"],
["对照参考文献","Reference for comparison"],
["低置信度提示，请结合原文复核。","Low-confidence finding. Review it against the source text."],
["本次结果未保留更详细的判定说明，请对照原文复核。","This result does not retain a more detailed explanation. Review it against the source text."],
["条目或引用边界尚未确认，请先核对识别范围。","The reference or citation boundary is uncertain. Review the recognized range first."],
["已人工确认对应关系；作者、年份及格式差异仍需分别核对。","The correspondence was confirmed manually. Review author, year, and formatting differences separately."],
["在本次已识别的参考文献中未找到对应条目，请核对参考文献区域及条目切分。","No corresponding entry was found in the references recognized by this check. Review the reference region and entry boundaries."],
["此条目的作者、年份或边界尚需核对。","Review this entry’s authors, year, or boundary."],
["图表引用待核对", "Review figure/table mentions"],
["已识别此图表题注，但正文中的编号范围或对应关系存在歧义，暂不能确认已引用；请核对。", "A figure or table caption was found, but a number range or its target in the body is ambiguous. Review the mention before confirming a match."],
["已识别或疑似此图表题注，未在已识别的正文中发现独立提及。题注自身、图表目录和其他图表内的提及不计为正文引用；请核对。", "A possible figure or table caption was found without a separate mention in the recognized body text. Captions, lists of figures/tables, and text within other visuals do not count as body mentions. Please review."],
// APA 7 Manual refinements; document excerpts remain opaque.
["同年消歧", "Same-year disambiguation"],
["年份字母待核对", "Review year suffix"],
["同姓第一作者消歧", "First-author surname disambiguation"],
["机构缩写冲突", "Conflicting group abbreviations"],
["机构缩写未定义", "Undefined group abbreviation"],
["机构缩写使用待核对", "Review group abbreviation use"],
["定位符上下文待核对", "Review locator context"],
["叙事引用年份待核对", "Review narrative citation year"],
["直接引语定位待核对", "Review direct-quotation locator"],
["引用年份顺序", "Citation date order"],
["版本信息待核对", "Review edition information"],
["二次来源待核对", "Review secondary source"],
["已识别 as cited in，但其后的实际来源作者或出版年份尚不完整，暂不确认对应关系；请核对二次来源，不要用原始来源的年份代替。", "Recognized as cited in, but the consulted source's authors or publication date are incomplete. Review the secondary source before confirming a match; do not substitute the original source's year."],
["版本年份顺序", "Edition date order"],
["原版年份不一致", "Original publication year differs"],
["机构作者", "Group author"],
["外文题名", "Title in another language"],
["跨文字排序", "Ordering across writing systems"],
["文章编号", "Article number"],
["数据库链接", "Database link"],
["重复来源", "Repeated source name"],
["整体网站", "Whole website"],
["斜体：附加说明", "Italics: additional information"],
["斜体：文章标题", "Italics: article title"],
["出版状态", "Publication status"],
["版本年份", "Edition dates"],
["在线连续出版物（报纸/博客）", "Online periodical (newspaper or blog)"],
["未识别类型（DOI 不决定作品类型）", "Uncertain type (a DOI does not determine the category)"],
["期刊文章（在线优先发表）", "Journal article (advance online publication)"],
["检索日期不能代替出版日期；尚不能据此确认参考文献缺失。", "A retrieval date cannot replace a publication date. This alone does not establish a missing reference."],
["个人通讯通常只在正文引用，不列入参考文献。请核对通讯日期和是否存在可供读者检索的公开版本。", "Personal communications normally appear only in the text. Check the communication date and whether a publicly retrievable version exists."],
["et al. 不能只代替一位作者；此处应列出全部作者。", "et al. cannot stand for only one author. List all authors here."],
["该缩写无法区分同年作品，应至少列出前 {1} 位作者，并完整列出作者名单。", "This abbreviation does not distinguish the same-year works. Include all {1} authors."],
["该缩写无法区分同年作品，应至少列出前 {1} 位作者，再将余下至少两位作者缩写为 et al.。", "Include at least the first {1} authors to distinguish these works, then abbreviate the remaining two or more authors as et al."],
["此处可列前 {1} 位作者后使用 et al.；只有消歧后仍有至少两位作者可省略时才使用缩写。", "List the first {1} authors followed by et al. Use the abbreviation only when at least two authors remain after disambiguation."],
["对应作品作者不足当前缩写阈值，应列出全部作者。", "The work has fewer authors than the current abbreviation threshold. List all authors."],
["当前作者缩写对应多条同年文献；请核对完整作者名单及年份字母。若只有最后一位作者不同，应完整列出作者。", "This abbreviated form refers to multiple same-year works. Check the full author lists and year suffixes. If only the last author differs, list all authors."],
["二次引用使用 as cited in，参考文献只列实际读到的二级来源；原始来源年份已知时在正文列出。", "Use as cited in for a secondary citation. Include only the secondary source you read in the reference list; include the original source's year in the text if known."],
["双年份按原始出版年／所用版本出版年排列。", "Order the paired dates as original publication year / year of the version used."],
["正文的原始出版年与参考文献的 Original work published 年份不一致，请核对版本。", "The original publication year in the text differs from the reference's Original work published note. Check the edition."],
["正文使用双年份；请确认引用的是翻译本、再版还是重印，并补充相应的译者、原始年份或原出版信息。", "The citation uses paired dates. Confirm whether this is a translation, republication, or reprint, and provide the corresponding translator, original year, or original publication details."],
["标题以问号或感叹号结束时，不再追加句号。", "Do not add a period after a title ending in a question mark or exclamation point."],
["题名后的版次、卷次、报告编号或方括号说明使用正体；方括号内若是原文题名译文，请单独核对其样式。", "Use roman type for edition, volume, report numbers, and bracketed descriptions after the title. Review translated titles in brackets separately."],
["此条可能著录翻译本；确认后应列译者，并在条目末尾注明原始出版年。方括号译题不等于引用翻译本。", "This may be a translated edition. If confirmed, credit the translator and give the original publication year at the end. A translated title in brackets does not establish a translated edition."],
["重印作品需著录所读版本及原出版信息；仅写原始年份未必足够，请核对重印说明。", "A reprint needs information about the version read and the original publication. An original year alone may be insufficient; check the reprint note."],
["原始出版年晚于所用版本出版年，版本关系可能有误，请核对。", "The original publication year is later than the version used. Check the edition relationship."],
["已有在线优先发表版本时，日期项使用该版本的出版年份；in press 用于已接受但尚未出版的作品。", "Use the publication year of an advance online version. In press applies to an accepted work that has not yet been published."],
["条目同时含在线优先发表说明和卷期信息；请确认是否已有最终出版版本，并使用最终出版信息。", "This entry includes both an advance online note and volume/issue details. Check whether a final version is available and use its publication details."],
["同作者同年的条目可能重复或题名未完整识别；请先确认是否为不同作品，再分配年份字母。", "These same-author, same-year entries may be duplicates or have incomplete titles. Confirm that they are distinct works before assigning year suffixes."],
["同作者同年的不同作品应统一使用年份字母，并与正文一致。按可确认的日期和题名顺序，此条应为 {1}。", "Use consistent year suffixes for distinct works with the same authors and year, matching the in-text citations. The confirmed date/title order indicates {1} for this entry."],
["同作者同年的不同作品应统一使用年份字母，并与正文一致。当前排序证据不足，请人工确认 a/b/c 的分配。", "Use consistent year suffixes for distinct works with the same authors and year, matching the text. Ordering evidence is insufficient; review the a/b/c assignments manually."],
["此引用可能涉及同作者同年的多篇作品，应核对目标条目及与参考文献一致的年份字母。", "This citation may refer to multiple works by the same authors in the same year. Check the intended entry and its year suffix."],
["正文年份字母在相应的同作者同年参考文献组中未找到；请核对目标条目及字母。", "The in-text year suffix was not found in the corresponding same-author, same-year reference group. Check the intended work and suffix."],
["文献中存在同姓而完整名字缩写不同的第一作者。引用应包含可区分的完整缩写（{1}），即使出版年份不同也要保留。", "The references include first authors with the same surname but different full initials. Include distinguishing full initials ({1}) even when publication years differ."],
["参考文献作者项可能使用了机构缩写；确认机构身份后，应著录正式全称。", "The reference author may be an abbreviated group name. Confirm the group and provide its full official name."],
["同一缩写 {1} 指代多个机构，应在引用中使用各机构全称。", "The abbreviation {1} refers to multiple groups. Use their full names in citations."],
["此机构缩写早于其全称和缩写定义，请在首次使用时定义。", "This group abbreviation appears before its full-name definition. Define it on first use."],
["机构缩写已定义，后续引用通常使用该缩写；请确认此处是否为同一机构。", "The group abbreviation has been defined and is normally used thereafter. Confirm that this occurrence refers to the same group."],
["同一作者或相同 et al. 形式的多篇引用按无日期、年份从早到晚、待刊的顺序排列；同年作品按年份字母排列。", "Order multiple works by the same authors or the same et al. form as no date, chronological years, then in press; use year suffix order for the same year."],
["作品语言可能不同于论文写作语言；请核对是否需在原题名后用方括号给出译题。界面语言不决定译题要求。", "The work may be in a different language from the paper. Check whether a translated title in brackets is needed after the original title. Interface language does not determine this requirement."],
["非拉丁文字条目的排序需要结合转写、原文字保留方式和机构要求核对；不能将“英文在前、中文按拼音”视为 APA 的统一规定。", "Review non-Latin entries according to transliteration, original-script treatment, and institutional requirements. English first with Chinese in pinyin order is not a universal APA rule."],
["中英或其他文字混排的顺序需要结合转写方式及机构要求核对；“英文在前、中文按拼音”是当前比较策略，不是 APA 的统一规定。", "Review mixed-script ordering according to transliteration and institutional requirements. English first with Chinese in pinyin order is the current comparison strategy, not a universal APA rule."],
["此处仅提供定位符；请核对同一段前文是否已给出作者和年份。叙事引语后的单独页码可以合法，不应直接判为漏年份。", "Only a locator appears here. Check whether the same paragraph already provides the author and year. A page-only citation after a narrative quotation may be valid."],
["此处可能是省略年份的叙事引用。仅在同段已明确引用同一作品且不产生歧义时省略；涉及同作者多篇作品或新段落时应保留年份。", "This may be a narrative citation with the year omitted. Omit it only when the same work is already clear in the paragraph without ambiguity. Retain the year in a new paragraph or when multiple works by the same authors are cited."],
["此处可能是直接引语，请核对是否提供页码；无页码来源可用段落、章节名称或时间戳。引号也可能用于术语，不能据此直接认定缺少页码。", "This may be a direct quotation. Check its page number or an alternative paragraph, section, or timestamp locator. Quotation marks may instead identify a term, so missing pages cannot be assumed."],
["存在连续空格；PDF 的排版空隙不一定需要修改，请对照原文。", "Repeated spaces may come from PDF layout and do not necessarily need correction. Check the source."],
["该参考条目结尾缺少句号；请先确认末尾是否为来源信息。", "This entry may need a final period. First confirm that its ending is source information."],
["日期括号后应有句号，再进入题名。", "Place a period after the parenthesized date before the title."],
["检测到 doi: 前缀；APA 7 使用 DOI URL：https://doi.org/...。", "A doi: prefix was found. APA 7 uses the DOI URL format: https://doi.org/... ."],
["旧 DOI 解析器前缀应统一为 https://doi.org/。", "Replace the old DOI resolver prefix with https://doi.org/ ."],
["DOI URL 应使用 https://doi.org/ 前缀。", "Use the https://doi.org/ prefix for a DOI URL."],
["URL/DOI 后不额外添加句号；请确认该句号是否属于链接本身。", "Do not append a period after a URL or DOI. Check whether this period belongs to the link itself."],
["URL 末尾可能粘连了分隔标点，请核对完整链接，勿直接删除链接内部的符号。", "The URL may have trailing separator punctuation. Check the full link; do not remove punctuation that belongs inside it."],
["检测到裸 DOI，应写成 https://doi.org/ 加 DOI。", "A bare DOI was found. Add https://doi.org/ before it."],
["同一作品同时提供 DOI 和普通 URL 时通常只保留 DOI；请确认普通 URL 不是重印原作等另一来源。", "For the same work, normally retain only the DOI when both a DOI and an ordinary URL are given. Check whether the other URL instead identifies a separate source such as an original reprinted work."],
["该链接可能来自普通学术数据库或图书馆代理。普通数据库中无 DOI 的广泛可得作品通常不列数据库链接；数据库独有或限量传播作品有例外，请核对来源。", "This may be an academic database or library proxy link. Widely available works without DOIs normally omit ordinary database links; proprietary or limited-circulation works have exceptions. Check the source."],
["页码范围使用 en dash “–”，而不是连字符 “-”。", "Use an en dash (–) for a page range."],
["作者缩写应写为 et al.：et 后不加点，al 后加点，两词之间留空格。", "Write et al. with no period after et, a period after al, and a space between them."],
["未可靠识别作者或题名后的日期括号；允许年份、具体日期、n.d. 或 in press，请对照原文核对。", "The date after the author or title was not reliably identified. A year, specific date, n.d., or in press may be valid; check the source."],
["无日期应写为 {1}。", "For no date, use {1}."],
["准备中或已投稿但未接受的作品在日期项写完成年份；投稿状态放在题名后的方括号说明中。", "For work in preparation or submitted but not accepted, use its completion year as the date and place its status in a bracketed description after the title."],
["日期写法待核对：可使用年份、年月、年月日、季节或日期范围；不应从题名或检索日期推断出版日期。", "Review the date: a year, month, day, season, or date range may be appropriate. Do not infer publication dates from the title or retrieval date."],
["参考文献作者项不用 et al.：20 位以内列全；21 位及以上列前 19 位、省略号及最后一位。", "Do not use et al. in the reference author field. List up to 20 authors; for 21 or more, list the first 19, an ellipsis, and the final author."],
["标题大小写待核对：APA 使用 sentence case，首词、副标题首词和专有名词可大写；不能仅凭大写词数量认定错误。", "Review title capitalization. APA uses sentence case, capitalizing the first word, subtitle first word, and proper nouns. The number of capitalized words alone does not establish an error."],
["作者类型待核对：此处可能是个人全名、机构名、不可拆分的姓名或无作者作品的题名。仅确认是普通个人姓名后，才改为姓氏、名字缩写。", "Review the author type. This may be a full personal name, group name, inseparable name, or the title of a work without an author. Invert and abbreviate only a confirmed ordinary personal name."],
["21 位及以上作者应列前 19 位、省略号、最后一位；当前识别到省略号前 {1} 位、后 {2} 位，请核对作者名单。", "For 21 or more authors, list the first 19, an ellipsis, and the final author. Currently {1} authors were recognized before the ellipsis and {2} after it; check the list."],
["21 位及以上作者名单的省略号后不用 &。", "Do not use & after the ellipsis in a list of 21 or more authors."],
["已识别到超过 20 位作者；APA 7 应列前 19 位、省略号与最后一位。", "More than 20 authors were recognized. List the first 19, an ellipsis, and the final author."],
["个人作者名单的最后两位作者之间使用 &，而非 and。", "Use & before the final personal author in the reference list."],
["& 后应有空格。", "Add a space after &."],
["个人作者的名字缩写后保留句点。", "Retain a period after each personal author's initial."],
["独立名字缩写之间留一个空格；连字符名字保留连接号，例如 A.-J.，不在连接号旁添加空格。", "Put one space between separate initials. Retain hyphens in hyphenated names, such as A.-J., without spaces around the hyphen."],
["代际后缀位于名字缩写之后，并用逗号分隔，例如 Smith, J., Jr.。", "Place a generational suffix after the initials, separated by a comma, as in Smith, J., Jr."],
["编者角色使用 (Ed.) 或 (Eds.)，标记中保留句点。", "Use (Ed.) or (Eds.) for editor roles, retaining the period."],
["作者项的编者角色前不加额外逗号；单个编者用 (Ed.)，多个编者用 (Eds.)。", "Do not add an extra comma before the editor role in the author field. Use (Ed.) for one editor and (Eds.) for multiple editors."],
["作者项与日期括号之间不留多余逗号。", "Do not add an extra comma between the author field and the date."],
["出版信息待核对：请区分正式期刊、在线优先发表、报纸和博客；来源本来没有卷、期或页码时可以省略，不能仅凭未识别到字段补写。", "Review the publication category: journal, advance online publication, newspaper, or blog. Omit volume, issue, or pages when the source has none; do not invent unrecognized fields."],
["连续出版物的刊名应为斜体。", "Italicize the periodical title."],
["期号及其括号使用正体，卷号使用斜体。", "Use roman type for the issue number and parentheses, and italics for the volume."],
["期刊文章标题使用正体；期刊名和卷号使用斜体。", "Use roman type for the article title and italics for the journal title and volume."],
["卷号与期号括号之间不留空格，例如 39(3)。", "Do not put a space between the volume and issue parentheses, as in 39(3)."],
["已有来源证据显示本作品有期号，应在卷号后列出期号。", "Source evidence establishes an issue number for this work. Include it after the volume."],
["文章编号前的 Article 首字母大写，并在后面列出编号。", "Capitalize Article and follow it with the article number."],
["此字段可能是文章编号；确认后应在编号前写 Article，而不是将 PDF 内部页码写入参考文献。", "This may be an article number. If confirmed, precede it with Article; do not substitute the PDF's internal page numbers in the reference."],
["该数字可能是单页页码或文章编号；确认是文章编号后应加 Article，不能只按数字长度判断。", "This number may be a single page or article number. Add Article only after confirming the latter; digit count alone does not establish its type."],
["未可靠识别页码或文章编号；请核对来源是否实际提供这些字段。在线报纸、博客等可没有这些信息。", "Pages or an article number were not reliably recognized. Check whether the source provides them; online newspapers and blogs may omit them."],
["出版信息中的冒号可能表示出版地，也可能属于出版者名称；确认是出版地后再删除。APA 7 通常不列出版者所在地。", "A colon in the source may introduce a publisher location or belong to a publisher name. Remove a location only after confirming it; APA 7 normally omits publisher locations."],
["方括号中使用作品类型 Doctoral dissertation 或 Master’s thesis，而不是学位缩写 Ph.D.。", "Use Doctoral dissertation or Master's thesis in brackets rather than a degree abbreviation such as Ph.D."],
["未发表学位论文的方括号只写 Unpublished doctoral dissertation 或 Unpublished master’s thesis；授予机构放在方括号后的来源项。", "For an unpublished thesis, put only Unpublished doctoral dissertation or Unpublished master's thesis in brackets, then give the awarding institution as the source."],
["未发表学位论文应在方括号后的来源项列授予机构；若已公开于数据库或机构库，请先核对发表状态。", "For an unpublished thesis, give the awarding institution after the brackets. If it is publicly available in a database or repository, first check its publication status."],
["数据库或机构库中的学位论文在方括号内列论文类型和授予机构，例如 [Doctoral dissertation, University Name]。", "For a thesis in a database or repository, include the work type and awarding institution in brackets, as in [Doctoral dissertation, University Name]."],
["已公开的学位论文来源项应列数据库、机构库或档案名称；请核对该作品实际发布渠道。", "For a publicly available thesis, give the database, repository, or archive as the source. Check where the work was actually published."],
["ProQuest 学位论文应使用其学位论文数据库名称，而不是仅写 ProQuest。", "Give the name of ProQuest's dissertations and theses database rather than only ProQuest."],
["若数据库提供出版编号，应在题名后列 (Publication No. …)；尚未确认编号是否存在，请核对来源。", "If the database provides a publication number, include (Publication No. …) after the title. Its availability has not been confirmed; check the source."],
["书籍章节的章节标题使用正体，所在书籍的书名使用斜体。", "Use roman type for the chapter title and italics for the containing book title."],
["书籍章节所在书籍的书名应为斜体。", "Italicize the title of the book containing the chapter."],
["In 使用正体。", "Use roman type for In."],
["书籍章节页码范围前使用 pp.，单页前使用 p.。", "Use pp. before a chapter page range and p. before a single page."],
["同一括号中的附加信息按版次、卷次、页码的顺序列出，并用逗号分隔。", "Within the same parentheses, list edition, volume, and pages in that order, separated by commas."],
["来源项中的编者通常按名字缩写、姓氏排列；作者项中的姓名才使用姓氏在前的倒置形式。", "Editors in the source normally appear initials first, then surname. Invert names only in the author field."],
["作者与网站名相同，应省略重复的来源名称。", "Omit the website name when it is identical to the author."],
["作者与出版者相同，应省略重复的来源名称。", "Omit the publisher when it is identical to the author."],
["此来源可能随时间变化且未归档；确认后应在 URL 前列 Retrieved 日期, from。", "This source may change over time without an archived version. If confirmed, include Retrieved date, from before its URL."],
["该链接可能指向固定归档版本；稳定可检索的归档版本通常不需要检索日期。", "This link may identify a fixed archived version. A stable retrievable archive normally does not need a retrieval date."],
["普通 DOI 或 URL 前不需要 Retrieved from；动态且未归档的作品需要检索日期时，使用完整 Retrieved 日期, from。", "Do not put Retrieved from before an ordinary DOI or URL. When dynamic, unarchived content needs a retrieval date, use the full Retrieved date, from form."],
["仅整体提及网站时，在正文给出网站名和 URL，不建立具体作品的参考文献条目。", "When mentioning a website as a whole, give its name and URL in the text rather than creating a reference entry for a specific work."],
["网站名称使用正体。", "Use roman type for the website name."],

["跳过引用一致性检查", "Skip citation consistency checks"],
["跳过引用格式检查", "Skip citation format checks"],
["跳过所有检查", "Skip all checks"],
["{1}条目跳过引用一致性检查 {2} 条", "Citation consistency checks skipped for {1}: {2}"],
["为所选语言选择要跳过的检查范围，或为参考文献使用另一套格式规则。", "Choose which checks to skip for the selected language, or apply another reference format rule."],
["按参考文献题名判断语言，对应的正文引用同步应用所选检查范围。其他语言跟随主规则；语言不明确或候选跨语言的条目保留检查，请人工核对。", "Language is determined from reference titles. The same check scope applies to corresponding in-text citations. Other languages use the main rule; uncertain languages and candidates in different languages remain checked for manual review."],
["选择本次要运行的检查，准备好后即可开始。", "Choose the check to run, then start when ready."],
["准备文档，并选择本次要运行的检查。文件仅在本机处理。", "Prepare your document and choose the check to run. Files are processed locally."],
["模板与使用指南", "Templates and guide"],
["自定义规则", "Custom rules"],
["规则详情与管理", "Rule details and management"],
["检查未完成 · 下方保留上次结果，请重试。", "Check did not finish · Previous results are shown below. Try again."],
["正在更新结果，完成后可继续处理批注。", "Updating results. You can review comments when the check finishes."],
["上次检查结果 · 设置已更改，请重新检查后处理批注。", "Previous results · Settings changed. Run the check again before reviewing comments."],
["低置信度问题类型", "Low-confidence issue type"],
["问题类型", "Issue type"],
["格式", "Format"],
["一致性", "Consistency"],
["检查设置", "Check settings"],
["本次检查", "Check to run"],
["引用", "Cite"],
["引用检查", "Citation Check"],
["引用格式检查", "Citation Format Check"],
["引用一致性检查 + 引用格式检查", "Citation Consistency + Citation Format Checks"],
["请选择至少一项检查", "Select at least one check"],
["请选择至少一项检查。", "Select at least one check."],
["检查内容", "Checks"],
["问题范围", "Issue scope"],
["引用一致性检查未执行。", "Citation consistency checks were not run."],
["引用格式检查未执行。", "Citation format checks were not run."],
["返回", "Back"],
["返回首页", "Back to home"],
["清空并返回首页", "Clear and return to home"],
["本次仅检查参考文献格式。", "Only reference-list formatting was checked."],
["当前范围没有待处理问题。", "No pending issues in this scope."],
["检查引用对应关系，并按“{1}”核对引用格式。", "Check citation correspondence and citation formatting using “{1}”."],
["按“{1}”检查文内引用与参考文献格式。", "Check in-text citation and reference formatting using “{1}”."],
["{1} · 引用格式检查", "{1} · Citation Format Checks"],
["引用一致性检查与引用格式检查可分别或同时开启；自定义检查可逐项选择。", "Enable citation consistency and citation format checks separately or together. Expand Custom Checks to select individual checks."],
["引用检查问题清单", "Citation Check Issue List"],
["引用检查 · CiteRev", "Citation Check · CiteRev"],

["检查失败：{1}", "Check failed: {1}"],
["导入或粘贴文档后开始检查", "Import or paste a document to start."],
["设置已更改，请重新检查", "Settings changed. Run the check again."],
["检查未完成，请重试", "Check did not finish. Try again."],
["正在按当前设置检查", "Checking with the current settings"],
["按当前设置检查", "Check with the current settings"],
["当前检查", "Current check"],
["{1}条目跳过格式检查 {2} 条", "Format checks skipped for {1}: {2}"],
["{1}条目按“{2}”检查 {3} 条", "{1} references checked using “{2}”: {3}"],
["仅影响所选语言条目的格式与列表排序，引用对应检查仍按所选检查项执行。其他语言跟随主规则；中外文对照或语言不明确的条目请人工核对。", "Applies only to formatting and list order for the selected language. Citation matching follows the selected checks. Other languages use the main rule; review bilingual entries and uncertain languages manually."],
["请选择适用的格式规则。", "Choose a format rule to apply."],
["格式规则", "Format rule"],
["使用另一规则", "Use another rule"],
["条目处理", "Handling"],
["适用语言", "Language"],
["若部分语言的参考文献采用不同格式，可在此选择跳过格式检查，或使用另一套规则。", "If references in some languages follow a different style, choose to skip their format checks or apply another rule."],
["多语言参考文献列表处理", "Multilingual reference lists"],
["中文条目处理", "Chinese-language references"],
["跟随主规则", "Use main rule"],
["跳过格式检查", "Skip format checks"],
["使用单独规则", "Use a separate rule"],
["中文格式规则", "Rule for Chinese references"],
["选择格式规则", "Choose a format rule"],
["仅影响参考文献格式与列表排序；中文条目仍参与引用对应检查。中英对照或语言不明确的条目按主规则检查，请人工核对。", "Applies to reference formatting and list order. Chinese references still participate in citation matching. Bilingual references and entries with uncertain language use the main rule; review them manually."],
["请选择中文条目的格式规则。", "Choose a format rule for Chinese-language references."],
["按“{1}”检查 {2} 条", "{2} checked using “{1}”"],
["中文按“{1}”检查 {2} 条", "{2} Chinese references checked using “{1}”"],
["中文条目跳过格式检查 {1} 条", "{1} Chinese references excluded from format checks"],
["未启用格式检查 {1} 条", "Format checks disabled for {1} references"],
["语言待核对 {1} 条（按主规则检查）", "Language uncertain for {1} references (main rule used)"],
  [
    "引用审查 CiteRev - 交稿前，先用引用审查",
    "CiteRev — Check your citations before you submit"
  ],
  [
    "引用审查网页版首页",
    "CiteRev Web home"
  ],
  [
    "引用审查 CiteRev",
    "CiteRev"
  ],
  [
    "当前文档",
    "Current document"
  ],
  [
    "功能导航",
    "Main navigation"
  ],
  [
    "开始",
    "Start"
  ],
  [
    "全文检查",
    "Citation Check"
  ],
  [
    "格式检查",
    "Format Check"
  ],
  [
    "真伪检查",
    "Source Verification"
  ],
  [
    "分析分布",
    "Citation Analytics"
  ],
  [
    "一键分析",
    "Report"
  ],
  [
    "设置",
    "Settings"
  ],
  [
    "关于",
    "About"
  ],
  [
    "文档操作",
    "Document actions"
  ],
  [
    "导入 Word / PDF",
    "Import Word / PDF"
  ],
  [
    "清空",
    "Clear"
  ],
  [
    "正在准备检查…",
    "Preparing check…"
  ],
  [
    "正在加载文档，请稍候",
    "Loading document…"
  ],
  [
    "引用审查功能介绍",
    "About CiteRev"
  ],
  [
    "先导入或粘贴文档",
    "Import or paste your document"
  ],
  [
    "Word 与 PDF 文档只在浏览器本地解析。粘贴内容后，点击顶部的全文检查、格式检查、真伪检查或一键分析进入对应功能。",
    "Word and PDF files are processed in your browser. Import or paste your document, then choose a check from the navigation bar."
  ],
  [
    "粘贴论文全文，或粘贴参考文献列表……",
    "Paste your paper or reference list here…"
  ],
  [
    "引用审查功能",
    "CiteRev features"
  ],
  [
    "版本 2.0 (20261025) · Web版",
    "Version 2.0 (20261025) · Web"
  ],
  [
    "引用审查基于规则设计，可能无法识别全部错误，请注意核对。",
    "CiteRev may make mistakes. Review the results before submitting."
  ],
  [
    "访问官网 ↗",
    "Visit website ↗"
  ],
  [
    "引用审查网页版 CiteRev Web",
    "CiteRev Web"
  ],
  [
    "检测操作",
    "Check controls"
  ],
  [
    "分析文献分布",
    "Analyze citations"
  ],
  [
    "页面设置",
    "Page settings"
  ],
  ["缩放", "Zoom"],
  ["输入页码后按 Enter 跳转", "Enter a page number and press Enter"],
  [
    "原文审阅操作",
    "Document review controls"
  ],
  [
    "← 编辑",
    "← Edit"
  ],
  [
    "跳转到参考文献",
    "Go to references"
  ],
  [
    "搜索",
    "Search"
  ],
  [
    "搜索原文…",
    "Search the document…"
  ],
  [
    "搜索原文",
    "Search document"
  ],
  [
    "输入关键词",
    "Enter a search term"
  ],
  [
    "上一处匹配",
    "Previous match"
  ],
  [
    "上一处（Shift+Enter）",
    "Previous match (Shift+Enter)"
  ],
  [
    "下一处匹配",
    "Next match"
  ],
  [
    "下一处（Enter）",
    "Next match (Enter)"
  ],
  [
    "关闭搜索",
    "Close search"
  ],
  [
    "关闭（Esc）",
    "Close (Esc)"
  ],
  [
    "点击右上角导入，或在下方粘贴",
    "Import a file above or paste below"
  ],
  [
    "左侧为导入的正文与参考文献列表；右侧以批注形式标注问题之处。点击高亮文字或批注卡片可互相跳转。",
    "Your document is on the left; comments are on the right. Click a highlight or comment to jump between them."
  ],
  [
    "开始检测",
    "Run Check"
  ],
  [
    "正文（含文中引用）",
    "Body text and in-text citations"
  ],
  [
    "填入示例",
    "Load Sample"
  ],
  [
    "把论文正文粘贴到这里…",
    "Paste the body of your paper here…"
  ],
  [
    "参考文献列表（每段一条，可保留斜体）",
    "References (one per paragraph; italics supported)"
  ],
  [
    "格式工具栏",
    "Formatting toolbar"
  ],
  [
    "斜体 (Cmd/Ctrl+I)",
    "Italic (Cmd/Ctrl+I)"
  ],
  [
    "加粗 (Cmd/Ctrl+B)",
    "Bold (Cmd/Ctrl+B)"
  ],
  [
    "下划线 (Cmd/Ctrl+U)",
    "Underline (Cmd/Ctrl+U)"
  ],
  [
    "清除格式",
    "Clear Formatting"
  ],
  [
    "将剪贴板内容以纯文本粘贴",
    "Paste as plain text"
  ],
  [
    "粘贴纯文本",
    "Paste Plain Text"
  ],
  [
    "每行/每段 1 条参考文献。建议从 Word/Google Docs 直接复制（斜体可保留）：引用一致性检查核对引用对应关系；格式检查和自定义中的格式项按设置中所选规则判断。导入 Word / PDF 会自动拆分正文与参考文献并保留可识别的斜体。",
    "Use one reference per line or paragraph. Copy from Word or Google Docs to keep italics. Citation Consistency Check matches citations to references; format checks use the rules in Settings. Word and PDF imports separate body text from references and preserve detectable italics."
  ],
  [
    "在这里粘贴参考文献（每行一条）… 示例：Wang, H., & Li, M. (2021). Title. Journal, 1(2), 1–10.",
    "Paste references here (one per line)… Example: Wang, H., & Li, M. (2021). Title. Journal, 1(2), 1–10."
  ],
  [
    "参考文献",
    "References"
  ],
  [
    "渲染页：第",
    "Preview page"
  ],
  [
    "页 / 共",
    "of"
  ],
  [
    "页",
    "pages"
  ],
  [
    "原文件推测：第",
    "Estimated page"
  ],
  [
    "（依据 DOCX 分页记录，仅供参考）",
    "(estimated from DOCX pagination data)"
  ],
  [
    "批注",
    "Comments"
  ],
  [
    "选择 Word 或 PDF，导出当前检查的全部批注",
    "Export all comments from this check as Word or PDF"
  ],
  [
    "导出所有批注",
    "Export All Comments"
  ],
  [
    "文献分布",
    "Citation Analytics"
  ],
  [
    "关闭",
    "Close"
  ],
  [
    "显示批注",
    "Show comments"
  ],
  [
    "引用与参考文献一致性校对工具",
    "Check in-text citations against your reference list"
  ],
  [
    "2.0 (20261025) · Web版",
    "2.0 (20261025) · Web"
  ],
  [
    "功能简介",
    "Features"
  ],
  [
    "自动扫描导入或粘贴的论文",
    "Checks your paper’s "
  ],
  [
    "文中引用",
    "in-text citations"
  ],
  [
    "与",
    " and "
  ],
  [
    "参考文献列表",
    "reference lists"
  ],
  [
    "，识别引用一致性、格式与结构问题并汇总，支持按分类筛选、在原 Word / PDF 中定位、按次数 / 年份 / 期刊等维度统计。Web 提供",
    ", flags citation, formatting, and structural issues, and lets you filter comments and find them in your Word or PDF document. Includes citation, publication year, and journal statistics. Modes: "
  ],
  [
    "引用一致性检查、基础+所选规则检查、自定义检查",
    "Citation Consistency Check, Citation Consistency + Selected Rules, and Custom Check"
  ],
  [
    "；引用一致性检查自动识别主要引用体系并核对对应关系。",
    ". Citation Consistency Check detects the citation system and matches citations to references."
  ],
  [
    "主要检测的问题",
    "What it checks"
  ],
  [
    "文中引用的作者 / 年份与参考文献列表是否匹配、是否缺失或未被引用",
    "Author and year matches, missing references, and uncited entries"
  ],
  [
    "et al. 使用是否恰当、是否足够作者以消除同作者同年份歧义",
    "Use of et al. and author names to distinguish works with the same authors and year"
  ],
  [
    "作者姓名格式（姓倒置、首字母句点）、& / and 的规范用法",
    "Author name formatting (surname first and periods after initials) and use of & / and"
  ],
  [
    "按所选规则核对年份、页码记号、DOI / URL 等格式细节",
    "Dates, page number notation, DOI / URL formatting, and other requirements of the selected rules"
  ],
  [
    "参考文献是否按字母顺序排列、是否存在重复条目",
    "Reference order and duplicate entries"
  ],
  [
    "标题大小写（sentence case）与斜体等排版规范",
    "Sentence case, italics, and other formatting conventions"
  ],
  [
    "隐私与安全",
    "Privacy and Security"
  ],
  [
    "全文、格式检查与分布分析在本地完成，文档不会上传。主动开始真伪检查或报告中的联网核验时，会向 Crossref / OpenAlex 发送参考文献检索信息。Electron 桌面版的当前文档只保留在内存中，自定义规则保存在本机。",
    "Citation checks, format checks, and analytics run on your device. Source Verification sends reference details to Crossref and OpenAlex, including when used in a report. The desktop app keeps the current document in memory and saves custom rules on your device."
  ],
  [
    "获取更新",
    "Updates"
  ],
  [
    "本工具的新版本与更新说明会发布在 GitHub 仓库，前往查看或关注以获取最新功能与修复：",
    "Find releases and updates on GitHub:"
  ],
  [
    "联系方式",
    "Contact"
  ],
  [
    "欢迎反馈问题或建议：",
    "Send feedback:"
  ],
  [
    "创作声明",
    "How CiteRev Was Built"
  ],
  [
    "本工具使用",
    "This tool was developed with "
  ],
  [
    "AI 辅助编写",
    "AI assistance"
  ],
  [
    "。本项目",
    ". This project is "
  ],
  [
    "开源且免费使用",
    "open source and free to use"
  ],
  [
    "，采用",
    " under the "
  ],
  [
    "MIT 许可证",
    "MIT License"
  ],
  [
    "。禁止以任何方式转卖本工具或其衍生作品。",
    ". Resale of this tool or derivative works is prohibited."
  ],
  [
    "即将联网核验参考文献",
    "Verify references online"
  ],
  [
    "此步骤会",
    "This will "
  ],
  [
    "联网向 Crossref / OpenAlex 公开学术 API 发送文献的标题、作者、年份等信息",
    "send reference titles, authors, years, and other search details to Crossref and OpenAlex "
  ],
  [
    "用于核真（DOI、来源记录是否真实存在）。",
    "to check DOI and publication records."
  ],
  [
    "你粘贴的参考文献内容仅用于本次核真检索，不会被保存到本工具的任何服务器。但上述标题 / 作者信息会离开浏览器、发往公共 API，若你的参考文献包含未公开或保密内容，请谨慎继续。",
    "CiteRev does not store your references on its servers. Search details are sent from your browser to public APIs. Check for unpublished or confidential information before continuing."
  ],
  [
    "确认后页面将自动跳转并",
    "The verification page will open and "
  ],
  [
    "立即开始核验",
    "verification will start immediately"
  ],
  [
    "取消",
    "Cancel"
  ],
  [
    "继续并核验",
    "Verify Now"
  ],
  [
    "引用审查网页版 · 格式检查 CiteRev Web",
    "Format Check · CiteRev Web"
  ],
  [
    "格式检查：仅检查参考文献列表",
    "Check reference formatting"
  ],
  [
    "本页固定以「仅检查参考文献格式」模式运行，左侧粘贴参考文献列表；右侧以批注形式标注格式问题。点击高亮文字或批注卡片可互相跳转。",
    "Paste your references on the left and review comments on the right. Click a highlight or comment to jump between them."
  ],
  [
    "每行/每段 1 条参考文献。建议从 Word/Google Docs 直接复制（斜体可保留）：APA 7 中期刊名、卷号、书名/报告名、网页标题通常需要",
    "Use one reference per line or paragraph. Copy from Word or Google Docs to keep italics. APA 7 generally requires journal names, volume numbers, and book, report, and webpage titles to be "
  ],
  [
    "斜体",
    "italicized"
  ],
  [
    "。导入 Word / PDF 会自动拆分正文与参考文献并保留可识别的斜体。",
    ". Word and PDF imports separate body text from references and preserve detectable italics."
  ],
  [
    "关于 · CiteRev",
    "About · CiteRev"
  ],
  [
    "扫描文中引用与参考文献列表，识别引用一致性、APA 7 格式、结构问题，并提供文献分布与公开来源核验。",
    "Check citations and reference formatting, review citation patterns, and verify sources against public records."
  ],
  [
    "主要检测",
    "Checks"
  ],
  [
    "作者与年份匹配、缺失或未引用条目、et al.、姓名格式、标题大小写、斜体、字母顺序、DOI / URL 等。",
    "Authors, years, missing and uncited references, et al., capitalization, italics, reference order, DOIs, URLs, and more."
  ],
  [
    "全文与格式检测在浏览器本地完成。真伪检查会明确提示，并向 Crossref / OpenAlex 发送文献检索信息。",
    "Citation and format checks run in your browser. Source Verification asks before sending reference details to Crossref and OpenAlex."
  ],
  [
    "开源许可",
    "Open Source License"
  ],
  [
    "项目使用 AI 辅助编写，按 MIT 许可证开源并免费使用。",
    "Developed with AI assistance. Open source under the MIT License and free to use."
  ],
  [
    "查看第三方开源许可 ↓",
    "View third-party licenses ↓"
  ],
  [
    "第三方开源许可",
    "Third-Party Licenses"
  ],
  [
    "本网站使用以下浏览器组件。点击链接可查看随项目提供的完整许可文本。",
    "View the bundled licenses for these browser components."
  ],
  [
    "PDF.js 6.3.289 附带的字符映射资源 · Adobe 许可",
    "PDF.js 6.3.289 character maps · Adobe license"
  ],
  [
    "查看许可证 ↗",
    "View license ↗"
  ],
  [
    "3.10.1 · MIT / GPLv3 双许可，本项目选用 MIT",
    "3.10.1 · Dual MIT / GPLv3 license; this project uses MIT"
  ],
  [
    "相关链接",
    "Related links"
  ],
  [
    "GitHub 仓库 ↗",
    "GitHub repository ↗"
  ],
  [
    "意见反馈 ↗",
    "Feedback ↗"
  ],
  [
    "联系邮箱",
    "Email"
  ],
  [
    "本地批量检查",
    "Local Batch Check"
  ],
  [
    "引用审查-参考文献查验台 CiteRev-References verifier",
    "Source Verification · CiteRev"
  ],
  [
    "查验操作",
    "Verification controls"
  ],
  [
    "开始查验",
    "Start Verification"
  ],
  [
    "0 条待检",
    "0 references queued"
  ],
  [
    "联网提醒：真伪检查会向第三方数据库发送文献标题或 DOI 用于核真。导入的参考文献列表仅在浏览器内解析，不会保存在服务器或共享给第三方。",
    "Online verification sends reference details to Crossref and OpenAlex. Your reference list is processed in your browser and is not stored on CiteRev servers."
  ],
  [
    "参考文献真伪检查",
    "Reference Verification"
  ],
  [
    "粘贴整篇论文或参考文献列表，将直接与 Crossref、OpenAlex 的来源记录逐字段核对。",
    "Compare reference details with Crossref and OpenAlex records."
  ],
  [
    "可粘贴整篇论文或参考文献列表，工具会自动定位 References / Bibliography 小节并逐条切分…",
    "Paste your paper or references. CiteRev detects the reference section and separates its entries…"
  ],
  [
    "查验敏感度",
    "Verification sensitivity"
  ],
  [
    "中 · 仅查验 DOI 是否存在、标题、年份",
    "Medium · DOI, title, and year only"
  ],
  [
    "高 · 查验全字段（作者、题名、期刊、年份、卷、期、页码、DOI）",
    "High · All fields (authors, title, journal, year, volume, issue, pages, DOI)"
  ],
  [
    "高等敏感度：核查作者、题名、期刊、年份、卷、期、页码与 DOI 全部字段是否一致，适合正式投稿前的精细复核。",
    "High sensitivity checks authors, title, journal, year, volume, issue, pages, and DOI. Use it for a detailed check before submission."
  ],
  [
    "准备中…",
    "Preparing…"
  ],
  [
    "暂停",
    "Pause"
  ],
  [
    "02 / 工作原理",
    "02 / How it works"
  ],
  [
    "把“真假判断”拆成",
    "Check sources with "
  ],
  [
    "可复核的证据链",
    "evidence you can inspect"
  ],
  [
    "保留原文",
    "Keep your original references"
  ],
  [
    "不猜测引用风格，不重排用户已经输入的参考文献。",
    "Keeps your reference text and order without assuming a citation style."
  ],
  [
    "检索",
    "Search"
  ],
  [
    "DOI 优先命中；无 DOI 时使用整条引用原文检索 Crossref 与 OpenAlex。",
    "Searches by DOI, or by reference text in Crossref and OpenAlex."
  ],
  [
    "比对",
    "Compare"
  ],
  [
    "把来源记录中的题名、作者、年份与 DOI 直接放回用户原文中查找。",
    "Compares titles, authors, years, and DOIs with your reference text."
  ],
  [
    "结论",
    "Results"
  ],
  [
    "来源信息均存在则显示“已验证”；存在缺项则提示需复核并列出理由。",
    "Marks references as verified when core details match the source record. Otherwise, shows which fields need review."
  ],
  [
    "检测边界",
    "Limitations"
  ],
  [
    "本工具核对的是“输入文本与公开索引记录是否一致”，不是对论文内容、期刊质量或学术诚信作最终裁决。灰色文献、新近发表、图书章节、地方期刊与未被索引的合法来源都可能显示为“需要复核”。",
    "CiteRev compares references with public records; it cannot judge research quality or academic integrity. Gray literature, recent publications, book chapters, local journals, and unindexed sources may need manual review."
  ],
  [
    "说明：本页面需联网运行，核验时会向 Crossref 与 OpenAlex 公开 API 发送检索请求；输入文本仅在浏览器内解析，不会被本工具保存或上传到任何私有服务器。",
    "Requires an internet connection. Search details go to Crossref and OpenAlex; CiteRev processes your text in your browser and does not store it on its servers."
  ],
  [
    "设置 - 引用审查 CiteRev",
    "Settings · CiteRev"
  ],
  [
    "管理检查规则与检查范围。",
    "Choose a rule set and which checks to run."
  ],
  [
    "返回审阅",
    "Back to Review"
  ],
  [
    "检查规则",
    "Citation Rules"
  ],
  [
    "规则保存在当前浏览器，文档检查在本地完成。",
    "Rules are saved in this browser. Documents are checked locally."
  ],
  [
    "当前检查规则",
    "Current rule set"
  ],
  [
    "导入 JSON 规则",
    "Import JSON Rules"
  ],
  [
    "检查范围",
    "Checks to Run"
  ],
  [
    "引用一致性检查核对引用对应关系；第二个模式增加当前规则的格式检查。自定义检查可逐项选择。",
    "Citation Consistency Check matches citations to references. Add format checks with your selected rule set, or choose individual checks in Custom Check."
  ],
  [
    "自定义规则指南",
    "Custom Rules Guide"
  ],
  [
    "APA 参数规则调整已有 APA 检查；独立规则以正则检查已识别文本。规则不能添加新的解析器，也不能仅靠文本正则检查斜体等版式。",
    "APA-based rule sets adjust built-in checks. Standalone rule sets check detected text with regular expressions. They cannot add parsers or check italics from text alone."
  ],
  [
    "下载 APA 参数模板",
    "Download APA-based Template"
  ],
  [
    "下载独立规则模板",
    "Download Standalone Template"
  ],
  [
    "下载完整 Markdown 指南",
    "Download Full Guide (Markdown)"
  ],
  [
    "字段与判定条件",
    "Fields and conditions"
  ],
  [
    "必填字段：schemaVersion、id、name。独立规则还需要 ruleType、config、rules，且不能设置 baseStyle。检查项需要唯一 id、pattern 和 condition。",
    "Required fields: schemaVersion, id, and name. Standalone rule sets also require ruleType, config, and rules, and must omit baseStyle. Each check needs a unique id, a pattern, and a condition."
  ],
  [
    "mustMatch：不匹配时提示。mustNotMatch：匹配时提示。flags 仅允许 i、m、s、u；提示使用 label、message。完整字段、限制和 AI 编写任务见 Markdown 指南。",
    "mustMatch flags text that does not match; mustNotMatch flags text that does. Allowed flags: i, m, s, u. Use label and message for the feedback shown to users. See the Markdown guide for all fields, limitations, and instructions for creating rules with AI."
  ],
  [
    "正反例与能力边界",
    "Examples and limitations"
  ],
  [
    "独立模板仅提示 doi: 前缀：包含 doi:10.1234/example 的参考文献会提示；https://doi.org/10.1234/example 和没有 DOI 的书籍不提示。这不检查 DOI 真伪，也不要求每条文献都有 DOI。",
    "The standalone template flags only the doi: prefix. It flags doi:10.1234/example, but allows https://doi.org/10.1234/example and book references without DOIs. It does not verify DOIs or require one for every reference."
  ],
  [
    "导入成功后仍需开启对应检查项，使用完整论文验证切分、引用识别和报告。复杂作者人数判断、按文献类型分支、斜体和完整 Chicago 样式目前不能由独立 JSON 完整定义。",
    "After importing rules, enable the checks you need and test them on a complete paper. Review reference splitting, citation detection, and report results. Standalone JSON rules cannot fully cover author-count rules, checks by reference type, italics, or Chicago style."
  ],
  [
    "确认",
    "Confirm"
  ],
  [
    "一键综合分析 · CiteRev",
    "Citation Report · CiteRev"
  ],
  [
    "载入示例",
    "Load Sample"
  ],
  [
    "一键综合分析",
    "Citation Report"
  ],
  [
    "粘贴论文全文，按所选模式检查引文一致性与格式，并可核验公开来源、分析引用分布；请保留 References / Bibliography / 参考文献标题。",
    "Check citations and formatting, explore citation patterns, and optionally verify sources. Keep the reference section heading when pasting your paper."
  ],
  [
    "等待输入",
    "Waiting for input"
  ],
  [
    "联网核验公开来源（向 Crossref / OpenAlex 发送参考文献信息）",
    "Verify sources online (shares reference details with Crossref and OpenAlex)"
  ],
  [
    "粘贴论文全文，或导入 Word / PDF 文档……",
    "Paste your paper or import a Word / PDF file…"
  ],
  [
    "一键生成报告 →",
    "Generate Report →"
  ],
  [
    "查全文",
    "Citations"
  ],
  [
    "等待",
    "Waiting"
  ],
  [
    "查格式",
    "Formatting"
  ],
  [
    "查真伪",
    "Sources"
  ],
  [
    "查分布",
    "Analytics"
  ],
  [
    "综合分析报告",
    "Citation Report"
  ],
  [
    "打印 / 保存 PDF",
    "Print / Save PDF"
  ],
  [
    "全文一致性",
    "Citation Matches"
  ],
  [
    "文中引用与参考文献之间的缺失、不匹配及未引用项目",
    "Missing, mismatched, and uncited references"
  ],
  [
    "参考文献格式",
    "Reference Formatting"
  ],
  [
    "按照当前规则检查结构、格式与排序",
    "Reference structure, formatting, and order under the selected rules"
  ],
  [
    "来源真伪核验",
    "Source Verification"
  ],
  [
    "Crossref / OpenAlex 来源记录及逐字段比对",
    "Source records and field comparisons from Crossref and OpenAlex"
  ],
  [
    "引用分布",
    "Citation Analytics"
  ],
  [
    "引用频次、参考文献年份区间与期刊出现次数",
    "Citation frequency, publication years, and journals"
  ],
  [
    "处理记录",
    "Review History"
  ],
  [
    "人工标记的已解决、已忽略问题与引用、条目调整",
    "Resolved and ignored issues, citation corrections, and reference edits"
  ],
  [
    "本报告由规则和公开索引辅助生成，不构成对论文质量、学术诚信或文献真实性的最终裁决，请人工复核。",
    "This report uses rules and public records to support your review. It cannot confirm research quality, academic integrity, or source authenticity. Check the results against the publications."
  ],
  [
    "文献分布分析 · CiteRev",
    "Citation Analytics · CiteRev"
  ],
  [
    "文献分布分析",
    "Citation Analytics"
  ],
  [
    "粘贴论文全文（含参考文献）或参考文献列表，即可用图表查看文献分布：正文引用频次、参考文献年份分布、来源期刊分布。",
    "Explore citation frequency, publication years, and journals in your paper or reference list."
  ],
  [
    "粘贴论文全文，或 References 列表……",
    "Paste your paper or reference list…"
  ],
  [
    "载入样例",
    "Load Sample"
  ],
  [
    "正文引用频次",
    "Citation Frequency"
  ],
  [
    "统计每篇文献在正文中被引用的次数；同一文献的不同引用写法合并计数。双作者显示两人的姓氏，三位及以上作者显示“第一作者 et al.”。",
    "Counts citations to each work across the body text, combining different citation forms. Labels show both surnames for two authors, or the first surname plus et al. for three or more."
  ],
  [
    "参考文献年份分布",
    "Publication Years"
  ],
  [
    "参考文献按出版年份的分布，可判断文献的新颖度与年代跨度。",
    "Shows the date range and recency of your references."
  ],
  [
    "来源期刊分布",
    "Source Journals"
  ],
  [
    "基于斜体与卷期页码识别期刊，按数量排序。",
    "Identifies journals from italics and publication details, then ranks them by reference count."
  ],
  [
    "来自2025 SCI/SSCI数据",
    "Based on 2025 SCI/SSCI data"
  ],
  [
    "文献类型分布",
    "Reference Types"
  ],
  [
    "根据 DOI、卷期页码、出版社与网址等线索推断期刊、图书、会议或网页。",
    "Estimates reference types from DOIs, publication details, publishers, and URLs."
  ],
  [
    "正文引用覆盖",
    "Citation Coverage"
  ],
  [
    "参考文献是否在正文中被识别引用，帮助发现未使用的条目。",
    "Shows which references are cited in the body text and which may be unused."
  ],
  [
    "关键词分布",
    "Keywords"
  ],
  [
    "从参考文献标题与条目文本提取高频关键词；这是文本分析结果，不等同于 WoS 主题分类。",
    "Frequent words from reference titles and text; these are not WoS subject categories."
  ],
  [
    "引用缺失",
    "Missing Reference"
  ],
  [
    "正文中出现引用（{1}, {2}），但在参考文献列表中既找不到该作者，也找不到该年份。可能是漏列参考文献，或文中年份不需要引用。",
    "No author or year match was found for ({1}, {2}) in the reference list. Check for a missing reference or a year that is not part of a citation."
  ],
  [
    "作者不匹配",
    "Author Mismatch"
  ],
  [
    "参考文献中有 {1} 年的条目，但没有与作者「{2}」匹配的。疑似漏列参考文献或作者拼写错误。可能的匹配：{3}",
    "References from {1} were found, but none matches “{2}.” Check the author spelling or add the missing reference. Possible matches: {3}"
  ],
  [
    "年份不匹配",
    "Year Mismatch"
  ],
  [
    "参考文献中有作者「{1}」的条目，但年份 {2} 不匹配。疑似年份笔误或漏列。可能的匹配：{3}",
    "A reference by “{1}” was found, but its year differs from {2}. Check the year or add the missing reference. Possible matches: {3}"
  ],
  [
    "作者与年份不匹配",
    "Author and Year Mismatch"
  ],
  [
    "找到了作者「{1}」的条目，但年份 {2} 不一致。可能的匹配：{3}",
    "A reference by “{1}” was found, but its year differs from {2}. Possible matches: {3}"
  ],
  [
    "检索年份待核对",
    "Check Retrieval Year"
  ],
  [
    "该括号标注的是检索年份 {1}，未提供可用于参考文献匹配的出版年份。请核对来源的出版年份并规范文内引用；仅凭检索年份无法判定对应参考文献是否缺失。",
    "This citation gives a retrieval year ({1}) but no publication year. Check the publication date and citation format before deciding whether a reference is missing."
  ],
  [
    "疑似二次文献",
    "Possible Secondary Citation"
  ],
  [
    "该引用看起来是二次文献（如 Jones, 2010, as cited in Smith, 2020）。请确认是否确实需要使用二次来源，APA 7 要求使用 \"as cited in\" 格式，且只在参考文献中列出二级来源（被引者）。",
    "This appears to be a secondary citation (e.g., Jones, 2010, as cited in Smith, 2020). Use a secondary source only when needed. APA 7 uses “as cited in” and lists only the work you consulted."
  ],
  [
    "个人通讯",
    "Personal Communication"
  ],
  [
    "个人通讯（personal communication）不属于可检索来源，不应列入参考文献列表。请确认参考文献中未包含该条目（若已包含，应删除）。",
    "Personal communications are not retrievable and do not belong in the reference list. Remove this entry if it is a personal communication."
  ],
  [
    "页码无年份",
    "Page Number Without Year"
  ],
  [
    "该括号中似乎包含页码，但没有明显的年份来匹配参考文献，请检查是否遗漏了年份。",
    "Page numbers were found without a publication year. Check whether the year is missing."
  ],
  [
    "et al. 使用不当",
    "Incorrect Use of et al."
  ],
  [
    "引用使用了 \"et al.\"，但匹配的参考文献「{1}」作者数不足 {2} 人。当前规则中 \"et al.\" 用于 {3} 位及以上作者的文献，此处应列出全部作者。",
    "The citation uses “et al.,” but the matched reference “{1}” has fewer than {2} authors. The current rules use “et al.” for {3} or more authors; list all authors here."
  ],
  [
    "et al. 歧义",
    "Ambiguous et al."
  ],
  [
    "使用 \"et al.\" 无法区分多条同作者同年份的参考文献。APA 7（8.18）要求写出足够多作者直到 \"et al.\" 能唯一确定条目，如 (Smith, Jones, et al., {1})。候选条目：{2}",
    "“Et al.” does not distinguish references with the same first author and year. APA 7 (§8.18) requires enough author names to identify the work, e.g., (Smith, Jones, et al., {1}). Candidates: {2}"
  ],
  [
    "应使用 et al. 或展开消歧",
    "Check et al."
  ],
  [
    "该文献有 {1} 位及以上作者。但因存在多条「{2} + {3}」的文献，直接缩略成 \"et al.\" 会产生歧义。应写出足够多作者直到可区分，如 ({4}, {5}, {6}, et al., {7})。候选条目：{8}",
    "This work has at least {1} authors, but multiple works share “{2} + {3}.” Add enough names before “et al.” to distinguish them, e.g., ({4}, {5}, {6}, et al., {7}). Candidates: {8}"
  ],
  [
    "应使用 et al.",
    "Use et al."
  ],
  [
    "该文献有 {1} 位及以上作者，APA 7 要求首次及所有后续引用均使用第一作者 + \"et al.\"。应改为「{2} et al., {3}」。",
    "This work has at least {1} authors. APA 7 uses the first author plus “et al.” from the first citation onward: “{2} et al., {3}.”"
  ],
  [
    "原版年份缺失",
    "Original Publication Year Missing"
  ],
  [
    "该引用为再版/重印文献（双年份 {1}），但参考文献条目未注明原始出版年。APA 7 要求在参考文献中加注原版信息（如 \"Original work published 20XX\"）。",
    "This citation uses two years ({1}), but the reference omits the original publication year. For reprinted or republished works, APA 7 adds the original publication details, e.g., “Original work published 20XX.”"
  ],
  [
    "样式警告",
    "Style Warning"
  ],
  [
    "同一作者/作者的多个年份引用应按时间顺序排列，如 (Author, 2012, 2013)。",
    "List multiple years for the same author chronologically, e.g., (Author, 2012, 2013)."
  ],
  [
    "同一括号内的多个引用应以分号（;）加空格分隔，而非逗号。",
    "Separate works within parentheses with a semicolon and a space."
  ],
  [
    "括号引用中作者与年份之间应有逗号加空格，如 (Author, 2020)。",
    "Use a comma and a space between the author and year in parenthetical citations, e.g., (Author, 2020)."
  ],
  [
    "\"et al.\" 拼写不规范：et 后不加句点，et 与 al. 之间留空格，al 后需有句点。",
    "Check “et al.”: no period after et, a space between the words, and a period after al."
  ],
  [
    "叙事引用（文内非括号）中，最后两位作者之间应使用 \"and\" 而非 \"&\"（& 仅用于括号引用）。",
    "Use “and” between the last two authors in narrative citations. Use “&” in parenthetical citations."
  ],
  [
    "同一作者的多个年份引用应使用收缩形式，如 (Smith, 2012, 2013)，不必重复作者姓氏。",
    "Combine years for the same author without repeating the surname, e.g., (Smith, 2012, 2013)."
  ],
  [
    "页码应使用 \"p.\"（单页）或 \"pp.\"（多页）记号，如 (Author, 2020, pp. 12–34)。",
    "Use “p.” for one page or “pp.” for multiple pages, e.g., (Author, 2020, pp. 12–34)."
  ],
  [
    "该引用疑似二次文献但格式不正确。APA 7 应使用 \"as cited in\" 格式，如 (Original, 2010, as cited in Secondary, 2020)。",
    "Check this secondary citation. APA 7 uses “as cited in,” e.g., (Original, 2010, as cited in Secondary, 2020)."
  ],
  [
    "\"ibid.\" 记号在 APA 格式中无效，请改为完整作者-年份引用。",
    "“ibid.” is not used in APA style. Replace it with an author–date citation."
  ],
  [
    "单作者与 \"et al.\" 之间只需空格，不需要逗号，应为 (Author et al., 2020)。",
    "Do not put a comma between the first author and “et al.” Use (Author et al., 2020)."
  ],
  [
    "参考文献中有多位第一作者同姓「{1}」但首字母不同（{2}）。APA 7（§8.20）要求在引用时写出第一作者的名字首字母以消除歧义，如 ({3}. {4}, 年份)。请先确认参考文献条目中的首字母准确。",
    "Multiple first authors share the surname “{1}” but have different initials ({2}). APA 7 (§8.20) uses first-author initials to distinguish them, e.g., ({3}. {4}, year). Check that the reference initials are correct."
  ],
  [
    "网页/在线资源（推测）",
    "Webpage / Online Resource (inferred)"
  ],
  [
    "学位论文（推测）",
    "Thesis / Dissertation (inferred)"
  ],
  [
    "书籍章节（推测）",
    "Book Chapter (inferred)"
  ],
  [
    "期刊文章（推测，出版信息不完整）",
    "Journal Article (inferred; incomplete publication information)"
  ],
  [
    "图书/报告（推测）",
    "Book / Report (inferred)"
  ],
  [
    "期刊文章（推测）",
    "Journal Article (inferred)"
  ],
  [
    "未识别类型（按通用规则检查）",
    "Unknown Type (general checks applied)"
  ],
  [
    "存在连续空格，建议压缩为空格。",
    "Replace repeated spaces with a single space."
  ],
  [
    "空格",
    "Spacing"
  ],
  [
    "该参考条目结尾缺少句号。APA 7 中大多数条目以句号结尾（以 URL 或 DOI 结尾的除外）。",
    "This reference may be missing a final period. Most APA 7 references end with a period, except those ending with a URL or DOI."
  ],
  [
    "标点",
    "Punctuation"
  ],
  [
    "未找到年份括号格式：应类似 (2020). 或 (n.d.).",
    "No date in parentheses found. Use a form such as (2020). or (n.d.)."
  ],
  [
    "年份",
    "Year"
  ],
  [
    "年份括号后通常需要句号：...(2020). Title...",
    "A period usually follows the publication date: …(2020). Title…"
  ],
  [
    "检测到 doi: 前缀；APA 7 推荐改为 DOI URL（https://doi.org/...）。",
    "Replace doi: with a DOI URL: https://doi.org/…"
  ],
  [
    "检测到 dx.doi.org 前缀的 DOI；APA 7 推荐写成 https://doi.org/{1}。",
    "Use https://doi.org/{1} instead of dx.doi.org."
  ],
  [
    "检测到 http:// 非加密的 DOI URL；APA 7 推荐使用 https://doi.org/{1}。",
    "Use https://doi.org/{1} instead of an http:// DOI link."
  ],
  [
    "URL 末尾疑似粘连了多余符号（括号/逗号等）。",
    "Check for extra punctuation after the URL, such as a parenthesis or comma."
  ],
  [
    "URL/DOI 行末一般不加句号。",
    "A URL or DOI normally has no final period."
  ],
  [
    "检测到疑似裸 DOI；APA 7 推荐写成 https://doi.org/ + DOI。",
    "This may be a bare DOI. Use https://doi.org/ followed by the DOI."
  ],
  [
    "页码范围建议使用连接号 “–”（en dash），而不是连字符 “-”。",
    "Use an en dash (–) in page ranges."
  ],
  [
    "页码",
    "Pages"
  ],
  [
    "作者缩写应为 et al.：et 后不加句点，两词之间留空格，al 后需有句点。",
    "Write the abbreviation as et al.: no period after et, a space between the words, and a period after al."
  ],
  [
    "作者",
    "Authors"
  ],
  [
    "“,&” 前后建议加空格：\", &\"。",
    "Add a space between the comma and “&”: use “, &”."
  ],
  [
    "作者名字首字母通常带句点：\"Wang, H.\"",
    "Author initials usually need periods, e.g., “Wang, H.”"
  ],
  [
    "作者首字母",
    "Author Initials"
  ],
  [
    "无日期应写为 \"n.d.\"（两个点都要），当前写法缺少句点。",
    "Write an undated work as “n.d.” with both periods."
  ],
  [
    "日期",
    "Date"
  ],
  [
    "未找到日期括号。APA 7 要求作者后紧跟日期并置于括号中，如 (2020).",
    "No date in parentheses found. In APA 7, place the date after the author, e.g., (2020)."
  ],
  [
    "检测到括号，但括号内没有年份。请确认日期是否写在括号内，如 (2020).",
    "Parentheses were found without a year. Check that the date is inside them, e.g., (2020)."
  ],
  [
    "年份后跟随逗号，但未识别到月份或季节（用于杂志/新闻等）。当前内容：\"{1}\"。",
    "A comma follows the year, but no month or season was recognized. Current text: “{1}.”"
  ],
  [
    "已识别到月份/季节，但缺少具体日期或日期范围，如 (2014, January 12–14)。",
    "A month or season was recognized without a day or date range, e.g., (2014, January 12–14)."
  ],
  [
    "无日期消歧应使用连字符：应为 (n.d.-{1}.)，当前缺少连字符。",
    "Use a hyphen to disambiguate undated works: (n.d.-{1}.)."
  ],
  [
    "APA 不允许在参考文献列表中写 \"et al.\"，应列出所有作者。",
    "Do not use “et al.” in the reference list; list the required authors."
  ],
  [
    "标题大小写待核对：部分词以大写开头，可能是专有名词、术语或标题中引用的名称，无法仅凭大写判断为 Title Case。APA 7 通常使用 sentence case，首词、冒号后首词与专有名词可大写；请对照原题名核对。",
    "Check title capitalization. APA 7 usually uses sentence case, with capitals for the first word, the first word after a colon, and proper nouns. Capitals may be valid names or terms; compare with the published title."
  ],
  [
    "大小写",
    "Capitalization"
  ],
  [
    "未检测到作者。请检查该条目是否符合 APA 参考格式（含作者与日期）。",
    "No author detected. Check the author and date at the start of this reference."
  ],
  [
    "作者名疑似为 \"First Last\" 顺序。APA 7 要求作者姓倒置为 \"Surname, Initials\" 格式（如 \"Smith, J.\"）。{1}",
    "The author may be in given-name–surname order. APA 7 uses “Surname, Initials,” e.g., “Smith, J.” {1}",
    [
      1
    ]
  ],
  [
    "建议改为 \"{1}\"。",
    "Consider “{1}.”"
  ],
  [
    "组织作者 \"{1}\" 后不应跟 \"{2}\"，应直接以句点结束作者区。",
    "Do not put “{2}” after the group author “{1}.” End the author element with a period."
  ],
  [
    "参考文献末两位作者之间应使用 \"&\" 而非 \"and\"，如 \"Wang, H., & Chen, L.\"。",
    "Use “&” rather than “and” between the last two reference authors, e.g., “Wang, H., & Chen, L.”"
  ],
  [
    "\"&\" 后应有空格。",
    "Add a space after “&”."
  ],
  [
    "\"&\" 仅应用于连接最后两位作者，不能用于其它作者之间。",
    "Use “&” only between the last two authors."
  ],
  [
    "作者首字母 \"{1}\" 后应有句点，如 \"{2}.\"。",
    "Add a period after the initial “{1},” e.g., “{2}.”"
  ],
  [
    "首字母之间不应有逗号，如 \"M. A.\"（用点号和空格分隔）。",
    "Do not separate initials with commas. Use periods and spaces, e.g., “M. A.”"
  ],
  [
    "作者首字母之间应有空格，如 \"M. A.\" 而非 \"M.A.\"。",
    "Separate initials with spaces: “M. A.” rather than “M.A.”"
  ],
  [
    "作者姓氏 \"{1}\" 后应有逗号，如 \"{2}, {3}.\"。",
    "Add a comma after the surname “{1},” e.g., “{2}, {3}.”"
  ],
  [
    "作者末尾、日期括号前不应有多余逗号。",
    "Remove the extra comma before the date."
  ],
  [
    "后缀（Jr./Sr./II 等）应位于作者首字母之后，如 \"Smith, J., Jr.\"。",
    "Place suffixes such as Jr., Sr., and II after the initials, e.g., “Smith, J., Jr.”"
  ],
  [
    "APA 7 要求列出前 19 位作者，然后用省略号（...）接最后一位作者（针对 21+ 作者），且省略号后不需要 \"&\"。",
    "For 21 or more authors, APA 7 lists the first 19, an ellipsis (…), and the final author. Do not add “&” after the ellipsis."
  ],
  [
    "省略号（...）后接最后一位作者时，不需要使用 \"&\"。",
    "Do not add “&” between an ellipsis and the final author."
  ],
  [
    "编者格式应为 \"({1}.)\" 或 \"({2}s.)\"，当前缺句点。",
    "Use “({1}.)” or “({2}s.)” for editors, including the periods."
  ],
  [
    "编者",
    "Editors"
  ],
  [
    "编者信息（Eds.）前不应有多余逗号。",
    "Remove the extra comma before the editor designation (Eds.)."
  ],
  [
    "编者信息应使用 \"(Ed.)\" 或 \"(Eds.)\" 格式（带括号）。",
    "Use parentheses around the editor designation: “(Ed.)” or “(Eds.)”."
  ],
  [
    "期刊名与已确认的官方写法「{1}」不一致。请检查「{2}」。",
    "The journal name differs from the confirmed official name “{1}.” Check “{2}.”"
  ],
  [
    "大小写：期刊名",
    "Capitalization: Journal Name"
  ],
  [
    "期刊名大小写待核对：尚未核实官方刊名写法，「{1}」与通常的 Title Case 惯例不同，也可能是刊名的特殊拼写；请对照官方刊名确认。",
    "Check the journal’s official capitalization. “{1}” differs from standard title case, but may be the journal’s preferred spelling."
  ],
  [
    "低置信度：期刊名中的「{1}」可能是 PDF 换行连字符产生的单词片段，无法可靠判断大小写。请对照原文核对；若为排版断词，无需修改原文；若为词语本身的连字符，应保留。",
    "“{1}” may be split across PDF lines, so its capitalization is uncertain. Check the document. Ignore a line-break hyphen; keep any hyphen that belongs to the word."
  ],
  [
    "{1}的字体样式信息不足，无法可靠判断是否为斜体，请在原文中人工核对。",
    "Font data is insufficient to check italics for {1}. Check the document.",
    [
      1
    ]
  ],
  [
    "斜体待核对：{1}",
    "Italics Need Review: {1}",
    [
      1
    ]
  ],
  [
    "未检测到卷号/期号/页码。请确认：①若为已正式出版的期刊文章，通常需补充卷(期)与页码（或文章编号 article number）；②若尚未分配卷期页码、以 DOI 在线优先发表，应在期刊名后注明 “Advance online publication.”",
    "No volume, issue, or pages detected. Check for volume(issue) and pages or an article number. For online-first articles without these details, check whether “Advance online publication.” is needed."
  ],
  [
    "卷期/页码",
    "Volume / Issue / Pages"
  ],
  [
    "未检测到 DOI。若该期刊文章有 DOI，APA 7 应以 https://doi.org/... 格式列出。",
    "No DOI was detected. If the article has one, APA 7 lists it as https://doi.org/…"
  ],
  [
    "期刊名在 APA 7 中应为斜体。",
    "Italicize the journal name in APA 7."
  ],
  [
    "斜体：期刊名",
    "Italics: Journal Name"
  ],
  [
    "期刊名",
    "Journal Name"
  ],
  [
    "卷号（volume）在 APA 7 中应为斜体。",
    "Italicize the volume number in APA 7."
  ],
  [
    "斜体：卷号",
    "Italics: Volume"
  ],
  [
    "卷号",
    "Volume"
  ],
  [
    "期号（issue）通常不需要斜体（卷号斜体，期号不斜体）。",
    "Italicize the volume number; keep the issue number in regular type."
  ],
  [
    "斜体：期号",
    "Italics: Issue"
  ],
  [
    "期刊名后通常有逗号：Journal Title, 12(3), ...",
    "A comma usually follows the journal name: Journal Title, 12(3), …"
  ],
  [
    "页码/文章编号待核对：卷期后仅有一个数字，可能是单页页码或文章编号 article number，不能据此认定缺少页码范围。请对照原文确认；若为文章编号，可保留该数字。",
    "A single number may be a page or article number. Check the publication before treating it as an incomplete page range."
  ],
  [
    "页码/文章编号",
    "Pages / Article Number"
  ],
  [
    "未检测到页码范围；若是期刊文章通常需要页码（或文章编号/eLocator）。",
    "No page range detected. Check for pages or an article number / eLocator."
  ],
  [
    "检测到 DOI 但不是 doi.org URL；APA 7 推荐用 https://doi.org/...",
    "Use https://doi.org/ followed by the DOI."
  ],
  [
    "图书/报告标题在 APA 7 中通常需要斜体。",
    "Book and report titles generally need italics in APA 7."
  ],
  [
    "斜体：标题",
    "Italics: Title"
  ],
  [
    "图书/报告标题",
    "Book / Report Title"
  ],
  [
    "书名末尾的句号（分隔引用元素的标点）不应斜体。",
    "The period separating the book title from the next element should not be italicized."
  ],
  [
    "斜体：句号",
    "Italics: Period"
  ],
  [
    "出版信息待核对：冒号前的文字可能是出版地，也可能属于副标题或出版社名称。APA 7 图书出版信息通常不写出版地，请先确认该字段的含义。",
    "Check the publication details. Text before a colon may be a place, subtitle, or publisher. APA 7 usually omits publication places from book references."
  ],
  [
    "出版信息",
    "Publication Information"
  ],
  [
    "标题大小写待核对：大写词可能属于专有名词或术语，无法仅凭大写判断为 Title Case。APA 7 通常使用 sentence case，首词、冒号后首词与专有名词可大写；请对照原题名核对。",
    "Check title capitalization. APA 7 usually uses sentence case, with capitals for the first word, the first word after a colon, and proper nouns. Names and terms may retain capitals."
  ],
  [
    "学位论文标题在 APA 7 参考文献中应使用斜体。",
    "Italicize thesis and dissertation titles in APA 7 references."
  ],
  [
    "斜体：学位论文标题",
    "Italics: Thesis / Dissertation Title"
  ],
  [
    "学位论文标题",
    "Thesis / Dissertation Title"
  ],
  [
    "方括号内建议使用文献类型 “Doctoral dissertation”，不要使用学位缩写 “Ph.D.”；格式为 [Doctoral dissertation, 授予机构]。",
    "Use a description such as “Doctoral dissertation” in brackets rather than the degree abbreviation “Ph.D.” Format: [Doctoral dissertation, Awarding Institution]."
  ],
  [
    "学位论文类型",
    "Thesis / Dissertation Type"
  ],
  [
    "学位论文说明应包含论文类型和授予机构，如 [Doctoral dissertation, University Name] 或 [Master’s thesis, University Name]。",
    "Include the thesis or dissertation type and the institution that awarded the degree, e.g., [Doctoral dissertation, University Name] or [Master’s thesis, University Name]."
  ],
  [
    "学位论文类型/机构",
    "Thesis / Dissertation Type and Institution"
  ],
  [
    "ProQuest 学位论文若有出版编号，应在标题后加入 “(Publication No. …)”。",
    "For a ProQuest dissertation with a publication number, add “(Publication No. …)” after the title."
  ],
  [
    "出版编号",
    "Publication Number"
  ],
  [
    "ProQuest 学位论文应注明数据库名称 “ProQuest Dissertations & Theses Global”。",
    "For a ProQuest dissertation, name the database “ProQuest Dissertations & Theses Global.”"
  ],
  [
    "数据库名称",
    "Database Name"
  ],
  [
    "学位论文 URL 前通常应注明数据库、机构库或档案名称。",
    "Place the thesis or dissertation URL after the database or repository name."
  ],
  [
    "来源名称",
    "Source Name"
  ],
  [
    "已发表的学位论文应在方括号说明后注明数据库、机构库或档案名称。",
    "For a published thesis or dissertation, add the database, repository, or archive name after the bracketed description."
  ],
  [
    "书籍章节的章节标题应为正体（不斜体），APA 7 仅书名斜体。",
    "Keep the chapter title in regular type; italicize only the book title."
  ],
  [
    "斜体：章节标题",
    "Italics: Chapter Title"
  ],
  [
    "书籍章节所在书籍的书名「{1}」应为斜体。",
    "Italicize the book title “{1}” in this chapter reference."
  ],
  [
    "斜体：书名",
    "Italics: Book Title"
  ],
  [
    "书名",
    "Book Title"
  ],
  [
    "\"In\" 应为正体（不斜体）。",
    "Keep “In” in regular type."
  ],
  [
    "斜体：In",
    "Italics: In"
  ],
  [
    "编者标记 \"(Ed./Eds.)\" 应为正体（不斜体）。",
    "Keep “(Ed./Eds.)” in regular type."
  ],
  [
    "斜体：编者",
    "Italics: Editors"
  ],
  [
    "版次（如 4th ed.）或卷号（如 Vol. 1）信息应为正体（不斜体），置于圆括号内。",
    "Keep edition and volume details in regular type inside parentheses, e.g., (4th ed.) or (Vol. 1)."
  ],
  [
    "斜体：版次/卷号",
    "Italics: Edition / Volume"
  ],
  [
    "书籍章节的页码应使用 \"pp.\"（多页）或 \"p.\"（单页）前缀，如 (pp. 11–25)。",
    "Use “pp.” for multiple chapter pages or “p.” for one, e.g., (pp. 11–25)."
  ],
  [
    "网页标题在 APA 7 中通常需要斜体（页面标题斜体，网站名不斜体）。",
    "Italicize the webpage title; keep the website name in regular type."
  ],
  [
    "斜体：网页标题",
    "Italics: Webpage Title"
  ],
  [
    "网页标题",
    "Webpage Title"
  ],
  [
    "网站名通常不需要斜体。",
    "Keep website names in regular type."
  ],
  [
    "斜体：网站名",
    "Italics: Website Name"
  ],
  [
    "学位论文",
    "Thesis / Dissertation"
  ],
  [
    "书籍章节",
    "Book Chapter"
  ],
  [
    "期刊文章",
    "Journal Article"
  ],
  [
    "图书/报告",
    "Book / Report"
  ],
  [
    "网页/在线资源",
    "Webpage / Online Resource"
  ],
  [
    "空行",
    "Blank Line"
  ],
  [
    "参考文献区域识别有误？点击调整",
    "Reference section incorrect? Adjust it here"
  ],
  [
    "无法读取剪贴板（可能是浏览器权限限制）。你可以用 Cmd/Ctrl+Shift+V 粘贴纯文本。",
    "Clipboard access is unavailable. Use Cmd/Ctrl+Shift+V to paste plain text."
  ],
  [
    "已从 Word 导入：正文约 {1} 段，参考文献约 {2} 项，已保留原文结构和格式。已自动开始检测。",
    "Word imported: about {1} body paragraphs and {2} references, with structure and formatting preserved. Checking started automatically."
  ],
  [
    "未能确认参考文献区域，已保留全部正文。请核对参考文献区域或将列表粘贴到右侧框。",
    "The reference section is uncertain. All body text is retained. Adjust the section boundaries or paste the references into the editor."
  ],
  [
    "已忽略 {1} 处文档统计信息。",
    "Skipped document statistics: {1}."
  ],
  [
    "Word 原文渲染模块未加载，请刷新页面。",
    "The Word renderer did not load. Refresh the page."
  ],
  [
    "Word 原文排版渲染失败：{1}",
    "Could not display the Word document layout: {1}"
  ],
  ["返回原处", "Back to reading"],
  [
    "返回阅读位置",
    "Back to Reading Position"
  ],
  [
    "复核记录暂存失败，本次判断仅保留在内存中。",
    "Could not save this decision. It will remain available until this session ends."
  ],
  [
    "查看引用与对应参考文献",
    "View citation and matching references"
  ],
  [
    "目前仅支持 .docx 格式（Word 2007 及以上）。.doc 旧格式请在 Word 中“另存为” .docx 后重试。",
    "Only .docx files (Word 2007 or later) are supported. Save older .doc files as .docx and try again."
  ],
  [
    "正在读取并解析 Word 文档…",
    "Reading Word document…"
  ],
  [
    "读取 Word 文档失败：{1}",
    "Could not read the Word document: {1}"
  ],
  [
    "审阅区已用 docxjs 渲染原文档版式；页面划分由浏览器估算，可能与 Word 不一致。",
    "Word pages are rendered in your browser. Page breaks may differ from Word."
  ],
  [
    "已读取 {1} 条脚注，并在对应正文位置参与检测。",
    "Included {1} footnotes at their positions in the body text."
  ],
  [
    "区域判断暂存失败，关闭页面后可能丢失。",
    "Could not save the reference section. Changes may be lost when you close this page."
  ],
  [
    "撤销暂存失败，关闭页面后可能丢失。",
    "Could not save the undo. Changes may be lost when you close this page."
  ],
  [
    "PDF 解析模块未加载，请刷新页面后重试。",
    "The PDF parser did not load. Refresh the page and try again."
  ],
  [
    "正在本地解析 PDF…",
    "Reading PDF on your device…"
  ],
  [
    "原文已打开 · 正在导入，引用和条目数量尚未完成",
    "Document ready · Importing and counting citations…"
  ],
  [
    "原文可阅读 · 提取 {1} / {2} 页",
    "Document ready · Reading page {1} of {2}"
  ],
  [
    "原文可阅读 · 正在拆分参考文献",
    "Document ready · Separating references"
  ],
  [
    "，已合并跨页参考文献",
    "; entries spanning multiple pages have been joined"
  ],
  [
    "，已读取可识别的字体样式；无法判断的斜体将提示人工核对",
    "; detectable font styles preserved; uncertain italics need review"
  ],
  [
    "；字体样式信息不足，斜体需在原文中人工核对",
    "; incomplete font data; check italics in the document"
  ],
  [
    "已从 PDF 导入：共 {1} 页、约 {2} 条参考文献{3}{4}。点击右侧批注可定位到原 PDF。",
    "PDF imported: {1} pages and about {2} references{3}{4}. Click a comment to find the text."
  ],
  [
    "读取 PDF 失败：{1}",
    "Could not read the PDF: {1}"
  ],
  [
    "PDF 原文审阅",
    "PDF Review"
  ],
  [
    "Word 原文审阅",
    "Word Review"
  ],
  [
    "左侧显示导入的 PDF 原版式；点击右侧批注可定位到原文。",
    "PDF pages appear on the left. Click a comment to find the relevant text."
  ],
  [
    "左侧显示导入的 Word 版式；点击文中的标注或右侧批注可跳转。页面划分可能与 Word 不一致。",
    "Word pages appear on the left. Click a highlight or comment to jump between them. Page breaks may differ from Word."
  ],
  [
    "未找到",
    "No matches"
  ],
  [
    "搜索中…",
    "Searching…"
  ],
  [
    "原文正在加载",
    "Loading document…"
  ],
  [
    "搜索失败，请重试",
    "Search failed. Please try again."
  ],
  [
    "定位失败，请重试",
    "Text not found. Try again."
  ],
  [
    "未找到参考文献所在的 PDF 页。",
    "Could not find the reference section in the PDF."
  ],
  [
    "未能在 Word 原文中定位参考文献。",
    "Could not find the references in the Word document."
  ],
  [
    "Word 原文正在渲染，请稍后再试。",
    "Word pages are still loading. Try again shortly."
  ],
  [
    "第 {2} 页",
    "Page {2}"
  ],
  [
    "低置信度",
    "Low Confidence"
  ],
  [
    "未能在 PDF 原文中定位该参考文献。",
    "Reference not found in the PDF."
  ],
  [
    "未能在原文中定位该参考文献。",
    "Reference not found in the document."
  ],
  [
    "本次问题已全部解决或忽略。",
    "All issues have been resolved or ignored."
  ],
  [
    "未发现高频问题，仍需人工核对",
    "No common issues detected. Review the document for anything missed."
  ],
  [
    "格式问题",
    "Formatting Issue"
  ],
  [
    "全部",
    "All"
  ],
  [
    "待人工核对",
    "Needs Review"
  ],
  [
    "复制该卡片内容",
    "Copy this comment"
  ],
  [
    "忽略该问题",
    "Ignore Issue"
  ],
  [
    "本次不再提醒该分类下的问题",
    "Ignore this issue category for the current review"
  ],
  [
    "忽略此类问题",
    "Ignore Category"
  ],
  [
    "{1} {2} 页",
    "{1} {2}",
    [
      1
    ]
  ],
  [
    "推测第",
    "Estimated page"
  ],
  [
    "原文第",
    "Page"
  ],
  [
    "出现 {1} 次",
    "{1} occurrences"
  ],
  [
    "✓ 已解决",
    "✓ Resolved"
  ],
  [
    "在全文中搜索：",
    "Search the document:"
  ],
  [
    "在原文中搜索 {1}",
    "Search the document for {1}"
  ],
  [
    "收起",
    "Collapse"
  ],
  [
    "已解决",
    "Resolved"
  ],
  [
    "请等待本次检查完成后再导出。",
    "Wait for this check to finish before exporting."
  ],
  [
    "问题",
    "Issue"
  ],
  [
    "批注清单已导出：{1}",
    "Comments exported: {1}"
  ],
  [
    "无法保存文件。",
    "Could not save the file."
  ],
  [
    "导出失败：{1}",
    "Export failed: {1}"
  ],
  [
    "正在显示已完成的审查结果…",
    "Opening saved results…"
  ],
  [
    "条目拆分完成 · 正在检查参考文献格式",
    "References identified · Checking reference formatting"
  ],
  [
    "条目拆分完成 · 正在识别正文引用与分析对应关系",
    "References identified · Matching in-text citations…"
  ],
  [
    "本地分析失败：{1}",
    "Local analysis failed: {1}"
  ],
  [
    "参考文献未按当前规则顺序排列：该条目（{1}）应排在「{2}」之前。",
    "Reference {1} is out of order. It should come before “{2}.”"
  ],
  [
    "字母顺序",
    "Alphabetical Order"
  ],
  [
    "未被引用",
    "Uncited Reference"
  ],
  [
    "引用缺失：未在参考文献中找到",
    "No matching reference found"
  ],
  [
    "（正文为空，请返回编辑视图粘贴正文后再检测。）",
    "(No body text. Return to Edit, paste your text, and check again.)"
  ],
  [
    "在已识别的正文中未发现此条引用，请核对。",
    "No citation found for this reference in the detected body text. Check the document."
  ],
  [
    "待核对",
    "Needs Review"
  ],
  [
    "错误",
    "Error"
  ],
  [
    "警告",
    "Warning"
  ],
  [
    "提示",
    "Notice"
  ],
  [
    "原文件页码（依据 Word 分页符估算，可能与实际打印页码略有出入）",
    "Page number estimated from Word page breaks; may differ from the printed page number"
  ],
  [
    "格式检查完成 · {1} 条参考文献{2}",
    "Format check complete · {1} references{2}",
    [
      2
    ]
  ],
  [
    "· 尚未确认参考文献区域，请点击调整手动指定范围",
    "· Reference section not confirmed; set its boundaries manually"
  ],
  [
    "本地识别完成 · {1} 篇次引用 · {2}",
    "Analysis complete · {1} citations · {2}",
    [
      2
    ]
  ],
  [
    "尚未确认参考文献区域，请点击调整手动指定范围",
    "Reference section not confirmed; set its boundaries manually"
  ],
  [
    "尚未识别到参考文献，请在编辑区补充文献条目",
    "No references detected; add entries in the editor"
  ],
  [
    "本地识别完成 · {1} 篇次引用 · {2} 条参考文献（可点击查看对应关系）",
    "Analysis complete · {1} citations · {2} references (click to view matches)"
  ],
  [
    "① 文中引用按出现次数排序",
    "① Citation Frequency"
  ],
  [
    "共识别 {1} 个不同引用，总出现 {2} 次（同一作者+年份合并计数）。",
    "Works cited: {1} · Citations: {2} (grouped by author and year)."
  ],
  [
    "未识别到正文中的引用。请先在左侧粘贴正文并运行检测。",
    "No in-text citations detected. Paste the body text and run a check."
  ],
  [
    "② 参考文献年份区间排序",
    "② Reference Publication Years"
  ],
  [
    "未识别到含有效年份的参考文献。",
    "No references with valid publication years found."
  ],
  [
    "共 {1} 条参考文献含有效年份，年份区间为 {2}–{3}。",
    "{1} references · Publication years: {2}–{3}."
  ],
  [
    "③ 参考文献中期刊名字出现次数排序",
    "Journals"
  ],
  [
    "未识别到期刊类参考文献。期刊名通常以斜体呈现，或符合「期刊名, 卷(期), 页码」格式。",
    "No journal articles detected. Check for italicized journal names or volume, issue, and page details."
  ],
  [
    "共识别 {1} 种期刊。",
    "{1} journals found."
  ],
  [
    "分布分析失败：{1}",
    "Citation analytics failed: {1}"
  ],
  [
    "跳转参考文献失败：{1}",
    "Could not navigate to references: {1}"
  ],
  [
    "跳转失败：{1}",
    "Navigation failed: {1}"
  ],
  [
    "内容已修改，请重新检测以更新引用链接。",
    "Content changed. Check again to update citation links."
  ],
  [
    "PDF 原文视图加载失败：{1}",
    "Could not display the PDF: {1}"
  ],
  [
    "本地分析已取消。",
    "Local analysis canceled."
  ],
  [
    "规则已改变，请重新导入文档。",
    "Rules changed. Import the document again."
  ],
  [
    "(无法识别的条目)",
    "(Unrecognized entry)"
  ],
  [
    "引用与参考文献",
    "Citation and References"
  ],
  [
    "上一项",
    "Previous"
  ],
  [
    "下一项",
    "Next"
  ],
  [
    "已找到唯一对应文献",
    "One matching reference found"
  ],
  [
    "多个候选，请核对",
    "Multiple possible matches; please review"
  ],
  [
    "作者或年份不一致，请核对",
    "Author or year mismatch; please review"
  ],
  [
    "对应关系待核对",
    "Match needs review"
  ],
  [
    "· 已人工确认对应关系",
    "· Match confirmed manually"
  ],
  [
    "尚未确认对应条目，可在参考文献列表中核对。",
    "No match confirmed. Check the reference list."
  ],
  [
    "文档原文 · 参考文献 {1}{2}",
    "Document · Reference {1}{2}"
  ],
  [
    "候选依据：{1}",
    "Why this may match: {1}"
  ],
  [
    "转至参考文献列表",
    "Go to reference list"
  ],
  [
    "查看核验结果",
    "View Verification"
  ],
  [
    "联网核验",
    "Verify Online"
  ],
  [
    "重新联网核验",
    "Verify Again"
  ],
  [
    "正在向公开索引查询…",
    "Searching public indexes…"
  ],
  [
    "联网核验失败；本地对应关系和原文仍已保留。",
    "Online check failed. Local matches and document text are retained."
  ],
  [
    "核验已取消，可重新核验。",
    "Verification canceled. Try again when ready."
  ],
  [
    "网络搜索",
    "Web Search"
  ],
  [
    "学术搜索",
    "Google Scholar"
  ],
  [
    "人工纠正对应关系",
    "Correct Citation Match"
  ],
  [
    "搜索参考文献作者、标题或年份",
    "Search reference authors, titles, or years"
  ],
  [
    "搜索对应参考文献",
    "Search for a matching reference"
  ],
  [
    "选择正确对应的参考文献",
    "Choose the correct reference"
  ],
  [
    "确认对应所选文献",
    "Confirm Match"
  ],
  [
    "标记此处不是引用",
    "Mark as Not a Citation"
  ],
  [
    "没有匹配的参考文献，请更换关键词。",
    "No matching references. Try another search term."
  ],
  [
    "{1} 条匹配文献",
    "{1} matching references"
  ],
  [
    "共 {1} 条参考文献",
    "{1} references"
  ],
  [
    "仅改变本次引用的人工判断；作者或年份差异仍会提示，可在人工复核面板撤销。",
    "Applies only to this citation. Author and year differences will still be flagged. Undo this in the review panel."
  ],
  [
    "外部元数据 · {1}",
    "Source data · {1}"
  ],
  [
    "公开索引",
    "Public indexes"
  ],
  [
    "来源记录相符（仍需核对原文）",
    "Source record matches; check the publication too"
  ],
  [
    "请求失败，请重试",
    "Request failed. Please try again."
  ],
  [
    "索引暂无结果，不能据此判断文献不存在",
    "No records found here. The source may still exist."
  ],
  [
    "来源字段需复核",
    "Source fields need review"
  ],
  [
    "候选：{1}",
    "Candidate: {1}"
  ],
  [
    "候选来源：{1}",
    "Found in: {1}"
  ],
  [
    "查看候选来源",
    "View Source"
  ],
  [
    "年份：参考文献 {1}；索引记录 {2} · {3}",
    "Year: reference {1}; source record {2} · {3}"
  ],
  [
    "未识别",
    "Not recognized"
  ],
  [
    "不一致",
    "Mismatch"
  ],
  [
    "需核对",
    "Needs Review"
  ],
  [
    "相符",
    "Match"
  ],
  [
    "未提供／无法核验",
    "Missing / Cannot Verify"
  ],
  [
    "请打开出版原文核验出版年份。",
    "Check the publication year."
  ],
  [
    "打开出版原文核验年份",
    "Check Publication Year"
  ],
  [
    "作者—年份",
    "Author–Date"
  ],
  [
    "数字编号",
    "Numbered"
  ],
  [
    "作者／短标题／页码",
    "Author / Short Title / Page Number"
  ],
  [
    "文献标签",
    "Reference Labels"
  ],
  [
    "脚注／尾注",
    "Footnotes / Endnotes"
  ],
  [
    "尚未确定",
    "Undetermined"
  ],
  [
    "参考文献年份待核对",
    "Reference Year Needs Review"
  ],
  [
    "找到作者相符的参考文献，但未能可靠提取出版年份；请先核对参考文献的日期字段。",
    "Authors match, but the publication year is unclear. Check the reference date."
  ],
  [
    "正文与参考文献中的原版／再版年份信息不一致，请核对两个年份。",
    "Original publication or reprint years differ. Check both dates."
  ],
  [
    "同作者同年份的文献标识不一致或不明确，请核对年份后的字母。",
    "Check the year suffix used to distinguish works by the same authors in the same year."
  ],
  [
    "找到同作者的参考文献，但年份不同；请核对是否为同一篇文献。",
    "A reference with matching authors but a different year was found. Check whether it is the same work."
  ],
  [
    "作者所有格待核对",
    "Check Possessive Form"
  ],
  [
    "正文作者后含有 's/’s，可能是正常的所有格，也可能是误加的字符。请核查原文的所有格写法，并确认引用中的作者名单是否完整。",
    "Check the possessive ending ('s or ’s) and confirm that all cited authors are listed."
  ],
  [
    "正文使用等／et al. 省略作者，但同年同第一作者的参考文献只有两位作者，请核对作者写法。",
    "This citation abbreviates the authors with et al., but the reference with the same first author and year has only two authors. Check the names."
  ],
  [
    "找到第一作者和年份相同的参考文献，但作者名单或首字母不同，请核对。",
    "The first author and year match, but the author list or initials differ."
  ],
  [
    "正文作者姓名与参考文献作者姓名不一致。找到年份相同、作者拼写相近的候选条目，请核对姓名及对应关系。",
    "The author names differ. A reference from the same year has a similar name; check the spelling and match."
  ],
  [
    "候选：",
    "Candidate:"
  ],
  [
    "查看拆开／合并候选",
    "Review Split / Merge Options"
  ],
  [
    "合并：保留为当前一条。",
    "Merge: keep this as one entry."
  ],
  [
    "拆开：以下原文作为下一条起点。",
    "Split: start the next entry at the following text."
  ],
  [
    "前一部分：",
    "Text before the split:"
  ],
  [
    "请对照原文，在编辑区确认条目边界。",
    "Compare with the document and confirm the entry boundary in the editor."
  ],
  [
    "正文中的差异",
    "Difference in citation"
  ],
  [
    "候选文献中的差异",
    "Difference in candidate reference"
  ],
  [
    "跳转到正文引文",
    "Go to the in-text citation"
  ],
  [
    "正文",
    "Citation"
  ],
  [
    "原文对照：",
    "Compare:"
  ],
  [
    "差异对照：",
    "Differences:"
  ],
  [
    "跳转到作者首字母附近的参考文献列表",
    "Go to the reference list near this author’s surname"
  ],
  [
    "跳转到对应参考文献",
    "Go to matching reference"
  ],
  [
    "参考文献列表相近位置",
    "Nearby References"
  ],
  [
    "候选文献",
    "Candidate"
  ],
  [
    "参考文献列表为空",
    "The reference list is empty"
  ],
  [
    "编号或标签一致",
    "Number or label matches"
  ],
  [
    "完整作者结构一致",
    "All authors match"
  ],
  [
    "部分作者及顺序一致",
    "Some authors match in the same order"
  ],
  [
    "已列首字母一致",
    "Listed initials match"
  ],
  [
    "首字母存在差异",
    "Initials differ"
  ],
  [
    "出版日期一致",
    "Publication date matches"
  ],
  [
    "出版日期存在差异",
    "Publication date differs"
  ],
  [
    "参考文献字段可靠",
    "Reference details detected reliably"
  ],
  [
    "参考文献字段待核对",
    "Reference fields need review"
  ],
  [
    "引用排序待核对",
    "Citation Order Needs Review"
  ],
  [
    "{1}不同引文风格可能采用不同顺序，请参阅具体的引文风格后核对。",
    "{1} Check your style’s citation ordering rules.",
    [
      1
    ]
  ],
  [
    "同一括号内的引用顺序待核对：英文在前、中文在后；英文按第一作者姓氏字母序，中文按第一作者姓名首字的拼音排序。",
    "Within parentheses, list English works before Chinese works. Sort by the first author’s surname, using pinyin for Chinese names."
  ],
  [
    "同一括号内的引用未按第一作者姓氏的字母顺序排列。",
    "Citations within these parentheses are not in alphabetical order by first-author surname."
  ],
  [
    "参考文献边界待核对",
    "Reference Boundary Needs Review"
  ],
  [
    "此条保留了拆开与合并两种边界解释，请对照原文核对；尚未自动改变条目。",
    "This may be one reference or two. Check the document and confirm the boundary. No changes were made."
  ],
  [
    "引用体系可能不一致",
    "Possible Mixed Citation Systems"
  ],
  [
    "全文主要采用{1}体系，同时识别到{2}引用。请核对是否符合所采用的引用规范；脚注／尾注本身不要求与正文采用相同标记。",
    "The main citation system is {1}; {2} citations were also found. Check your style. Notes may use different markers from body citations.",
    [
      1,
      2
    ]
  ],
  [
    "通过原文作者词元和候选年份找到了可能的文献，但作者名单或出版年尚未可靠解析；请核对字段来源，召回结果不代表已确认对应。",
    "Author names and a possible year suggest a match, but the full author list or date is unclear. Check the document before confirming."
  ],
  [
    "已人工确认对应此文献，但原文作者、年份或标记仍需核对。",
    "Match confirmed manually. Check the authors, year, or citation marker."
  ],
  [
    "引用边界待核对",
    "Citation Boundary Needs Review"
  ],
  [
    "尚不能可靠区分说明文字和完整作者名单，不能据此判定引用缺失或作者错误；请核对原文中的引用边界。{1}",
    "It is unclear where the author list begins. Check the citation boundary before deciding whether an author or reference is missing. {1}",
    [
      1
    ]
  ],
  [
    "疑似作者或年份不一致",
    "Possible Author or Year Mismatch"
  ],
  [
    "在尚未确认的文献拆分候选中找到了此作者和年份；请先核对参考文献边界，暂不判定引用缺失或确认对应。",
    "This author and year appear in a possible reference with unconfirmed boundaries. Check where the entry starts and ends before confirming a match."
  ],
  [
    "{1} 此候选位于尚未确认的参考文献边界内，请同时核对条目拆分。",
    "{1} Check this reference’s boundaries before splitting it.",
    [
      1
    ]
  ],
  [
    "数字标记待核对",
    "Numeric Marker Needs Review"
  ],
  [
    "此数字可能是脚注／尾注标记，也可能是编号引用；尚未确认与编号参考文献的对应关系。请核对原文中的标记用途。",
    "This number may be a note marker or citation. Check its use in the document before matching it to a numbered reference."
  ],
  [
    "引用标记待核对",
    "Citation Marker Needs Review"
  ],
  [
    "此方括号标记可能是研究资料编号或文献标签，尚未找到对应参考文献标签，不能据此认定引用缺失或引用体系不一致。请核对原文中的标记用途。",
    "This marker may label research data or a reference. No matching reference label was found. Check its use before treating it as a missing reference or mixed citation system."
  ],
  [
    "引用对应待核对",
    "Citation Match Needs Review"
  ],
  [
    "参考文献使用 et al./等省略了部分作者，已列出的作者及年份相符，但无法核对正文中的完整作者名单或额外作者；请确认对应关系：{1}",
    "Authors and year match, but the reference uses et al. or an equivalent abbreviation. Check the full author list before confirming: {1}"
  ],
  [
    "找到年份相同、机构名称可能对应的参考文献；名称写法、中英文译名或机构与所属办公厅的关系尚需核对：{1}",
    "A reference from the same year may name the same organization. Check name variants, translations, and the relationship between the organization and its office: {1}"
  ],
  [
    "找到姓氏拼音和年份相符的中文参考文献，但尚不能可靠核对正文姓名首字母；请确认对应关系：{1}",
    "Pinyin surname and year match a Chinese reference, but the initials are uncertain. Confirm the citation match: {1}"
  ],
  [
    "存在多个可能对应的参考文献，不能确定具体条目：{1}",
    "Multiple possible references; no match confirmed: {1}"
  ],
  [
    "作者或年份不匹配",
    "Author or Year Mismatch"
  ],
  [
    "{1} 候选：{2}",
    "{1} Candidate: {2}",
    [
      1
    ]
  ],
  [
    "尚未确认参考文献区域，暂不能判断此引用是否缺失；请先核对或指定参考文献区域。",
    "Confirm the reference section before deciding whether this citation has a matching entry."
  ],
  [
    "未能可靠确定此引用的对应关系，请核对引文标记、参考文献边界或尚未识别的条目。",
    "No reliable match found. Check the citation marker, reference boundaries, and any unrecognized entries."
  ],
  [
    "已识别此引用，但参考文献列表中未找到对应{1}。",
    "No matching {1} found in the reference list.",
    [
      1
    ]
  ],
  [
    "编号 {1}",
    "number {1}"
  ],
  [
    "标签 {1}",
    "label {1}"
  ],
  [
    "条目",
    "entry"
  ],
  [
    "正文中存在与此条首部词元和候选年份相符的内容，但参考文献作者或出版年尚未可靠识别；请先核对字段与对应关系。中文单字和题名中的年份仅用于候选召回，不能据此确认引用。",
    "Opening words and a possible year suggest this reference is cited, but its authors or year are unclear. Check the details and match. Single Chinese characters and years in titles cannot confirm a citation."
  ],
  [
    "未能可靠拆分这组引用。参考文献反查在同一组内容中找到作者姓氏「{1}」和年份 {2}；可能存在分隔标点或引用边界问题，请人工核对各文献的对应关系。",
    "This citation group could not be split reliably. The reference list suggests the surname “{1}” and year {2} occur within it. Check punctuation and match each citation to its reference."
  ],
  [
    "低置信度提示：未识别到规范引用，但在参考文献区之前的内容中{1}作者姓氏「{2}」和年份 {3}。这可能是漏识别的引用，也可能只是正文提及；请人工确认该条是否被引用。",
    "Possible missed citation: the text before the references {1} “{2}” and {3}. This may be a citation or a passing mention; check the document.",
    [
      1
    ]
  ],
  [
    "找到相近位置出现的",
    "contains nearby occurrences of"
  ],
  [
    "分别找到",
    "contains separate occurrences of"
  ],
  [
    "此条位于尚未确认的文献区，不能据此判断是否未被引用。",
    "This entry’s reference section is unconfirmed. Confirm the section before marking the entry as uncited."
  ],
  [
    "此条参考文献尚未可靠识别，不能据此判断引用缺失或未被引用。",
    "This reference could not be identified reliably. Check it before deciding whether a reference or citation is missing."
  ],
  [
    "尚未可靠识别正文中的引用体系，不能判断此条是否未被引用。",
    "The citation system could not be detected reliably. Check the document before marking this entry as uncited."
  ],
  [
    "在已识别的正文及注释中未发现此条引用，请核对。",
    "No citation found in the detected body text or notes. Check the document."
  ],
  [
    "文件批量检查",
    "Batch Check"
  ],
  [
    "可在文件选择框中多选，也可将多篇论文一起拖入。检查结果先留在本次窗口中，点击保存后才写入本机。",
    "Select or drop multiple papers to check them together. Results stay in memory until you save them on this device."
  ],
  [
    "批量检查进度",
    "Batch check progress"
  ],
  [
    "返回批量检查",
    "Back to Batch Check"
  ],
  [
    "添加文件",
    "Add Files"
  ],
  [
    "开始检查",
    "Start Check"
  ],
  [
    "停止",
    "Stop"
  ],
  [
    "保存全部结果",
    "Save All Results"
  ],
  [
    "清空列表",
    "Clear List"
  ],
  [
    "列表中有尚未保存的结果，是否不保存并清空？",
    "Some results have not been saved. Clear the list without saving?"
  ],
  [
    "导入一个文件进入当前文档，多选文件打开批量检查窗口",
    "Import one file for review, or select multiple files to open Batch Check"
  ],
  [
    "请等待当前操作完成，或先暂停、停止本批检查。",
    "Wait for the current task, or pause or stop this batch first."
  ],
  [
    "每批最多添加 200 个文件。",
    "Add up to 200 files per batch."
  ],
  [
    "仅支持 Word / PDF",
    "Word / PDF only"
  ],
  [
    "本地批量检查引擎",
    "Local batch check engine"
  ],
  [
    "批量检查引擎加载失败。",
    "Could not load the batch check engine."
  ],
  [
    "文件超过 64 MB。",
    "The file exceeds 64 MB."
  ],
  [
    "检查已停止",
    "Check stopped"
  ],
  [
    "这篇论文在当前审阅页面有未保存修改，请先保存当前审查结果，避免覆盖。",
    "This paper has unsaved review changes. Save them before continuing."
  ],
  [
    "请等待当前检查完成或暂停后再保存。",
    "Pause the check or wait for it to finish before saving."
  ],
  [
    "部分结果未保存：{1}",
    "Some results were not saved: {1}"
  ],
  [
    "本批已完成的审查结果已保存到本机。",
    "Completed batch results saved on this device."
  ],
  [
    "{1}{2} / {3} 篇完成 · {4} 篇失败 · {5} 篇未保存",
    "{1}{2} / {3} completed · {4} failed · {5} unsaved",
    [
      1
    ]
  ],
  [
    "已暂停 ·",
    "Paused ·"
  ],
  [
    "已停止 ·",
    "Stopped ·"
  ],
  [
    "正在检查 ·",
    "Checking ·"
  ],
  [
    "请选择或拖入论文。",
    "Select or drop papers here."
  ],
  [
    "返回批量检查（{1} 篇）",
    "Back to Batch Check ({1} files)"
  ],
  [
    "继续检查",
    "Resume Check"
  ],
  [
    "继续",
    "Resume"
  ],
  [
    "文件",
    "File"
  ],
  [
    "进度",
    "Progress"
  ],
  [
    "待处理问题",
    "Open Issues"
  ],
  [
    "本地保存",
    "Saved"
  ],
  [
    "操作",
    "Actions"
  ],
  [
    "等待检查",
    "Queued"
  ],
  [
    "正在检查",
    "Checking"
  ],
  [
    "已完成",
    "Complete"
  ],
  [
    "失败",
    "Failed"
  ],
  [
    "已停止",
    "Stopped"
  ],
  [
    "{1} 项 · 低置信度 {2} 项",
    "Issues: {1} · Low confidence: {2}"
  ],
  [
    "已保存",
    "Saved"
  ],
  [
    "保存失败：{1}",
    "Save failed: {1}"
  ],
  [
    "未保存",
    "Unsaved"
  ],
  [
    "保存结果",
    "Save Results"
  ],
  [
    "继续审查",
    "Review Results"
  ],
  [
    "批量检查已停止",
    "Batch check stopped"
  ],
  [
    "桌面功能连接超时。",
    "Desktop connection timed out."
  ],
  [
    "引用审查桌面版首页",
    "CiteRev Desktop home"
  ],
  [
    "桌面版",
    "Desktop"
  ],
  [
    "保存审查进度",
    "Save Review Progress"
  ],
  [
    "正在保存…",
    "Saving…"
  ],
  [
    "正在导入论文…",
    "Importing paper…"
  ],
  [
    "导入论文后可保存",
    "Import a paper before saving review progress"
  ],
  [
    "有未保存的审查修改",
    "Unsaved review changes"
  ],
  [
    "已保存到本机",
    "Saved to this device"
  ],
  [
    "审查进度尚未保存",
    "Review Progress Not Saved"
  ],
  [
    "当前审查修改尚未保存。是否不保存并继续导入？",
    "You have unsaved review changes. Import without saving?"
  ],
  [
    "已保留当前审查，请先点击「保存审查进度」。",
    "Import canceled. Save your review progress first."
  ],
  [
    "导入已被新的操作替换。",
    "Another action canceled this import."
  ],
  [
    "已保存的记录无法读取；原记录保留，点击保存时会备份后替换。",
    "Could not read the saved review. It will be kept and backed up before replacement."
  ],
  [
    "已恢复上次手动保存的审查记录。",
    "Last saved review restored."
  ],
  [
    "正在导入论文，请完成检查后再保存。",
    "Import in progress. Wait for the check to finish before saving."
  ],
  [
    "请先导入 Word 或 PDF 论文并完成检查。",
    "Import a Word or PDF paper and run a check first."
  ],
  [
    "当前内容已改变，请重新导入论文后保存，避免覆盖其他文件的记录。",
    "Document changed. Import it again before saving to avoid overwriting a different file’s review."
  ],
  [
    "请先完成一次检查，再保存审查进度。",
    "Run a check before saving review progress."
  ],
  [
    "审查进度已保存到本机。下次导入同一份论文可继续审查。",
    "Review saved on this device. Import the same paper to continue later."
  ],
  [
    "重新导入",
    "Import Again"
  ],
  [
    "原文件已移动或删除，当前审查结果仍保留在本次窗口中。",
    "Source file moved or deleted. Current results remain available in this window."
  ],
  [
    "原文件暂时无法读取，请稍后重新导入。",
    "Source file unavailable. Try importing it again later."
  ],
  [
    "原文件内容已更新，请重新导入并检查。新内容会使用独立的保存记录。",
    "Source file changed. Import and check it again to create a separate review."
  ],
  [
    "没有可用数据。",
    "No data available."
  ],
  [
    "{1} 年：{2} 条",
    "{1}: {2} references"
  ],
  [
    "未解析到有效年份。",
    "No valid publication years found."
  ],
  [
    "分布饼状图",
    "Reference Distribution"
  ],
  [
    "当前未适配该引文风格，无法检测期刊",
    "Journal detection is unavailable for this style"
  ],
  [
    "展开全部（共 {1} 项）",
    "Show All ({1} items)"
  ],
  [
    "收起至 TOP 10",
    "Show Top 10"
  ],
  [
    "会议论文",
    "Conference Paper"
  ],
  [
    "网页/在线资料",
    "Webpage / Online Material"
  ],
  [
    "图书/章节",
    "Book / Chapter"
  ],
  [
    "期刊论文",
    "Journal Article"
  ],
  [
    "其他/待识别",
    "Other / Unknown"
  ],
  [
    "暂无可解析的参考文献年份。",
    "No publication years found in the references."
  ],
  [
    "近 5 年",
    "Last 5 Years"
  ],
  [
    "{1} 条",
    "{1} references"
  ],
  [
    "近 10 年",
    "Last 10 Years"
  ],
  [
    "最早年份",
    "Earliest Year"
  ],
  [
    "最新年份",
    "Latest Year"
  ],
  [
    "最多年份",
    "Most Common Year"
  ],
  [
    "{1}{2} 条",
    "{1}{2} references",
    [
      1
    ]
  ],
  [
    "并列最多，各",
    "Tied at "
  ],
  [
    "SCI/SSCI 文献 {1} 条 / 已识别期刊文献 {2} 条；双收录只计一次。",
    "SCI/SSCI references: {1} of {2} journal references. Journals in both indexes are counted once."
  ],
  [
    "未识别到期刊文献，暂无法计算比例。",
    "No journal references detected; share cannot be calculated."
  ],
  [
    "核心期刊比例（含SCI/SSCI）",
    "Core Journal Share (including SCI/SSCI)"
  ],
  [
    "条",
    "references"
  ],
  [
    "正文引用",
    "In-Text Citations"
  ],
  [
    "处",
    "occurrences"
  ],
  [
    "引用最多",
    "Most Cited"
  ],
  [
    "{1} 次",
    "{1} times"
  ],
  [
    "暂无",
    "None"
  ],
  [
    "引用期刊第一",
    "Top Journal"
  ],
  [
    "关键词第一",
    "Top Keyword"
  ],
  [
    "来源期刊",
    "Source Journals"
  ],
  [
    "种",
    "journals"
  ],
  [
    "请先粘贴内容或导入 Word / PDF 文档。",
    "Paste text or import a Word / PDF file first."
  ],
  [
    "分析模块未加载，请刷新页面后重试。",
    "Analysis module unavailable. Refresh and try again."
  ],
  [
    "正在分析分布……",
    "Analyzing citation patterns…"
  ],
  [
    "确定已引用",
    "Citation Confirmed"
  ],
  [
    "可能对应 · 待核对",
    "Possible Match · Needs Review"
  ],
  [
    "未发现引用",
    "No Citation Found"
  ],
  [
    "分析完成：共 {1} 条参考文献，正文引用 {2} 处。",
    "Analysis complete · {1} references · {2} in-text citations."
  ],
  [
    "分析出错：{1}",
    "Analysis failed: {1}"
  ],
  [
    "已载入样例，点击「分析分布」。",
    "Sample loaded. Click “Citation Analytics” to continue."
  ],
  [
    "正在读取 {1} …",
    "Reading {1}…"
  ],
  [
    "正在本地解析 PDF：{1} / {2} 页…",
    "Reading PDF on your device: page {1} of {2}…"
  ],
  [
    "已导入 {1}，点击「分析分布」。",
    "Imported {1}. Click “Citation Analytics” to continue."
  ],
  [
    "导入失败：{1}",
    "Import failed: {1}"
  ],
  [
    "{1}图表类型",
    "Chart type: {1}"
  ],
  [
    "柱状图",
    "Bar Chart"
  ],
  [
    "饼状图",
    "Pie Chart"
  ],
  [
    "未在 Word 文件中找到正文。",
    "No body text was found in the Word file."
  ],
  [
    "尾注",
    "Endnotes"
  ],
  [
    "脚注",
    "Footnotes"
  ],
  [
    "参考文献拆分模块未加载。",
    "The reference splitting module did not load."
  ],
  [
    "目前仅支持 .docx；请先把旧版 .doc 转换为 .docx。",
    "Only .docx is supported. Convert older .doc files to .docx first."
  ],
  [
    "Word 解析模块未加载。",
    "The Word parser did not load."
  ],
  [
    "未在 Word 文件中找到正文",
    "No body text was found in the Word file"
  ],
  [
    "无法解析 DOCX 文件：{1}",
    "Could not parse the DOCX file: {1}"
  ],
  [
    "Word 文件数据类型不受支持，请重新导入 .docx 文件。",
    "Unsupported Word file data. Import the .docx file again."
  ],
  [
    "目录",
    "Outline"
  ],
  [
    "打开 Word 大纲",
    "Open Word outline"
  ],
  [
    "Word 原生大纲",
    "Word document outline"
  ],
  [
    "正在渲染 Word 原文档…",
    "Loading Word pages…"
  ],
  [
    "Word 渲染模块未加载。",
    "The Word renderer did not load."
  ],
  [
    "正在导入文件，请等待完成后再拖入。",
    "Import in progress. Wait before dropping another file."
  ],
  [
    "请一次拖入一个 Word（.docx）或 PDF 文件。",
    "Drop one Word (.docx) or PDF file at a time."
  ],
  [
    "支持导入 Word（.docx）和 PDF 文件，请检查文件格式。",
    "Word (.docx) and PDF files are supported. Check the file format."
  ],
  [
    "导入功能尚未准备好，请稍后重试",
    "Import is not ready. Try again shortly."
  ],
  [
    "拖入的文件未能恢复，请重新拖入。",
    "Could not restore the dropped file. Drop it again."
  ],
  [
    "松开即可导入文件",
    "Drop to Import"
  ],
  [
    "支持 Word（.docx）和 PDF · 一次一个文件",
    "Word (.docx) and PDF · One file at a time"
  ],
  [
    "文件将在本地读取",
    "Read on your device"
  ],
  [
    "支持 Word（.docx）和 PDF · 可一次拖入多个文件",
    "Word (.docx) and PDF · Multiple files supported"
  ],
  [
    "文件仅在本地处理，不会保存至服务器。",
    "Files are processed locally and are not stored on a server."
  ],
  [
    "点击开始会向第三方服务器发送参考文献列表信息，以检验真伪。",
    "Starting verification shares reference details with Crossref and OpenAlex."
  ],
  [
    "文件安全",
    "File privacy"
  ],
  [
    "风险提醒",
    "Online verification"
  ],
  [
    "2025 SCI/SSCI 期刊数据未加载",
    "2025 SCI/SSCI journal data did not load"
  ],
  [
    "桌面端",
    "Desktop"
  ],
  [
    "离线分析更放心",
    "Review offline"
  ],
  [
    "当前浏览器不支持 PDF 文本流读取",
    "This browser does not support PDF text streaming"
  ],
  [
    "没有选择 PDF 文件",
    "No PDF file selected"
  ],
  [
    "请选择 .pdf 文件",
    "Choose a .pdf file"
  ],
  [
    "导入已取消。",
    "Import canceled."
  ],
  [
    "文档内部链接",
    "Internal document link"
  ],
  [
    "未读取到可用文字。请确认 PDF 是由 Word 导出且未设置禁止读取或加密限制。",
    "No text extracted. Check that the PDF has a text layer and allows text extraction."
  ],
  [
    "打开章节目录",
    "Open document outline"
  ],
  [
    "识别的 PDF 章节",
    "Detected PDF sections"
  ],
  [
    "上一页",
    "Previous page"
  ],
  [
    "第",
    "Page"
  ],
  [
    "跳转到 PDF 页码",
    "Go to PDF page"
  ],
  [
    "跳转到页码",
    "Go to page"
  ],
  [
    "跳转",
    "Go"
  ],
  [
    "下一页",
    "Next page"
  ],
  [
    "缩小",
    "Zoom out"
  ],
  [
    "放大",
    "Zoom in"
  ],
  [
    "{1} · 第 {2} 页",
    "{1} · Page {2}"
  ],
  [
    "查看引用：{1}",
    "View citation: {1}"
  ],
  [
    "转至：{1}",
    "Go to: {1}"
  ],
  [
    "文档内部位置",
    "Document position"
  ],
  [
    "转至文档内部位置",
    "Go to document position"
  ],
  [
    "文档页码：{1}",
    "Document page: {1}"
  ],
  [
    "找不到页码“{1}”",
    "Page “{1}” not found"
  ],
  [
    "检查规则已改变，请重新分析。",
    "Rules changed. Analyze again."
  ],
  [
    "人工复核记录已变化，请重新分析。",
    "Review decisions changed. Analyze again."
  ],
  [
    "该条目按当前规则应排在上一条之前。",
    "This reference should come before the previous entry under the selected rules."
  ],
  [
    "待核对：{1}",
    "Needs Review: {1}"
  ],
  [
    "正文已引用",
    "Cited"
  ],
  [
    "正文未识别引用",
    "No Citation Detected"
  ],
  [
    "文中引用按出现次数排序",
    "Citation Frequency"
  ],
  [
    "共识别 {1} 个不同引用，总出现 {2} 次（同一对应文献合并计数）。",
    "Works cited: {1} · Citations: {2} (grouped by reference)."
  ],
  [
    "共 {1} 条参考文献含有效年份，年份跨度为 {2}–{3}。",
    "{1} references · Publication years: {2}–{3}."
  ],
  [
    "未识别到有效年份。",
    "No valid publication years found."
  ],
  [
    "参考文献中期刊名字出现次数排序",
    "Journals"
  ],
  [
    "根据 DOI、卷期页码、出版社与网址等线索推断文献类型。",
    "Estimates reference types from DOIs and publication details."
  ],
  [
    "统计参考文献是否在正文中被识别引用。",
    "Shows which references have a detected citation."
  ],
  [
    "从参考文献标题与条目文本提取高频关键词，不等同于主题分类。",
    "Frequent words from reference titles and text; these are not subject categories."
  ],
  [
    "{1}请打开出版原文核验出版年份；网络首发年份与卷期出版年份可能不同。",
    "{1} Check the publication year; online-first and issue dates may differ.",
    [
      1
    ]
  ],
  [
    "参考文献标注 {1}，索引记录为 {2}。",
    "Year: reference {1}; source record {2}."
  ],
  [
    "未能确认参考文献中的出版年份。",
    "Could not confirm the publication year."
  ],
  [
    "期刊或出版者",
    "Journal or Publisher"
  ],
  [
    "参考文献可能使用了期刊名称缩写，索引记录使用全称。此差异不一定表示期刊不一致，请对照出版原文核对。",
    "The reference may use an abbreviated journal name. Check the publication before treating it as a mismatch."
  ],
  [
    "未识别到 DOI，本次按文献标题检索，匹配结果可能有误。可使用“网络搜索”或“学术搜索”进一步核对。",
    "No DOI found; searched by title. Check the match with Web Search or Google Scholar."
  ],
  [
    "未识别到 DOI，且未能可靠提取标题，本次按条目文本检索，匹配结果可能有误。可使用“网络搜索”或“学术搜索”进一步核对。",
    "No DOI or reliable title found; searched by reference text. Check the match with Web Search or Google Scholar."
  ],
  [
    "参考文献未提供 DOI；此 DOI 为检索发现的补充信息，尚未与原文核验。",
    "This DOI was found through search, not provided in the reference. Check it against the publication."
  ],
  [
    "参考文献未提供或当前格式无法可靠解析此字段，无法核验。",
    "Missing or unclear in the reference; could not verify."
  ],
  [
    "索引记录未提供此字段，无法核验。",
    "Missing from the source record; could not verify."
  ],
  [
    "题名",
    "Title"
  ],
  [
    "索引记录未提供题名，无法核验。",
    "No title in the source record; could not verify."
  ],
  [
    "来源题名与参考文献题名存在差异，请对照出版原文核对。",
    "Titles differ. Check the publication."
  ],
  [
    "作者名单、顺序或首字母存在差异，请对照出版原文核对。",
    "Author names, order, or initials differ. Check the publication."
  ],
  [
    "索引作者信息缺少名字或首字母，尚无法核验完整姓名，请对照出版原文核对。",
    "Given names or initials are missing from the source record. Check the publication to confirm the full names."
  ],
  [
    "卷",
    "Volume"
  ],
  [
    "期",
    "Issue"
  ],
  [
    "页码或文章号",
    "Pages or Article Number"
  ],
  [
    "当前为中等敏感度，此字段未核验。",
    "Not checked at Medium sensitivity."
  ],
  [
    "当前为",
    "Current:"
  ],
  [
    "未核验",
    "Not Verified"
  ],
  [
    "检索发现／未核验",
    "Found by Search / Unverified"
  ],
  [
    "{1}与来源记录存在差异，请核对。",
    "{1} differs from the source record. Check the publication.",
    [
      1
    ]
  ],
  [
    "核验已取消。",
    "Verification canceled."
  ],
  [
    "尚未确定对应文献。{1}",
    "The reference match is unconfirmed. {1}",
    [
      1
    ]
  ],
  [
    "存在多个相近候选，请结合作者、年份和出版原文核对。",
    "Several possible matches. Check the authors, year, and publication."
  ],
  [
    "当前候选不足以确认文献身份，请补充作者、年份或 DOI，或打开来源记录核对。",
    "No match confirmed. Add author, year, or DOI details, or check a source record."
  ],
  [
    "核验请求失败：{1}",
    "Verification request failed: {1}"
  ],
  [
    "当前处于离线状态",
    "You are offline"
  ],
  [
    "公开索引请求超时",
    "Source lookup timed out"
  ],
  [
    "无法连接公开索引，请稍后重试",
    "Could not connect to source databases. Try again later"
  ],
  [
    "未在当前公开索引中找到可信记录；这不等于文献不存在",
    "No reliable record found in these databases. The source may still exist"
  ],
  [
    "报告已取消。",
    "Report canceled."
  ],
  [
    "本次未执行格式检查。",
    "Format checks were not run."
  ],
  [
    "本地分析已完成 · 联网核验进行中，结果尚未完成。",
    "Local checks complete · Online verification still running"
  ],
  [
    "本次未执行联网核验。",
    "Online verification was not run."
  ],
  [
    "检查规则：{1}{2} · {3} · {4}",
    "Rules: {1}{2} · {3} · {4}",
    [
      1,
      2
    ]
  ],
  [
    "粘贴文档",
    "Pasted Document"
  ],
  [
    "· 人工标记已解决 {1} 项／已忽略 {2} 项 · 人工纠正 {3} 次",
    "· Resolved: {1} / ignored: {2} · Manual corrections: {3}"
  ],
  [
    "本次引用一致性检查未执行格式检查。",
    "Citation Consistency Check excludes format checks."
  ],
  [
    "按照 {1} 中启用的格式项检查",
    "Enabled format checks from {1}",
    [
      1
    ]
  ],
  [
    "{1} · {2} 条",
    "{1} · {2} references",
    [
      1
    ]
  ],
  [
    "已定位参考文献区",
    "Reference section found"
  ],
  [
    "按参考文献列表处理",
    "Treated as a reference list"
  ],
  [
    "已解决（人工标记）",
    "Resolved Manually"
  ],
  [
    "已忽略",
    "Ignored"
  ],
  [
    "原文第 {1} 页",
    "Page {1}"
  ],
  [
    "备注：{1}",
    "Note: {1}"
  ],
  [
    "定位原文",
    "Find in Document"
  ],
  [
    "低置信度 · {1} 项待人工核对",
    "Low confidence · {1} items to review"
  ],
  [
    "{3} 项",
    "{3} items"
  ],
  [
    "人工调整",
    "Manual Edit"
  ],
  [
    "引用对应关系调整",
    "Correct Citation Match"
  ],
  [
    "拆分参考文献",
    "Split Reference"
  ],
  [
    "合并相邻参考文献",
    "Merge Adjacent References"
  ],
  [
    "确认条目边界",
    "Confirm Entry Boundary"
  ],
  [
    "暂无处理记录。",
    "No review history yet."
  ],
  [
    "未能在当前输入中定位该原文，内容可能已被修改。",
    "Text not found in the current input. It may have changed."
  ],
  [
    "已在输入框中选中对应原文。",
    "Selected the matching text in the input."
  ],
  [
    "已跳转到参考文献列表相近位置。",
    "Moved to nearby references."
  ],
  [
    "暂无统计数据",
    "No statistics available"
  ],
  [
    "候选来源：{3}",
    "Found in: {3}"
  ],
  [
    "查看候选来源 ↗",
    "View Source ↗"
  ],
  [
    "请求失败",
    "Request Failed"
  ],
  [
    "尚未确定对应文献",
    "No Match Confirmed"
  ],
  [
    "✓ 已匹配",
    "✓ Matched"
  ],
  [
    "需复核",
    "Needs Review"
  ],
  [
    "字段",
    "Field"
  ],
  [
    "来源原信息",
    "Source Record"
  ],
  [
    "核验结论",
    "Verification Result"
  ],
  [
    "证据来源",
    "Sources"
  ],
  [
    "查看来源记录 ↗",
    "View Source Record ↗"
  ],
  [
    "原文引用",
    "Your Reference"
  ],
  [
    "统一切分后的条目",
    "References Found"
  ],
  [
    "待处理全文与格式问题",
    "Open Issues"
  ],
  [
    "建议逐项复核{3}",
    "Review issues{3}",
    [
      3
    ]
  ],
  [
    "来源需复核",
    "Sources to Review"
  ],
  [
    "不同文中引用",
    "Works Cited"
  ],
  [
    "按对应文献合并",
    "Grouped by matching reference"
  ],
  [
    "· 另有 {1} 项低置信度提示",
    "· {1} low-confidence items"
  ],
  [
    "核验中",
    "Verifying"
  ],
  [
    "未执行",
    "Not Run"
  ],
  [
    "本地分析已完成",
    "Local checks complete"
  ],
  [
    "{1} 条已匹配{2}",
    "{1} matched{2}",
    [
      2
    ]
  ],
  [
    "· {1} 条请求失败",
    "· {1} failed requests"
  ],
  [
    "本次仅生成本地分析",
    "Local checks only"
  ],
  [
    "请先输入含参考文献的内容。",
    "Enter text with references first."
  ],
  [
    "正在生成综合报告…",
    "Generating the report…"
  ],
  [
    "完成 · {1} 项",
    "Complete · {1} items"
  ],
  [
    "完成 · {1} 项{2}",
    "Complete · {1} items{2}",
    [
      2
    ]
  ],
  [
    "· {1} 项低置信度",
    "· {1} low-confidence items"
  ],
  [
    "正在连接公开索引",
    "Connecting to source databases"
  ],
  [
    "本次跳过",
    "Skipped"
  ],
  [
    "正在核验 {1} / {2}",
    "Verifying {1} / {2}"
  ],
  [
    "整理结果",
    "Preparing results"
  ],
  [
    "完成 · {1} 条需复核",
    "Complete · {1} references to review"
  ],
  [
    "未执行联网核验",
    "Online verification not run"
  ],
  [
    "完成",
    "Complete"
  ],
  [
    "报告已生成：{1} 条参考文献，{2} 项待处理本地问题。",
    "Report ready · {1} references · {2} open issues."
  ],
  [
    "生成报告失败：{1}",
    "Could not generate the report: {1}"
  ],
  [
    "正在本地读取 {1} …",
    "Reading {1} on your device…"
  ],
  [
    "PDF 已在本地解析完成，共 {1} 页。",
    "PDF read on your device: {1} pages."
  ],
  [
    "Word 文档已在本地解析完成。",
    "Word document read on your device."
  ],
  [
    "PDF 已保存：{1}",
    "PDF saved: {1}"
  ],
  [
    "导出 PDF",
    "Export PDF"
  ],
  [
    "检查模式或检查项已切换，请重新生成报告。",
    "Check mode or scope changed. Generate a new report."
  ],
  [
    "检查规则已切换，请重新生成报告。",
    "Rules changed. Generate a new report."
  ],
  [
    "人工复核记录已更新，请重新生成报告。",
    "Review decisions changed. Generate a new report."
  ],
  [
    "未处理",
    "Open"
  ],
  [
    "调整参考文献",
    "Adjust References"
  ],
  [
    "调整参考文献区域",
    "Adjust Reference Section"
  ],
  [
    "自动识别",
    "Detected Automatically"
  ],
  [
    "待确认",
    "Unconfirmed"
  ],
  [
    "选择首条参考文献的起点和末条终点，范围前后的原文仍会保留。",
    "Select the first and last lines of the reference section. Text outside this range is kept."
  ],
  [
    "选择需要调整的参考文献区域",
    "Choose a reference section to adjust"
  ],
  [
    "参考文献区域 {1}（原文行 {2}–{3}）",
    "Reference section {1} (document lines {2}–{3})"
  ],
  [
    "起始行",
    "Start Line"
  ],
  [
    "末行",
    "End Line"
  ],
  [
    "全文 {1} 行",
    "{1} lines in the document"
  ],
  [
    "原文行 {1}–{2}",
    "Document lines {1}–{2}"
  ],
  [
    "手动指定范围",
    "Set Range Manually"
  ],
  [
    "搜索作者、标题或原文关键词",
    "Search authors, titles, or source text"
  ],
  [
    "搜索参考文献区域原文",
    "Search the original reference section"
  ],
  [
    "查找原文行",
    "Find lines in the document"
  ],
  [
    "选择原文行作为区域边界",
    "Choose a line to mark the section boundary"
  ],
  [
    "设为起点",
    "Set Start"
  ],
  [
    "设为终点",
    "Set End"
  ],
  [
    "使用指定区域",
    "Apply Range"
  ],
  [
    "撤销区域调整",
    "Undo Section Change"
  ],
  [
    "区域调整记录（{1}）",
    "Section History ({1})"
  ],
  [
    "请输入 1–{1} 的整数行号，起始行须早于或等于末行。",
    "Enter line numbers from 1 to {1}. The start must come before or equal the end."
  ],
  [
    "所选范围与其他参考文献区域重叠，请分别调整。",
    "This range overlaps another reference section. Adjust each section separately."
  ],
  [
    "起点 · 终点",
    "Start · End"
  ],
  [
    "起点",
    "Start"
  ],
  [
    "终点",
    "End"
  ],
  [
    "已选原文行 {1}",
    "Selected document line {1}"
  ],
  [
    "没有可选原文行",
    "No document lines available"
  ],
  [
    "{1}原文行 {2}",
    "{1}Document line {2}",
    [
      1
    ]
  ],
  [
    "第 {1} 页 ·",
    "Page {1} ·"
  ],
  [
    "（空行）",
    "(Blank line)"
  ],
  [
    "未找到匹配原文，请更换关键词。",
    "No matching text found. Try another search term."
  ],
  [
    "{1} 行匹配{2}",
    "{1} matching lines{2}",
    [
      2
    ]
  ],
  [
    "· 显示前 200 行，请缩小搜索范围",
    "· Showing the first 200 lines; narrow your search"
  ],
  [
    "起点附近的原文 · 显示 {1} 行{2}",
    "Near the section start · {1} lines shown{2}",
    [
      2
    ]
  ],
  [
    "，可搜索其他位置",
    "; search for other positions"
  ],
  [
    "起点{1} · 原文行 {2}",
    "Start{1} · Document line {2}",
    [
      1
    ]
  ],
  [
    "· 第 {1} 页",
    "· Page {1}"
  ],
  [
    "终点{1} · 原文行 {2}",
    "End{1} · Document line {2}",
    [
      1
    ]
  ],
  [
    "请输入有效行号",
    "Enter a valid line number"
  ],
  [
    "待应用范围：{1} 行",
    "Range to apply: {1} lines"
  ],
  [
    "正在撤销…",
    "Undoing…"
  ],
  [
    "正在应用并重新分析…",
    "Applying changes and checking again…"
  ],
  [
    "已撤销区域调整",
    "Section adjustment undone"
  ],
  [
    "已应用指定区域",
    "Selected range applied"
  ],
  [
    "浏览器暂存失败：关闭页面后可能丢失本次判断。",
    "Could not save this decision. It may be lost when you close the page."
  ],
  [
    "已保存 {1} 次引用判断",
    "{1} citation decisions saved"
  ],
  [
    "撤销上一次引用判断",
    "Undo Last Citation Decision"
  ],
  [
    "已确认的引用判断（{1}）",
    "Confirmed Matches ({1})"
  ],
  [
    "此处不是引用",
    "Not a Citation"
  ],
  [
    "对应参考文献 {1}{2}",
    "Matches reference {1}{2}"
  ],
  [
    "恢复引用识别",
    "Restore as Citation"
  ],
  [
    "撤销此对应确认",
    "Undo Match"
  ],
  [
    "拆分／合并参考文献",
    "Split / Merge References"
  ],
  [
    "选择需要纠正的参考文献",
    "Choose a reference to edit"
  ],
  [
    "浏览器暂存失败：关闭页面后可能丢失本次调整。",
    "Could not save this edit. It may be lost when you close the page."
  ],
  [
    "在原文的两个条目之间放置光标，即可预览拆分位置。",
    "Place the cursor between two entries to preview the split."
  ],
  [
    "参考文献原文，在拆分位置放置光标",
    "Reference text; place the cursor at the split point"
  ],
  [
    "在光标处拆分",
    "Split at Cursor"
  ],
  [
    "与下一条合并",
    "Merge with Next"
  ],
  [
    "确认当前条目边界",
    "Confirm Boundary"
  ],
  [
    "拆分预览",
    "Split Preview"
  ],
  [
    "将拆分为以上两条参考文献。",
    "This reference will become the two entries shown above."
  ],
  [
    "请将光标放在两个非空条目之间。",
    "Place the cursor between two nonempty entries."
  ],
  [
    "当前没有可纠正的参考文献。",
    "No references to edit."
  ],
  [
    "将与下一条合并：{1}",
    "This entry will be merged with the next: {1}"
  ],
  [
    "已是最后一条参考文献",
    "This is the last reference"
  ],
  [
    "查看下一条（合并预览）",
    "Preview Next Entry"
  ],
  [
    "已是最后一条，没有下一条可合并。",
    "No next entry to merge."
  ],
  [
    "条目调整记录（{1}）",
    "Reference Edit History ({1})"
  ],
  [
    "尚无条目调整记录。",
    "No entry adjustments yet."
  ],
  [
    "撤销上一次条目调整",
    "Undo Reference Edit"
  ],
  [
    "问题处理（{1}）",
    "Issue History ({1})"
  ],
  [
    "尚无处理记录。",
    "No review history yet."
  ],
  [
    "恢复为未处理",
    "Reopen Issue"
  ],
  [
    "备注{1}",
    "Notes{1}",
    [
      1
    ]
  ],
  [
    "· 已记录",
    "· Recorded"
  ],
  [
    "· 已保存",
    "· Saved"
  ],
  [
    "记录核对依据或处理说明…",
    "Add evidence or explain your decision…"
  ],
  [
    "备注",
    "Notes"
  ],
  [
    "纠正对应关系",
    "Correct Match"
  ],
  [
    "Word 导出模块未加载，请重新打开页面。",
    "The Word export module did not load. Reopen the page."
  ],
  [
    "无法加载导出页眉的 logo。",
    "Could not load the export header logo."
  ],
  [
    "CiteRev · 引用审查App",
    "CiteRev"
  ],
  [
    "待处理 {1} 项 · 低置信度待核对 {2} 项 · 处理记录 {3} 项",
    "Open: {1} · Low confidence: {2} · Review history: {3}"
  ],
  [
    "当前页面没有待处理的高频问题，仍需人工核对。",
    "No common issues remain open. Review the document for anything missed."
  ],
  [
    "低置信度 待人工核对",
    "Low Confidence · Needs Review"
  ],
  [
    "{1} {2} 项",
    "{1} · {2} items",
    [
      1
    ]
  ],
  [
    "原文页码 {1}（按导入记录）",
    "Page {1} (recorded at import)"
  ],
  [
    "原文",
    "Document Text"
  ],
  [
    "问题说明",
    "Issue Details"
  ],
  [
    "人工备注",
    "Review Notes"
  ],
  [
    "本清单仅包含当前页面已完成检查的问题与人工备注。请结合原文核对。",
    "Issues and notes from this check only. Review them alongside your document."
  ],
  [
    "{1}问题清单",
    "{1} Issue List",
    [
      1
    ]
  ],
  [
    "包含当前检查的全部批注、人工备注和处理记录。请选择文件格式。",
    "Export all comments, notes, and review history from this check."
  ],
  [
    "{2} 项",
    "{2} items"
  ],
  [
    "CiteRev · 引用审查App{1}",
    "CiteRev{1}"
  ],
  [
    "待处理 {6} 项 · 低置信度待核对 {7} 项 · 处理记录 {8} 项",
    "Open: {6} · Low confidence: {7} · Review history: {8}"
  ],
  [
    "低置信度 · 待人工核对",
    "Low Confidence · Needs Review"
  ],
  [
    "APA 7th（内置）",
    "APA 7th Edition (Built-in)"
  ],
  [
    "自定义检查",
    "Custom Check"
  ],
  [
    "引用一致性检查",
    "Citation Consistency Check"
  ],
  [
    "基础+APA7检查",
    "Citation Consistency + APA 7"
  ],
  [
    "一致性检查",
    "Consistency Checks"
  ],
  [
    "文内引用格式（et al.、连接符、页码等）",
    "In-text citation formatting (et al., conjunctions, pages, etc.)"
  ],
  [
    "APA 格式检查",
    "APA Format Checks"
  ],
  [
    "参考文献作者写法",
    "Reference author names"
  ],
  [
    "参考文献年份写法",
    "Reference dates"
  ],
  [
    "题名大小写",
    "Title capitalization"
  ],
  [
    "卷期与页码",
    "Volume, issue, and pages"
  ],
  [
    "DOI / URL 写法",
    "DOI / URL formatting"
  ],
  [
    "标点与其他格式",
    "Punctuation and other formatting"
  ],
  [
    "参考文献排序",
    "Reference order"
  ],
  [
    "基础+{1}检查",
    "Citation Consistency + {1}",
    [
      1
    ]
  ],
  [
    "按“{1}”检查参考文献格式。",
    "Check reference formatting with “{1}.”",
    [
      1
    ]
  ],
  [
    "按所选开关检查参考文献格式；格式项按“{1}”判断。",
    "Run the selected format checks with “{1}.”",
    [
      1
    ]
  ],
  [
    "自动识别全文主要引用体系，检查引用与参考文献对应关系。",
    "Detect the citation system and match citations to references."
  ],
  [
    "检查引用对应关系，并按“{1}”核对格式。",
    "Match citations to references and check formatting with “{1}.”",
    [
      1
    ]
  ],
  [
    "按所选开关检查；格式项按“{1}”判断。",
    "Run your selected checks with “{1}” for formatting.",
    [
      1
    ]
  ],
  [
    "{1} · 格式检查",
    "{1} · Format Checks",
    [
      1
    ]
  ],
  [
    "检查模式",
    "Check mode"
  ],
  [
    "当前规则：",
    "Current rules:"
  ],
  [
    "前往设置",
    "Open Settings"
  ],
  [
    "识别的主要引用体系：{1}",
    "Main citation system: {1}",
    [
      1
    ]
  ],
  [
    "请在两个非空条目之间放置光标。",
    "Place the cursor between two nonempty entries."
  ],
  [
    "没有下一条可合并的文献。",
    "There is no next reference to merge."
  ],
  [
    "请选择有效的参考文献起点和终点。",
    "Choose a valid reference start and end."
  ],
  [
    "请选择现有参考文献区域。",
    "Choose an existing reference section."
  ],
  [
    "人工复核记录无效。",
    "Invalid review record."
  ],
  [
    "{1} 包含不支持的字段：{2}",
    "{1} contains unsupported fields: {2}",
    [
      1
    ]
  ],
  [
    "规则必须是 JSON 对象。",
    "The rule set must be a JSON object."
  ],
  [
    "规则包含禁止的属性。",
    "The rule set contains prohibited properties."
  ],
  [
    "规则大小不得超过 256 KB。",
    "Rule files must not exceed 256 KB."
  ],
  [
    "规则",
    "Rule Set"
  ],
  [
    "schemaVersion 必须为 1。",
    "schemaVersion must be 1."
  ],
  [
    "id 必须是 1–64 位字母、数字、点、下划线或连字符。",
    "id must contain 1–64 letters, numbers, periods, underscores, or hyphens."
  ],
  [
    "name 必须是 1–120 位名称。",
    "name must contain 1–120 characters."
  ],
  [
    "{1} 格式无效。",
    "Invalid {1} format.",
    [
      1
    ]
  ],
  [
    "apa7 是保留的内置 ID。",
    "apa7 is a reserved built-in ID."
  ],
  [
    "独立规则需要 config 和 rules，且不能设置 baseStyle。",
    "Standalone rule sets require config and rules, and must omit baseStyle."
  ],
  [
    "APA 参数规则须设置 baseStyle: \"apa7\"；独立规则须设置 ruleType: \"independent\"。",
    "APA-based rule sets must set baseStyle: \"apa7\". Standalone rule sets must set ruleType: \"independent\"."
  ],
  [
    "config 必须是对象。",
    "config must be an object."
  ],
  [
    "{1} 必须是最多 50 项的短字符串数组。",
    "{1} must be an array of up to 50 short strings."
  ],
  [
    "{1} 必须是布尔值。",
    "{1} must be a boolean."
  ],
  [
    "etAlThreshold 必须是 2–50 的整数。",
    "etAlThreshold must be an integer from 2 to 50."
  ],
  [
    "{1} 必须是短字符串。",
    "{1} must be a short string."
  ],
  [
    "referenceOrder 无效。",
    "Invalid referenceOrder."
  ],
  [
    "doiUrlPrefix 必须是 HTTPS 前缀。",
    "doiUrlPrefix must be an HTTPS prefix."
  ],
  [
    "rules.{1} 必须是数组。",
    "rules.{1} must be an array."
  ],
  [
    "检查项必须是对象。",
    "Each check must be an object."
  ],
  [
    "检查项",
    "Check"
  ],
  [
    "检查项 id 无效或重复。",
    "Invalid or duplicate check id."
  ],
  [
    "pattern 必须是 1–2000 位字符串。",
    "pattern must contain 1–2000 characters."
  ],
  [
    "flags 只支持不重复的 i、m、s、u。",
    "flags supports only i, m, s, u without duplicates."
  ],
  [
    "condition 必须是 mustMatch 或 mustNotMatch。",
    "condition must be mustMatch or mustNotMatch."
  ],
  [
    "severity 必须是 bad 或 warn。",
    "severity must be bad or warn."
  ],
  [
    "color 必须是 style 或 mismatch。",
    "color must be style or mismatch."
  ],
  [
    "检查项 {1} 的正则表达式无效。",
    "Invalid regular expression in check {1}.",
    [
      1
    ]
  ],
  [
    "检查项总数不得超过 120。",
    "A rule set can contain up to 120 checks."
  ],
  [
    "文档过大，请分段执行自定义规则检查。",
    "The document is too large. Run custom checks in smaller sections."
  ],
  [
    "规则分析已取消。",
    "Rule check canceled."
  ],
  [
    "自定义规则执行超时，请简化正则表达式后重试。",
    "Custom checks took too long. Simplify the regular expressions and try again."
  ],
  [
    "自定义规则 Worker 加载或执行失败。",
    "Could not start or run custom checks in the background."
  ],
  [
    "当前规则要求末两位作者之间使用 and。",
    "The current rules require “and” between the last two authors."
  ],
  [
    "当前规则要求 DOI 使用 {1} 前缀。",
    "The current rules require the DOI prefix {1}."
  ],
  [
    "当前规则要求章节页码使用 {1} 前缀。",
    "The current rules require the chapter page number prefix {1}."
  ],
  [
    "作者连接符",
    "Author Conjunction"
  ],
  [
    "当前规则要求叙事引用的末两位作者之间使用 &。",
    "The current rules require “&” between the last two authors in narrative citations."
  ],
  [
    "规则尚未准备完成。",
    "Checking rules are not ready yet."
  ],
  [
    "不符合当前引用样式。",
    "Does not follow the current citation style."
  ],
  [
    "引用排序",
    "Citation Order"
  ],
  [
    "同一括号内的引用应按英文在前、中文在后的顺序排列；英文按第一作者姓氏字母序，中文按第一作者姓名首字的拼音排序。请参阅具体的引文风格后核对。",
    "List English citations before Chinese citations within parentheses. Sort English works by first-author surname and Chinese works by the pinyin of the first character of the first author's name. Check the requirements of your style."
  ],
  [
    "同一括号内的多篇文献应按第一作者姓氏的字母顺序排列（APA 7，§8.12）。请调整引用顺序。",
    "Sort citations within parentheses alphabetically by first-author surname (APA 7, §8.12)."
  ],
  [
    "切换规则失败。",
    "Could not switch rule sets."
  ],
  [
    "规则不存在。",
    "The rule set could not be found."
  ],
  [
    "导入规则失败。",
    "Could not import the rule set."
  ],
  [
    "规则 ID 与已有规则仅大小写不同，请使用不同 ID。",
    "This rule set ID differs from an existing ID only in capitalization. Choose a different ID."
  ],
  [
    "内置 APA 7 不能删除。",
    "The built-in APA 7 rules cannot be deleted."
  ],
  [
    "删除规则失败。",
    "Could not delete the rule set."
  ],
  [
    "请选择自定义规则导出。",
    "Choose a custom rule set to export."
  ],
  [
    "当前使用",
    "Active"
  ],
  [
    "内置规则",
    "Built-in"
  ],
  [
    "{1} · 版本 {2}",
    "{1} · Version {2}"
  ],
  [
    "未标注",
    "Not specified"
  ],
  [
    "内置 APA 7 格式检查，不能覆盖或删除。",
    "Built-in APA 7 formatting rules. These cannot be overwritten or deleted."
  ],
  [
    "未提供说明。",
    "No description provided."
  ],
  [
    "启用",
    "Enable"
  ],
  [
    "已启用：{1}",
    "Enabled: {1}"
  ],
  [
    "导出",
    "Export"
  ],
  [
    "已开始下载：",
    "Download started:"
  ],
  [
    "已导出：",
    "Exported:"
  ],
  [
    "导出失败。",
    "Export failed."
  ],
  [
    "删除",
    "Delete"
  ],
  [
    "删除规则",
    "Delete Rule Set"
  ],
  [
    "删除“{1}”？如正在使用，将恢复内置 APA 7。",
    "Delete “{1}”? If it is active, CiteRev will switch back to the built-in APA 7 rules."
  ],
  [
    "已删除：{1}",
    "Deleted: {1}"
  ],
  [
    "已切换检查规则。",
    "Checking rules changed."
  ],
  [
    "更新已有规则",
    "Update Existing Rules"
  ],
  [
    "同 ID 的规则将被替换并启用，请确认已保留需要的旧规则。",
    "This will replace and enable the rule set with the same ID. Export the existing rules first to keep a copy."
  ],
  [
    "更新并启用",
    "Update and Enable"
  ],
  [
    "已导入并启用：{1}。检查范围由下方模式控制。",
    "Imported and enabled: {1}. Choose the checks to run below."
  ],
  [
    "APA 参数规则模板",
    "APA-based Rules Template"
  ],
  [
    "示例：调整已有 APA 参数，其他 APA 检查继续保留。",
    "Example: adjust existing APA parameters while retaining other APA checks."
  ],
  [
    "独立规则模板（部分检查）",
    "Standalone Rules Template (Partial Checks)"
  ],
  [
    "仅提示 doi: 前缀，不要求每条参考文献都有 DOI。",
    "Flags only the doi: prefix; does not require a DOI for every reference."
  ],
  [
    "请核对 doi: 前缀，按投稿要求改为 DOI 链接。",
    "Check the doi: prefix and use a DOI link if your submission style requires one."
  ],
  [
    "规则保存在本机，文档检查在本地完成。",
    "Rules are saved on this device. Documents are checked locally."
  ],
  [
    "规则加载失败：{1}",
    "Could not load checking rules: {1}"
  ],
  [
    "正文中引用但未在参考文献列表找到匹配条目",
    "An in-text citation has no matching reference entry"
  ],
  [
    "作者/年份不匹配",
    "Author / Year Mismatch"
  ],
  [
    "作者、年份与参考文献不一致或 et al. 使用问题",
    "Author or year differences, or incorrect use of et al."
  ],
  [
    "文内引用格式风格提示（如 &、斜体、ibid 等）",
    "In-text formatting (e.g., &, italics, ibid.)"
  ],
  [
    "参考文献列表中存在但正文未引用的条目",
    "A reference has no detected in-text citation"
  ],
  [
    "参考文献条目格式错误与警告",
    "Reference formatting errors and warnings"
  ],
  [
    "参考文献框为空，仍要打开核验页面吗？",
    "The reference editor is empty. Open Source Verification anyway?"
  ],
  [
    "正在准备原文和参考文献…",
    "Preparing document and references…"
  ],
  [
    "页面准备失败：{1}",
    "Could not prepare the page: {1}"
  ],
  [
    "正在打开已完成的审查结果…",
    "Opening saved results…"
  ],
  [
    "正在本地分析文档，页数较多时需要更长时间，请稍候…",
    "Analyzing on your device. Large documents may take longer…"
  ],
  [
    "浏览器不支持原文暂存",
    "This browser cannot keep a temporary copy of the document"
  ],
  [
    "原文暂存失败",
    "Could not keep a temporary copy of the document"
  ],
  [
    "正在{1}…",
    "Running {1}…",
    [
      1
    ]
  ],
  [
    "交稿前，先用",
    "Before you submit, use"
  ],
  [
    "引用审查",
    "CiteRev"
  ],
  [
    "查全文·查格式·查真伪·查分布，",
    "Check citations."
  ],
  [
    "一键出报告",
    "Get a report."
  ],
  [
    "Word 解析模块加载失败",
    "The Word parser could not load"
  ],
  [
    "原文预览 · 正在导入，分析结果尚未完成",
    "Document preview · Importing and analyzing…"
  ],
  [
    "正在准备{1}…",
    "Preparing {1}…",
    [
      1
    ]
  ],
  [
    "请先粘贴论文全文或参考文献，或导入 Word / PDF 文档。",
    "Paste your paper or references, or import a Word / PDF file."
  ],
  [
    "正在加载功能页面…",
    "Loading…"
  ],
  [
    "正在本地读取文档…",
    "Reading document on your device…"
  ],
  [
    "原文预览暂不可用，正在继续本地解析…",
    "Preview unavailable · Processing on your device…"
  ],
  [
    "PDF 解析模块未加载",
    "The PDF parser did not load"
  ],
  [
    "Word 解析模块未加载",
    "The Word parser did not load"
  ],
  [
    "；浏览器无法暂存原文，刷新后需重新导入",
    "; could not keep the source file; import it again after refreshing"
  ],
  [
    "原文预览 · 导入完成",
    "Document preview · Import complete"
  ],
  [
    "已导入，点击「开始」进入{1}。{2}",
    "Imported. Click “Start” to open {1}. {2}",
    [
      1,
      2
    ]
  ],
  [
    "{1} 导入失败：{2}",
    "{1} import failed: {2}"
  ],
  [
    "选择要使用的功能",
    "Choose a feature"
  ],
  [
    "核对正文引用与参考文献",
    "Match in-text citations to references"
  ],
  [
    "只检查参考文献格式",
    "Check reference formatting only"
  ],
  [
    "与公开来源逐字段核对",
    "Check details against public source records"
  ],
  [
    "图表查看引用、年份、作者与类型",
    "Explore citations, publication years, authors, and reference types"
  ],
  [
    "一次生成综合报告",
    "Create a citation report"
  ],
  [
    "已选择「{1}」，点击「开始」进入。",
    "“{1}” selected. Click “Start” to open it.",
    [
      1
    ]
  ],
  [
    "已清空当前文档。",
    "Current document cleared."
  ],
  [
    "功能页面加载失败，请重新点击开始。",
    "Could not open this feature. Click “Start” to retry."
  ],
  [
    "原文文件未能恢复，请重新导入 {1} 以查看原版式；提取文本仍已保留。",
    "Could not restore the file. Import {1} again to view its pages. Extracted text is retained."
  ],
  [
    "GB/T 7714（中文）",
    "GB/T 7714 (Chinese)"
  ],
  [
    "通用 / 未识别",
    "General / Unrecognized"
  ],
  [
    "正在查询来源记录…",
    "Looking up source records…"
  ],
  [
    "未找到可比对的来源记录",
    "No source record available for comparison"
  ],
  [
    "来源记录",
    "Source Record"
  ],
  [
    "正在核验",
    "Verifying"
  ],
  [
    "查询中",
    "Searching"
  ],
  [
    "已验证",
    "Verified"
  ],
  [
    "来源已找到",
    "Source Found"
  ],
  [
    "已找到来源",
    "Source Found"
  ],
  [
    "部分字段需复核",
    "Fields Need Review"
  ],
  [
    "暂不确定",
    "Uncertain"
  ],
  [
    "需要复核",
    "Needs Review"
  ],
  [
    "请检查网络",
    "Check your connection"
  ],
  [
    "未找到来源",
    "Source Not Found"
  ],
  [
    "需要进一步核验",
    "Needs Verification"
  ],
  [
    "需复核字段",
    "Fields to Review"
  ],
  [
    "{1}：来源原信息为 {2}{3}",
    "{1}: the source record lists {2}{3}",
    [
      1,
      3
    ]
  ],
  [
    "联网核验未完成",
    "Verification Incomplete"
  ],
  [
    "核验请求失败，请检查网络或稍后重试。",
    "Could not verify. Check your connection or try again later."
  ],
  [
    "在学术数据库中未找到匹配的来源记录。",
    "No matching record found in the source databases."
  ],
  [
    "正在检索并核对来源字段…",
    "Comparing source details…"
  ],
  [
    "高（全字段）",
    "High (all fields)"
  ],
  [
    "中（仅 DOI、标题、年份）",
    "Medium (DOI, title, year only)"
  ],
  [
    "01 / 核验报告",
    "01 / Verification Report"
  ],
  [
    "核验结果",
    "Verification Results"
  ],
  [
    "共处理 {1} 条，当前敏感度：",
    "{1} references processed. Sensitivity:"
  ],
  [
    "。来源核心信息存在于用户引用中则通过核验；未找到或存在缺项时请结合原文与图书馆目录复核。",
    ". A match means the core details agree with the source record. Check the publication or a library catalog for missing records or fields."
  ],
  [
    "引用审查工具基于规则辅助核验，需人工核对最终结果。",
    "Review the results against the publications."
  ],
  [
    "所有记录",
    "All Records"
  ],
  [
    "已从整篇论文中自动定位 References / Bibliography 小节，并提取 {1} 条参考文献进行核验。",
    "Reference section found · {1} references ready to verify."
  ],
  [
    "✓ 全部引用均包含所匹配来源的核心信息。",
    "✓ Core details match for all references."
  ],
  [
    "开始核验",
    "Start Verification"
  ],
  [
    "{1} 条待检",
    "{1} references queued"
  ],
  [
    "中等敏感度：仅检查来源记录中的 DOI 是否存在、题名与年份是否正确，适合快速排查明显错误。",
    "Medium sensitivity checks DOIs, titles, and years to catch obvious errors quickly."
  ],
  [
    "文件已读取，但未确认参考文献区域；请手动保留需要核验的条目。",
    "File read, but the reference section is uncertain. Keep only the references you want to verify."
  ],
  [
    "已导入 {1} 的参考文献列表（{2} 条）",
    "Imported references from {1} ({2} entries)"
  ],
  [
    "已暂停 · 第 {1} 条 — 点击「继续」恢复",
    "Paused at reference {1} · Click Resume to continue"
  ],
  [
    "未确认参考文献区域，请先保留需要核验的文献列表。",
    "Reference section unconfirmed. Keep only the references you want to verify before continuing."
  ],
  [
    "正在查找来源…",
    "Searching for sources…"
  ],
  [
    "正在准备核验…",
    "Preparing verification…"
  ],
  [
    "已暂停 · 第",
    "Paused · Reference"
  ],
  [
    "/ {2} 条 — 点击「继续」恢复",
    "/ {2} — Click Resume to continue"
  ],
  [
    "正在核验第",
    "Verifying reference"
  ],
  [
    "/ {2} 条…",
    "/ {2}…"
  ],
  [
    "核验请求失败，请检查网络或稍后重试",
    "Could not verify. Check your connection or try again later"
  ],
  [
    "/ {2} 条核验",
    "/ {2} verified"
  ],
  [
    "核验未能完成，请点击开始重试。",
    "Verification incomplete. Click Start to retry."
  ],
  [
    "核验未能完成：{1}",
    "Verification did not finish: {1}"
  ],
  [
    "桌面操作来源无效。",
    "Invalid source for this desktop operation."
  ],
  [
    "导入 JSON 引用检查规则",
    "Import JSON Citation Rules"
  ],
  [
    "不支持的导出格式。",
    "Unsupported export format."
  ],
  [
    "报告",
    "Report"
  ],
  [
    "导出{1} {2}",
    "Export {1} {2}"
  ],
  [
    "JSON 规则导入失败",
    "Could not import JSON rules"
  ],
  [
    "编辑",
    "Edit"
  ],
  [
    "视图",
    "View"
  ],
  [
    "帮助",
    "Help"
  ],
  [
    "关于 {1}",
    "About {1}"
  ],
  [
    "Desktop {1} (20261025) 共同功能源：citerev-web 全文、格式和分布分析在本地完成。 主动开始真伪检查或报告核验时会连接 Crossref / OpenAlex。",
    "Desktop {1} (20261025). Citation checks, format checks, and analytics run on your device. Source Verification sends reference details to Crossref and OpenAlex, including in reports."
  ],
  [
    "访问官网",
    "Visit Website"
  ],
  [
    "仍有未保存的审查修改或正在运行的批量检查。",
    "There are unsaved review changes or a batch check is still running."
  ],
  [
    "点击「保存审查进度」后才会写入本机。退出不会自动保存。",
    "Changes are saved only when you click “Save Review Progress.” Quitting does not save automatically."
  ],
  [
    "继续审阅",
    "Continue Review"
  ],
  [
    "不保存并退出",
    "Quit Without Saving"
  ],
  [
    "导出 JSON 规则",
    "Export JSON Rules"
  ],
  [
    "报告数据无效或超过 5 MB。",
    "Report data is invalid or exceeds 5 MB."
  ],
  [
    "报告文本格式无效。",
    "Invalid report text."
  ],
  [
    "报告计数无效。",
    "Invalid report count."
  ],
  [
    "报告列表格式无效。",
    "Invalid report list."
  ],
  [
    "报告检查模式无效。",
    "Invalid report check mode."
  ],
  [
    "报告检查项无效。",
    "Invalid report checks."
  ],
  [
    "报告包含未知的检查项。",
    "The report contains unknown checks."
  ],
  [
    "报告引用体系无效。",
    "Invalid report citation system."
  ],
  [
    "报告核验状态无效。",
    "Invalid report verification state."
  ],
  [
    "问题清单范围无效。",
    "Invalid issue list scope."
  ],
  [
    "未知审查记录操作。",
    "Unknown review record operation."
  ],
  [
    "审查记录超过 32 MB。",
    "The review record exceeds 32 MB."
  ],
  [
    "审查记录含无效字段。",
    "The review record contains invalid fields."
  ],
  [
    "审查记录无效。",
    "Invalid review record."
  ],
  [
    "审查记录中的检查规则无效。",
    "The checking rules in this review record are invalid."
  ],
  [
    "审查结果无效。",
    "Invalid review results."
  ],
  [
    "论文标识无效。",
    "Invalid paper identifier."
  ],
  [
    "审查记录过大。",
    "The review record is too large."
  ],
  [
    "审查记录与论文不一致。",
    "The review record does not match this paper."
  ],
  [
    "该论文的本地记录已更新，请重新导入后再保存。",
    "The local record for this paper changed. Import it again before saving."
  ],
  [
    "规则 ID 与已安装规则仅大小写不同，请使用不同 ID。",
    "This rule set ID differs from an installed ID only in capitalization. Choose a different ID."
  ],
  [
    "内置规则不能删除，或规则不存在。",
    "The rule set is built-in and cannot be deleted, or it could not be found."
  ],
  [
    "请选择 Word 或 PDF 原文件。",
    "Choose the original Word or PDF file."
  ],
  [
    "文件为空或超过 64 MB。",
    "The file is empty or exceeds 64 MB."
  ],
  [
    "原文件关联已失效，请重新选择文件。",
    "The source file link is no longer valid. Select the file again."
  ],
  [
    "文件仍在保存中，请稍后重试。",
    "The file is still being saved. Try again shortly."
  ],
  [
    "原文件无法读取或超过 64 MB",
    "The source file cannot be read or exceeds 64 MB"
  ],
  [
    "语言",
    "Language"
  ],
  [
    "界面语言",
    "Interface Language"
  ],
  [
    "选择界面显示语言，不影响论文识别与检查规则。",
    "Choose your interface language. Document analysis and checking rules stay the same."
  ],
  [
    "简体中文",
    "简体中文"
  ],
  [
    "Language / 语言",
    "Language"
  ],
  [
    "版本 {1} · Web版",
    "Version {1} · Web"
  ],
  [
    "版本 {1} · 桌面版",
    "Version {1} · Desktop"
  ],
  [
    "{1} · Web版",
    "{1} · Web"
  ],
  [
    "{1} · 桌面版",
    "{1} · Desktop"
  ],
  [
    "未被引用：{1}",
    "Uncited: {1}"
  ],
  [
    "{1} 个问题",
    "Issues: {1}"
  ],
  [
    "第 {1} 页",
    "Page {1}"
  ],
  [
    "Page / 页码",
    "Page"
  ],
  [
    "撤销",
    "Undo"
  ],
  [
    "重做",
    "Redo"
  ],
  [
    "剪切",
    "Cut"
  ],
  [
    "复制",
    "Copy"
  ],
  [
    "粘贴",
    "Paste"
  ],
  [
    "全选",
    "Select All"
  ],
  [
    "重新加载",
    "Reload"
  ],
  [
    "实际大小",
    "Actual Size"
  ],
  [
    "切换全屏",
    "Toggle Full Screen"
  ],
  [
    "开发者工具",
    "Developer Tools"
  ],
  [
    "退出",
    "Quit"
  ],
  [
    "隐藏",
    "Hide"
  ],
  [
    "隐藏其他",
    "Hide Others"
  ],
  [
    "全部显示",
    "Show All"
  ],
  [
    "源文件",
    "Source File"
  ],
  [
    "检查规则：",
    "Rules: "
  ],
  [
    "备注：",
    "Note: "
  ],
  [
    "基础+",
    "Citation Consistency + "
  ],
  [
    "未处理 {1}",
    "Open {1}"
  ],
  [
    "已解决 {1}",
    "Resolved {1}"
  ],
  [
    "已忽略 {1}",
    "Ignored {1}"
  ],
  [
    "缺失",
    "Missing"
  ],
  [
    "未提供",
    "Not provided"
  ],
  [
    "页 / {1} 页",
    "of {1}"
  ],
  [
    "页 / 共 {1} 页",
    "of {1}"
  ],
  [
    "不同引文风格可能采用不同顺序，请参阅具体的引文风格后核对。",
    "Check your style’s citation ordering rules."
  ],
  [
    "Word（.docx）",
    "Word (.docx)"
  ],
  [
    "PDF（.pdf）",
    "PDF (.pdf)"
  ],
  [
    "待核对：",
    "Needs Review: "
  ],
  [
    "并列最多，各 {1} 条",
    "Tied at {1} references each"
  ],
  ["正文引用位置", "In-text citation locations"],
  ["跳至正文", "Go to in-text citation"],
  ["{1} 处", "{1}"],
  ["对应待核对", "Review"],
  ["查看 {1} 处正文引用", "View {1} in-text occurrences"],
  ["查看待核对的正文引用", "View possible in-text citations"],
  ["另有 {1} 处待核对", "{1} additional possible occurrences"],
  ["已确认 {1} 处引用", "{1} confirmed occurrences"],
  ["待核对 {1} 处候选引用", "{1} possible occurrences — review needed"],
  ["第 {1} 页 · 引用 {2}", "Page {1} · Occurrence {2}"],
  ["引用位置 {1}", "Occurrence {1}"],
  ["未能在原文中定位此处引用。", "Could not locate this citation in the source document."]
  ,["查看 1 处正文引用", "View 1 in-text occurrence"]
  ,["另有 1 处待核对", "1 additional possible occurrence"]
  ,["已确认 1 处引用", "1 confirmed occurrence"]
  ,["待核对 1 处候选引用", "1 possible occurrence — review needed"]
  ,["选择检查类型，再导入或粘贴文档。文件仅在本机处理。", "Choose a check, then import or paste your document. Files are processed locally."]
  ,["检查类型", "Check"]
  ,["拖入 Word 或 PDF 文档", "Drop Word or PDF here"]
  ,["支持 .docx 和 .pdf", ".docx or .pdf"]
  ,["或粘贴文本", "Or paste your text"]
  ,["论文全文或参考文献列表", "Full paper or reference list"]
  ,["开始{1}", "Start {1}"]
  ,["导入文档或粘贴文本后即可开始", "Import a document or paste text to begin"]
  ,["文件仅在本机处理", "Your files stay on your device"]
  ,["文档已就绪，可以开始检查", "Document ready — start a check"]
  ,["检查模式说明", "About check modes"]
  ,["关闭批注", "Close comments"]
  ,["调整批注面板高度", "Resize comments panel"]
  ,["上下拖动调整高度；方向键微调，Home 最小，End 最大", "Drag up or down to resize. Use arrow keys for small adjustments, Home for minimum and End for maximum."]
  ,["更换文件", "Replace file"]
  ,["首页", "Home"]
  ,["核对正文引用与参考文献的对应关系。", "Match in-text citations to the reference list."]
  ,["检查参考文献的格式，不检查正文引用的对应关系。", "Check reference formatting without matching in-text citations."]
  ,["联网比对公开来源中的 DOI、标题与年份。", "Compare DOI, title, and year with public sources online."]
  ,["联网比对公开来源中的作者、标题、期刊、年份、卷期、页码与 DOI。", "Compare authors, title, journal, year, volume, issue, pages, and DOI with public sources online."]
  ,["统计引用频次、文献年份、来源期刊与类型分布。", "Explore citation frequency, publication years, source journals, and reference types."]
  ,["汇总所选检查结果、引用分布与公开来源核验，生成综合报告。", "Combine selected checks, citation analytics, and source verification in one report."]
  ,["汇总所选检查结果与引用分布，生成综合报告。", "Combine selected checks and citation analytics in one report."]
  ,["文件处理说明", "File handling"]
  ,["尚未导入文档", "No document imported"]
  ,["粘贴的文本", "Pasted text"]
  ,["检查完成", "Check complete"]
  ,["生成报告", "Generate report"]
  ,["重新检查", "Check again"]
  ,["正在检查…", "Checking…"]
  ,["检查已完成；修改内容或设置后可重新检查。", "Check complete. Change the document or settings to run another check."]
  ,["调整文献区域", "Adjust references"]
  ,["本地识别完成", "Analysis complete"]
  ,["格式检查完成", "Format check complete"]
  ,["{1} 篇次引用", "{1} citations"]
  ,["1 篇次引用", "1 citation"]
  ,["{1} 条参考文献", "{1} references"]
  ,["{1} 条参考文献（可点击查看对应关系）", "{1} references (click to view matches)"]
  ,["（可点击查看对应关系）", " (click to view matches)"]
  ,["识别的主要引用体系：", "Main citation system: "]
  ,["展开", "Expand"]
  ,["文档已就绪", "Your document is ready"]
  ,["正在导入文档", "Importing your document"]
  ,["选择检查类型，准备好后即可开始。", "Choose a check and start when you’re ready."]
  ,["正在本机解析，请稍候…", "Parsing on your device…"]
  ,["已在本机解析", "Parsed on your device"]
  ,["标记已解决", "Mark as resolved"]
  ,["仅本机处理", "Processed locally"]
  ,["核验时联网", "Online verification"]
  ,["更多批注操作", "More comment actions"]
  ,["取消导入", "Cancel import"]
  ,["重试导入", "Retry import"]
  ,["文档导入进度", "Document import progress"]
  ,["导入失败：", "Import failed: "]
  ,["文档导入失败", "Document import failed"]
  ,["已取消导入", "Import cancelled"]
  ,["可重试或选择其他文档。", "Retry or choose another document."]
  ,["原文未更改，可重新导入。", "Your source is unchanged. You can retry the import."]
  ,["已停止导入，可重新尝试。", "Import stopped. You can try again."]
  ,["正在本地解析 Word…", "Parsing Word on your device…"]
  ,["正在准备原文与检查内容…", "Preparing the source and review content…"]
  ,["已更新引用判断", "Citation decision updated"]
  ,["已标记为已解决", "Marked as resolved"]
  ,["已忽略该问题", "Issue ignored"]
  ,["已忽略此类问题", "Category ignored"]
  ,["原文预览", "Source preview"]
  ,["正在加载原文…", "Loading source preview…"]
  ,["原文预览暂不可用，请重新展开重试。", "Preview unavailable. Close and reopen to try again."]
  ,["选择跳转目标", "Choose a destination"]
  ,["部分目标尚未定位", "Some destinations could not be located"]
];});
