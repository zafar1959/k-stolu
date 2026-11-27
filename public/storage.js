import {empty,merge,write,valid} from './model.js';
const actor=crypto.randomUUID();
let db;
export function openDB(){
 return new Promise((resolve,reject)=>{
  const req=indexedDB.open('kstolu-v1',1);
  req.onupgradeneeded=()=>req.result.createObjectStore('kitchen');
  req.onerror=()=>reject(req.error);
  req.onsuccess=()=>{db=req.result;db.onversionchange=()=>db.close();resolve()};
 });
}
export function update({changes,remote}={}){
 return new Promise((resolve,reject)=>{
  const tx=db.transaction('kitchen',changes||remote?'readwrite':'readonly');
  const store=tx.objectStore('kitchen');const req=store.get('state');let next;
  req.onsuccess=()=>{
   const old=req.result??empty();
   if(!valid(old)){tx.abort();return}
   next=changes?write(old,changes,actor):remote?merge(old,remote):old;
   if(!valid(next)){tx.abort();return}
   if(changes||remote)store.put(next,'state');
  };
  tx.oncomplete=()=>resolve(next);
  tx.onabort=()=>reject(tx.error||Error('Не удалось сохранить данные.'));
  tx.onerror=()=>reject(tx.error);
 });
}
