import {valid} from './model.js';
const KEY='kstolu.family.1', API='/.netlify/functions/family';
export const tokenOK = token => /^[0-9a-f]{64}$/.test(token);
function getKey(){try{return localStorage.getItem(KEY)||''}catch{return ''}}
async function api(token,method='GET',body){
 const res=await fetch(API,{method,headers:{Authorization:'Bearer '+token,...(body?{'Content-Type':'application/json'}:{})},body:body?JSON.stringify(body):undefined,cache:'no-store',signal:AbortSignal.timeout(12000)});
 if(!res.headers.get('content-type')?.includes('application/json')) throw Error('Для общего доступа разверните полный проект Netlify по инструкции в архиве.');
 const data=await res.json();
 if(res.status===409) return null;
 if(!res.ok) throw Error(data.error||'Не удалось связаться с семейной кухней.');
 return data;
}
export function family(getState,accept,status){
 let busy=false,again=false,token=getKey(),generation=0;
 const connected=()=>Boolean(token);
 const setToken=k=>{if(k)localStorage.setItem(KEY,k);else localStorage.removeItem(KEY);token=k;generation++};
 async function tick(){
  if(!token || !navigator.onLine || document.hidden) return;
  if(busy){again=true;return}
  busy=true;
  const gen=generation,key=token;
  try{
   for(let i=0;i<4;i++){
    const remote=await api(key);
    if(gen!==generation)return;
    if(!valid(remote.state))throw Error('Семейные данные требуют проверки.');
    await accept(remote.state);if(gen!==generation)return;
    const local=getState();
    const diff=Object.entries(local.rows).some(([id,row])=>{const r=remote.state.rows[id];return !r||r.n!==row.n||r.actor!==row.actor});
    if(!diff){status('Семейная кухня · синхронизировано');return}
    const result=await api(key,'PUT',{state:local,etag:remote.etag});
    if(gen!==generation)return;
    if(result){status('Семейная кухня · синхронизировано');return}
   }
   status('Синхронизация продолжится автоматически');
  }catch{if(gen===generation)status('Изменения на устройстве · ждём связи')}
  finally{busy=false;if(again){again=false;setTimeout(tick,200)}}
 }
 return {connected,tick,link:()=>location.origin+location.pathname+'#join/'+token,
  async create(){const bytes=crypto.getRandomValues(new Uint8Array(32));const k=Array.from(bytes,b=>b.toString(16).padStart(2,'0')).join('');const result=await api(k,'PUT',{state:getState(),etag:null});if(!result)throw Error('Попробуйте ещё раз.');setToken(k);await tick()},
  async join(k){if(!tokenOK(k))throw Error('Неверная ссылка.');const data=await api(k);if(!valid(data.state))throw Error('Некорректные данные.');await accept(data.state);setToken(k);await tick()},
  leave(){setToken('');status('На этом устройстве')},
  refresh(){const k=getKey();if(k!==token){token=k;generation++;if(k)tick();else status('На этом устройстве')}}
 };
}
