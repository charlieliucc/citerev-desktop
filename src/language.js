'use strict';
const fs=require('node:fs');
const path=require('node:path');
const i18n=require('../web/js/i18n');
class LanguagePreferences{
  constructor(directory,languages){
    this.file=path.join(directory,'interface-language.json');this.locale=i18n.preferred(languages);this.saved=false;
    try{const value=JSON.parse(fs.readFileSync(this.file,'utf8'));if(i18n.normalize(value.locale)){this.locale=value.locale;this.saved=true;}}catch(_){}
  }
  set(value){
    if(!i18n.normalize(value))throw new Error('Invalid interface language.');
    if(this.locale===value&&this.saved)return false;
    fs.mkdirSync(path.dirname(this.file),{recursive:true});
    const pending=this.file+'.tmp';fs.writeFileSync(pending,JSON.stringify({locale:value})+'\n');fs.renameSync(pending,this.file);
    this.locale=value;this.saved=true;return true;
  }
}
module.exports={LanguagePreferences,text:i18n.text};
