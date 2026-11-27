import {esc} from './ui.js';
import {icon} from './icons.js';
// Время в тексте шага: «5 минут», «3–4 минуты», «1,5 часа», «30 секунд». Таймер ставится на нижнюю границу.
const TIME=/(\d+(?:[.,]\d+)?)(?:\s*[–—-]\s*(\d+(?:[.,]\d+)?))?\s*(час(?:а|ов)?|минут[аыу]?|мин\.?|секунд[аыу]?|сек\.?)(?![а-яё])/gi;
const factor=u=>u.startsWith('ч')?3600:u.startsWith('с')?1:60;
export function stepHTML(text,step){
 let out='',last=0;
 for(const m of text.matchAll(TIME)){
  const sec=Math.round(Number(m[1].replace(',','.'))*factor(m[3].toLowerCase()));
  if(!(sec>0&&sec<=86400))continue;
  out+=esc(text.slice(last,m.index))+'<button type="button" class="timerbtn" data-act="timer" data-sec="'+sec+'" data-label="Шаг '+step+' · '+esc(m[0])+'" aria-label="Запустить таймер на '+esc(m[0])+'">'+icon('clock')+esc(m[0])+'</button>';
  last=m.index+m[0].length;
 }
 return out+esc(text.slice(last));
}
const clock=s=>{s=Math.max(0,Math.ceil(s));const h=Math.floor(s/3600),m=Math.floor(s%3600/60),r=s%60;return (h?h+':'+String(m).padStart(2,'0'):m)+':'+String(r).padStart(2,'0')};
export function timers(bar,notify){
 let list=[],tick,audio;
 function beep(){
  try{audio??=new AudioContext();const t=audio.currentTime;
   for(let i=0;i<3;i++){const o=audio.createOscillator(),g=audio.createGain();o.frequency.value=880;g.gain.setValueAtTime(0.0001,t+i*.45);g.gain.exponentialRampToValueAtTime(.35,t+i*.45+.02);g.gain.exponentialRampToValueAtTime(.0001,t+i*.45+.32);o.connect(g).connect(audio.destination);o.start(t+i*.45);o.stop(t+i*.45+.34)}}catch{}
  navigator.vibrate?.([300,150,300,150,300]);
 }
 function draw(){
  const now=Date.now();
  for(const x of list)if(!x.done&&x.end<=now){x.done=true;beep();notify('Готово: '+x.label)}
  bar.innerHTML=list.map(x=>'<div class="timer'+(x.done?' ring':'')+'"><span>'+esc(x.label)+'</span><strong>'+(x.done?'Готово':clock((x.end-now)/1000))+'</strong><button type="button" class="miniicon" data-act="stoptimer" data-id="'+x.id+'" aria-label="'+(x.done?'Убрать':'Остановить')+' таймер">'+icon('close')+'</button></div>').join('');
  bar.hidden=!list.length;document.body.classList.toggle('hastimers',list.length>0);document.body.style.setProperty('--tbar',bar.offsetHeight+'px');
  if(!list.some(x=>!x.done)){clearInterval(tick);tick=null}
 }
 document.addEventListener('visibilitychange',()=>{if(!document.hidden&&list.length)draw()});
 return {
  start(sec,label){try{audio??=new AudioContext();audio.resume?.()}catch{}list.push({id:crypto.randomUUID(),label,end:Date.now()+sec*1000,done:false});if(!tick)tick=setInterval(draw,1000);draw()},
  stop(id){list=list.filter(x=>x.id!==id);draw()},
  running:()=>list.some(x=>!x.done)
 };
}
// Экран не гаснет, пока открыт рецепт и включена настройка.
export function wake(){
 const KEY='kstolu.wake',supported='wakeLock' in navigator;let lock=null,want=false;
 const pref=()=>{try{return localStorage.getItem(KEY)==='1'}catch{return false}};
 async function apply(){
  if(!supported)return;
  if(want&&pref()&&!document.hidden){if(!lock){try{lock=await navigator.wakeLock.request('screen');lock.addEventListener('release',()=>{lock=null})}catch{lock=null}}}
  else if(lock){const l=lock;lock=null;l.release().catch(()=>{})}
 }
 document.addEventListener('visibilitychange',apply);
 return {supported,on:pref,
  page(active){want=active;apply()},
  toggle(){try{localStorage.setItem(KEY,pref()?'0':'1')}catch{}apply();return pref()}};
}
