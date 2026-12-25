/* Original files stay local; session metadata holds only a random lookup ID. */
(function(global){
  'use strict';
  const DB='cr_workspace_sources_v1',STORE='sources',TTL=24*60*60*1000;
  let opening;
  function database(){
    if(!opening) opening=new Promise((resolve,reject)=>{
      if(!global.indexedDB){reject(new Error('浏览器不支持原文暂存'));return;}
      const request=global.indexedDB.open(DB,1);
      request.onupgradeneeded=()=>request.result.createObjectStore(STORE,{keyPath:'id'});
      request.onsuccess=()=>resolve(request.result);
      request.onerror=()=>reject(request.error);
    }).catch(error=>{opening=null;throw error;});
    return opening;
  }
  async function transaction(mode,run){
    const db=await database();
    return new Promise((resolve,reject)=>{
      const tx=db.transaction(STORE,mode);let result;
      tx.oncomplete=()=>resolve(result);tx.onerror=tx.onabort=()=>reject(tx.error||new Error('原文暂存失败'));
      run(tx.objectStore(STORE),value=>{result=value;});
    });
  }
  async function retain(source){
    const id=global.crypto?.randomUUID?.()||Date.now()+':'+Math.random().toString(36).slice(2);
    await transaction('readwrite',store=>{
      store.put({...source,id,expiresAt:Date.now()+TTL});
      const cursor=store.openCursor();cursor.onsuccess=()=>{const item=cursor.result;if(!item)return;if(item.value.expiresAt<Date.now())item.delete();item.continue();};
    });
    return id;
  }
  const forget=id=>id?transaction('readwrite',store=>store.delete(id)):Promise.resolve();
  async function restore(id){
    if(!id)return null;
    const source=await transaction('readonly',(store,done)=>{const request=store.get(id);request.onsuccess=()=>done(request.result||null);});
    if(source&&source.expiresAt<Date.now()){await forget(id);return null;}
    return source;
  }
  global.CitationWorkspaceSourceStore=Object.freeze({retain,restore,forget});
})(window);
