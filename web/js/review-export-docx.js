/* Editable OOXML for the same completed comments used by the PDF export. */
(function(root,factory){
  const api=factory(root);
  if(typeof module==='object'&&module.exports)module.exports=api;else root.CitationReviewDocx=api;
})(typeof window==='object'?window:globalThis,function(root){
  'use strict';
  const xml=value=>String(value??'').replace(/[\x00-\x08\x0b\x0c\x0e-\x1f]/g,'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&apos;'}[c]));
  const W='http://schemas.openxmlformats.org/wordprocessingml/2006/main',R='http://schemas.openxmlformats.org/officeDocument/2006/relationships';
  const declaration='<?xml version="1.0" encoding="UTF-8" standalone="yes"?>';
  const run=(text,italic=false)=>'<w:r>'+(italic?'<w:rPr><w:i/><w:iCs/></w:rPr>':'')+'<w:t xml:space="preserve">'+xml(text).replace(/\r?\n/g,'</w:t><w:br/><w:t xml:space="preserve">')+'</w:t></w:r>';
  const paragraph=(text,style='Normal')=>'<w:p><w:pPr><w:pStyle w:val="'+style+'"/></w:pPr>'+run(text)+'</w:p>';
  const relationships=items=>declaration+'<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">'+items.map(([id,type,target])=>'<Relationship Id="'+id+'" Type="'+R+'/'+type+'" Target="'+target+'"/>').join('')+'</Relationships>';
  async function create(data,options={}){
    const ZIP=options.JSZip||root.JSZip,exporter=options.exporter||root.CitationReviewExport;
    if(!ZIP||!exporter)throw new Error('Word 导出模块未加载，请重新打开页面。');
    const t=value=>root.CitationI18n?.text(value,data.locale)||value;
    const paragraph=(text,style='Normal',literal=false)=>'<w:p><w:pPr><w:pStyle w:val="'+style+'"/></w:pPr>'+run(literal?text:t(text))+'</w:p>';
    const formattedParagraph=(runs,literal)=>'<w:p><w:pPr><w:pStyle w:val="Normal"/></w:pPr>'+runs.map(part=>run(literal||part.literal?part.text:t(part.text),part.italic)).join('')+'</w:p>';
    const zip=new ZIP(),groups=exporter.groups(data),version=options.version??exporter.version();
    let logo=options.logo;
    if(!logo){const response=await root.fetch('logo.png');if(!response.ok)throw new Error('无法加载导出页眉的 logo。');logo=await response.arrayBuffer();}
    const appName=t('CiteRev · 引用审查App');
    let content=paragraph(appName+(version?' · '+version:''),'Metadata')+paragraph(exporter.title(data),'Title')+paragraph(data.fileName||t('粘贴文档'),'FileName',true)+paragraph((root.CitationI18n?.modeName(data.local.reviewOptions,data.local.ruleID,data.ruleName,data.reportScope,data.locale)||data.local.reviewOptions?.name||data.ruleName||'')+' · '+(data.generatedAtISO?root.CitationI18n?.date(data.generatedAtISO,data.locale)||data.generatedAt:data.generatedAt||''),'Metadata');
    content+=paragraph('待处理 '+groups.primary.length+' 项 · 低置信度待核对 '+groups.low.length+' 项 · 处理记录 '+groups.handled.length+' 项');
    if(data.local.formatSummary)content+=paragraph(exporter.formatSummary(data.local.formatSummary,data.locale),'Metadata',true);
    let number=0;
    for(const [name,items,empty] of [['待处理问题',groups.primary,'当前页面没有待处理的高频问题，仍需人工核对。'],['低置信度 待人工核对',groups.low,''],['处理记录',groups.handled,'暂无处理记录。']]){
      if(!items.length&&!empty)continue;
      content+=paragraph(name+' '+items.length+' 项','Heading1');
      if(!items.length)content+=paragraph(empty,'Metadata');
      for(const item of items){
        const status={resolved:'已解决（人工标记）',ignored:'已忽略'}[item.reviewStatus];
        content+=paragraph(String(++number).padStart(2,'0')+' '+(item.literal?item.tag:t(item.tag||'问题'))+(status?' · '+t(status):''),'Heading2',true);
        if(item.page)content+=paragraph('原文页码 '+item.page+'（按导入记录）','Metadata');
        for(const [label,text,runs] of [['原文',exporter.quoteText(item.quote),item.quoteRuns?.length?exporter.quoteRuns(item.quoteRuns):null],['问题说明',item.desc,item.descRuns],['人工备注',item.reviewNote]])if(text){
          const literal=label!=='问题说明'||Boolean(item.literal||item.literalDescription);
          content+=paragraph(label,'Label')+(runs?.length?formattedParagraph(runs,literal):paragraph(text,'Normal',literal));
        }
      }
    }
    content+=paragraph('本清单仅包含当前页面已完成检查的问题与人工备注。请结合原文核对。','Metadata');
    const section='<w:sectPr><w:headerReference w:type="default" r:id="header"/><w:footerReference w:type="default" r:id="footer"/><w:pgSz w:w="11906" w:h="16838"/><w:pgMar w:top="1247" w:right="907" w:bottom="907" w:left="907" w:header="454" w:footer="400"/></w:sectPr>';
    zip.file('word/document.xml',declaration+'<w:document xmlns:w="'+W+'" xmlns:r="'+R+'"><w:body>'+content+section+'</w:body></w:document>');
    zip.file('word/_rels/document.xml.rels',relationships([['styles','styles','styles.xml'],['settings','settings','settings.xml'],['header','header','header1.xml'],['footer','footer','footer1.xml']]));
    // Use vertically centered cells so image and text do not share a baseline.
    const image='<w:r><w:drawing><wp:inline xmlns:wp="http://schemas.openxmlformats.org/drawingml/2006/wordprocessingDrawing" distT="0" distB="0" distL="0" distR="0"><wp:extent cx="216000" cy="216000"/><wp:docPr id="1" name="CiteRev logo"/><a:graphic xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main"><a:graphicData uri="http://schemas.openxmlformats.org/drawingml/2006/picture"><pic:pic xmlns:pic="http://schemas.openxmlformats.org/drawingml/2006/picture"><pic:nvPicPr><pic:cNvPr id="1" name="CiteRev logo"/><pic:cNvPicPr/></pic:nvPicPr><pic:blipFill><a:blip r:embed="logo"/><a:stretch><a:fillRect/></a:stretch></pic:blipFill><pic:spPr><a:xfrm><a:off x="0" y="0"/><a:ext cx="216000" cy="216000"/></a:xfrm><a:prstGeom prst="rect"><a:avLst/></a:prstGeom></pic:spPr></pic:pic></a:graphicData></a:graphic></wp:inline></w:drawing></w:r>';
    const headerCell=(width,content,line)=>'<w:tc><w:tcPr><w:tcW w:w="'+width+'" w:type="dxa"/><w:vAlign w:val="center"/></w:tcPr><w:p><w:pPr><w:pStyle w:val="Header"/><w:spacing w:before="0" w:after="0" w:line="'+line+'" w:lineRule="exact"/></w:pPr>'+content+'</w:p></w:tc>';
    const headerTable='<w:tbl><w:tblPr><w:tblW w:w="10092" w:type="dxa"/><w:tblLayout w:type="fixed"/><w:tblCellMar><w:top w:w="0" w:type="dxa"/><w:left w:w="0" w:type="dxa"/><w:bottom w:w="0" w:type="dxa"/><w:right w:w="0" w:type="dxa"/></w:tblCellMar></w:tblPr><w:tblGrid><w:gridCol w:w="480"/><w:gridCol w:w="9612"/></w:tblGrid><w:tr>'+headerCell(480,image,570)+headerCell(9612,run(appName),200)+'</w:tr></w:tbl>';
    zip.file('word/header1.xml',declaration+'<w:hdr xmlns:w="'+W+'" xmlns:r="'+R+'">'+headerTable+'</w:hdr>');
    zip.file('word/_rels/header1.xml.rels',relationships([['logo','image','media/logo.png']]));
    const field=name=>'<w:fldSimple w:instr="'+name+'"><w:r><w:t>1</w:t></w:r></w:fldSimple>';
    const english=(data.locale||root.CitationI18n?.locale)==='en-US';
    zip.file('word/footer1.xml',declaration+'<w:ftr xmlns:w="'+W+'"><w:p><w:pPr><w:pStyle w:val="Footer"/><w:jc w:val="center"/></w:pPr>'+run(english?'Page ':'第 ')+field('PAGE')+run(english?' of ':' 页 / 共 ')+field('NUMPAGES')+run(english?'':' 页')+'</w:p></w:ftr>');
    const style=(id,size,bold=false,extra='')=>'<w:style w:type="paragraph" w:styleId="'+id+'"><w:name w:val="'+id+'"/><w:basedOn w:val="Normal"/><w:pPr>'+extra+'</w:pPr><w:rPr><w:color w:val="000000"/><w:sz w:val="'+size+'"/>'+(bold?'<w:b/>':'')+'</w:rPr></w:style>';
    zip.file('word/styles.xml',declaration+'<w:styles xmlns:w="'+W+'"><w:docDefaults><w:rPrDefault><w:rPr><w:rFonts w:ascii="Arial" w:hAnsi="Arial" w:eastAsia="Microsoft YaHei"/><w:sz w:val="21"/><w:lang w:val="en-US" w:eastAsia="zh-CN"/></w:rPr></w:rPrDefault><w:pPrDefault><w:pPr><w:spacing w:after="100" w:line="276" w:lineRule="auto"/><w:widowControl/></w:pPr></w:pPrDefault></w:docDefaults><w:style w:type="paragraph" w:default="1" w:styleId="Normal"><w:name w:val="Normal"/></w:style>'+style('Title',44,true,'<w:keepNext/><w:spacing w:before="80" w:after="240"/>')+style('FileName',24,true,'<w:keepNext/>')+style('Metadata',18,false)+style('Heading1',28,true,'<w:keepNext/><w:spacing w:before="300" w:after="160"/><w:outlineLvl w:val="0"/>')+style('Heading2',23,true,'<w:keepNext/><w:spacing w:before="240" w:after="100"/><w:outlineLvl w:val="1"/>')+style('Label',18,true,'<w:keepNext/><w:spacing w:before="80" w:after="40"/>')+style('Header',18,false)+style('Footer',16,false)+'</w:styles>');
    zip.file('word/settings.xml',declaration+'<w:settings xmlns:w="'+W+'"><w:updateFields w:val="true"/></w:settings>');
    zip.file('word/media/logo.png',logo);
    zip.file('_rels/.rels',relationships([['document','officeDocument','word/document.xml']]));
    zip.file('[Content_Types].xml',declaration+'<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Default Extension="png" ContentType="image/png"/>'+[['document','document.main'],['styles','styles'],['settings','settings'],['header1','header'],['footer1','footer']].map(([file,type])=>'<Override PartName="/word/'+file+'.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.'+type+'+xml"/>').join('')+'</Types>');
    return zip.generateAsync({type:'uint8array',compression:'DEFLATE'});
  }
  return Object.freeze({create});
});
