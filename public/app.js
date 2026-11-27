import {groups} from './recipes.js';
import {empty,valid,entries} from './model.js';
import {openDB,update} from './storage.js';
import {family,tokenOK} from './sync.js';
import {icon} from './icons.js';
import {esc,fmt,button,recipes,items,faved,home,shopping,library,results,detail,itemForm,ingredientRow,recipeForm,addLabel} from './ui.js';
import {parse,add,countable,norm,pantry} from './products.js';
import {timers,wake} from './cook.js';

const $=q=>document.querySelector(q), main=$('#main'), dlg=$('#modal');
const view={filter:'Все',query:'',recipeID:'',portions:2,selected:new Set(),doneSteps:new Set(),wake:wake()};
let state=empty(), route='', currentItem='', editing='', pendingJoin='', readyOffline=false, saveOK=true, updateReady=false, messageTimer, syncTimer, toastAction=null;
const channel=typeof BroadcastChannel==='function'?new BroadcastChannel('kstolu-updates'):null;
const id=prefix=>prefix+'-'+crypto.randomUUID();
const currentRecipe=()=>recipes(state).find(r=>r.id===view.recipeID);
const setStatus=t=>{$('#status').textContent=t};
function notify(t,action){
 const el=$('#toast');el.innerHTML='<span>'+esc(t)+'</span>'+(action?button('toastaction',icon(action.icon||'undo')+' '+esc(action.label),'toastbtn'):'');
 toastAction=action?.run||null;clearTimeout(messageTimer);messageTimer=setTimeout(()=>{el.innerHTML='';toastAction=null},action?6000:3300);
}
const undo=(t,restore)=>notify(t,{label:'Вернуть',run:async()=>{await commit(restore);notify('Возвращено')}});
const clock=timers($('#timers'),t=>notify(t));
function modal(title,body){$('#panel').innerHTML='<div class="modalhead"><h2 id="modal-title">'+esc(title)+'</h2>'+button('close',icon('close'),'icon','aria-label="Закрыть"')+'</div>'+body;dlg.setAttribute('aria-labelledby','modal-title');if(!dlg.open)dlg.showModal();dlg.scrollTop=0}
function fail(err){modal('Не получилось', '<p>'+esc(err?.message||'Повторите попытку.')+'</p><div class="actions">'+button('close','Закрыть','btn')+'</div>')}
function render(keep=false){
 const active=document.activeElement,hasQuick=keep&&active?.closest('#quick'),draft=keep?$('#quick input')?.value:'',focused=keep&&active?.id==='search';
 let focusPos=focused?active.selectionStart:null;
 const hash=location.hash.slice(1)||'home';route=hash;
 let r;
 if(hash.startsWith('r/')){
  r=recipes(state).find(x=>x.id===hash.slice(2));
  if(!r){location.replace('#recipes');return}
  if(view.recipeID!==r.id){view.recipeID=r.id;view.portions=r.base;view.selected=new Set(r.ingredients.flatMap((x,i)=>pantry(x)?[]:[i]));view.doneSteps=new Set()}
  main.innerHTML=detail(state,r,view);
 }else{
  view.recipeID='';
  if(hash==='list')main.innerHTML=shopping(state);
  else if(hash==='recipes')main.innerHTML=library(state,view);
  else main.innerHTML=home(state);
 }
 if(draft&&$('#quick input'))$('#quick input').value=draft;
 if(hasQuick)$('#quick input')?.focus({preventScroll:true});
 if(focused&&$('#search')){$('#search').focus({preventScroll:true});$('#search').setSelectionRange(focusPos,focusPos)}
 document.querySelectorAll('nav a').forEach(a=>{const on=a.hash==='#'+(r?'recipes':['list','recipes'].includes(hash)?hash:'home');if(on)a.setAttribute('aria-current','page');else a.removeAttribute('aria-current')});
 view.wake.page(Boolean(r));
 document.title=(r?.name||({home:'Домашняя кухня',list:'Список покупок',recipes:'Книга рецептов'}[hash]||'Домашняя кухня'))+' · К столу';
}
function localStatus(){if(!saveOK)return 'Хранилище недоступно';return !navigator.onLine?'Без интернета · на устройстве':readyOffline?'Доступно офлайн':'На этом устройстве'}
const sync=family(()=>state,async remote=>{
 const changed=Object.entries(remote.rows).some(([k,r])=>{const l=state.rows[k];return !l||l.n<r.n||(l.n===r.n&&l.actor<r.actor)});
 if(changed){state=await update({remote});channel?.postMessage(1);render(true)}
},setStatus);
async function commit(changes){
 if(!saveOK)throw Error('Разрешите хранение данных в браузере и перезагрузите страницу.');
 state=await update({changes});channel?.postMessage(1);render(true);
 if(sync.connected()){setStatus('Сохранено на устройстве');clearTimeout(syncTimer);syncTimer=setTimeout(sync.tick,300)}
}
async function refresh(){if(!saveOK)return;const next=await update();if(JSON.stringify(next)!==JSON.stringify(state)){state=next;render(true)}}
function navigate(){const h=location.hash.slice(1);if(dlg.open)dlg.close();if(h.startsWith('join/')){
 pendingJoin=h.slice(5);history.replaceState(null,'',location.pathname+location.search+'#home');render();if(!tokenOK(pendingJoin)){fail(Error('Ссылка-приглашение повреждена.'));return}
 modal('Присоединиться к кухне?', '<p>Списки и свои рецепты с этого устройства объединятся с данными семьи. Участники смогут их менять.</p><div class="actions">'+button('join','Объединить и подключить','btn')+button('close','Отмена')+'</div>');
 }else render();window.scrollTo(0,0)}
const pendingNamed=name=>items(state).some(x=>!x.done&&norm(x.name)===norm(name));
// Одинаковые продукты в совместимых единицах складываются в одну строку; новые получают отдельный id для офлайн-слияния.
async function addProducts(products,round=false){
 const pool=items(state).filter(x=>!x.done),changes=new Map();
 for(const p of products){
  let target=null,sum=null;
  for(const c of pool)if(norm(c.name)===norm(p.name)&&(sum=add(c,p))){target=c;break}
  const v=target?{...target,...sum}:{name:p.name,qty:p.qty,unit:p.unit,group:p.group,done:false,id:id('i')};
  if(round&&countable(v.unit))v.qty=Math.ceil(v.qty-1e-9);
  v.qty=Math.min(999999,Math.max(.001,Math.round(v.qty*1000)/1000));
  if(target)Object.assign(target,v);else pool.push(v);
  changes.set(v.id,v);
 }
 await commit([...changes].map(([k,{id:_,...v}])=>[k,v]));
}
async function quickAdd(text){
 const p=parse(text);
 if(!p.explicit&&pendingNamed(p.name)){notify('«'+p.name+'» уже в списке');return}
 await addProducts([p]);
 notify('Добавлено: '+p.name+(p.explicit?' · '+fmt(p.qty)+' '+p.unit:'')+(p.group!=='Другое'?' → '+p.group:''));
}
function settings(){
 const shared=sync.connected();
 modal('Моя кухня','<div class="setting"><h3>Семейный доступ</h3><p class="small">'+(shared?'Откройте приглашение на втором устройстве. Все, у кого есть ссылка, могут менять покупки и рецепты.':'Подключите два телефона к одной кухне. Для этого нужна полная версия проекта на Netlify.')+'</p><div class="actions">'+(shared?button('invite',icon('share')+' Пригласить','btn')+button('leave','Отключить устройство'):button('create','Создать семейную кухню','btn')+button('enterinvite','Ввести приглашение'))+'</div></div><div class="setting"><h3>Резервная копия</h3><p class="small">Файл сохранит покупки, свои рецепты и избранное. При загрузке данные объединятся.</p><div class="actions">'+button('export','Скачать файл')+'<label class="plain" style="cursor:pointer">Загрузить файл<input type="file" id="importfile" class="sr" accept="application/json,.json"></label></div></div><div class="setting"><h3>На главный экран</h3><p class="small">На iPhone откройте сайт в Safari, нажмите «Поделиться» и «На экран Домой». На Android выберите установку приложения в меню браузера.</p><p class="panelhint small">'+(readyOffline?'Приложение готово к работе без интернета.':'Для первого офлайн-запуска дождитесь отметки «Доступно офлайн».')+'</p></div>');
}
async function share(title,text,url){
 if(navigator.share){try{await navigator.share(url?{title,url}:{title,text});return}catch(err){if(err.name==='AbortError')return}}
 const content=url||text;
 try{await navigator.clipboard.writeText(content);notify(url?'Ссылка скопирована':'Список скопирован')}
 catch{modal(title,'<label>Скопируйте текст<textarea readonly>'+esc(content)+'</textarea></label>');$('#panel textarea').select()}
}
let lock=false;
async function act(a,b){
 const r=currentRecipe();
 switch(a){
 case 'close':dlg.close();break;
 case 'preset':await quickAdd(b.dataset.name);break;
 case 'edititem':{currentItem=b.dataset.id;const x=state.rows[currentItem]?.value;if(x)modal('Изменить продукт',itemForm(x));break}
 case 'delitem':{const old=state.rows[currentItem]?.value,key=currentItem;await commit([[key,null]]);dlg.close();if(old)undo('Удалено: '+old.name,[[key,old]]);break}
 case 'cleardone':{const done=items(state).filter(x=>x.done),restore=done.map(x=>[x.id,state.rows[x.id].value]);await commit(done.map(x=>[x.id,null]));undo('Убрано из списка · '+done.length,restore);break}
 case 'toastaction':{const run=toastAction;toastAction=null;$('#toast').innerHTML='';if(run)await run();break}
 case 'timer':clock.start(Number(b.dataset.sec),b.dataset.label);notify('Таймер запущен: '+b.dataset.label);break;
 case 'stoptimer':clock.stop(b.dataset.id);break;
 case 'step':{const i=Number(b.dataset.i);if(view.doneSteps.has(i))view.doneSteps.delete(i);else view.doneSteps.add(i);render(true);main.querySelector('[data-act=step][data-i="'+i+'"]')?.focus({preventScroll:true});break}
 case 'wake':{const on=view.wake.toggle();render(true);main.querySelector('[data-act=wake]')?.focus({preventScroll:true});notify(on?'Экран не погаснет, пока открыт рецепт':'Экран гаснет как обычно');break}
 case 'sharelist':{const list=items(state).filter(x=>!x.done);if(!list.length){notify('Сначала добавьте продукты');break}
 const lines=groups.flatMap(g=>{const gg=list.filter(x=>x.group===g);return gg.length?['',g,...gg.map(x=>'□ '+x.name+' — '+fmt(x.qty)+' '+x.unit)]:[]});await share('Список покупок',['К столу · Список покупок',...lines].join('\n'));break}
 case 'filter':view.filter=b.dataset.name;render();break;
 case 'fav':await commit([['f-'+r.id,!faved(state,r.id)]]);break;
 case 'plus':case 'minus':view.portions=Math.max(1,Math.min(50,view.portions+(a==='plus'?1:-1)));render();break;
 case 'addings':{const prods=r.ingredients.filter((_,i)=>view.selected.has(i)).map(x=>({...x,qty:x.qty*view.portions/r.base}));if(prods.length){await addProducts(prods,true);notify('Добавлено в покупки · '+prods.length,{label:'Открыть',icon:'bag',run:()=>{location.hash='list'}})}break}
 case 'newrecipe':editing='';modal('Свой рецепт',recipeForm({}));break;
 case 'editrecipe':editing=r.id;modal('Изменить рецепт',recipeForm(r));break;
 case 'delrecipe':modal('Удалить рецепт?', '<p>'+esc(r.name)+'</p><div class="actions">'+button('confirmdel','Удалить','btn')+button('close','Отмена')+'</div>');break;
 case 'confirmdel':await commit([[editing,null],['f-'+editing,null]]);if(dlg.open)dlg.close();location.hash='recipes';break;
 case 'moreing':if(document.querySelectorAll('.ingrow').length<100)$('#ingrows').insertAdjacentHTML('beforeend',ingredientRow());break;
 case 'rming':if(document.querySelectorAll('.ingrow').length===1)notify('Нужен хотя бы один ингредиент');else b.closest('.ingrow').remove();break;
 case 'export':{const url=URL.createObjectURL(new Blob([JSON.stringify(state,null,2)],{type:'application/json'}));const link=document.createElement('a');link.href=url;link.download='k-stolu-'+new Date().toISOString().slice(0,10)+'.json';link.click();setTimeout(()=>URL.revokeObjectURL(url),2000);break}
 case 'create':await sync.create();settings();notify('Семейная кухня создана');break;
 case 'enterinvite':modal('Войти по приглашению','<form id="inviteform" class="stack"><label>Ссылка от участника кухни<input name="invite" type="url" required placeholder="Вставьте ссылку"></label><p class="small">Ваши покупки и рецепты объединятся с данными этой семьи.</p><button class="btn">Объединить и подключить</button></form>');break;
 case 'join':await sync.join(pendingJoin);pendingJoin='';settings();notify('Семейная кухня подключена');break;
 case 'invite':await share('Наша семейная кухня','',sync.link());break;
 case 'leave':modal('Отключить устройство?', '<p>Здесь останется копия покупок и рецептов. Новые изменения будут сохраняться только на этом устройстве.</p><div class="actions">'+button('confirmleave','Отключить','btn')+button('close','Отмена')+'</div>');break;
 case 'confirmleave':sync.leave();setStatus(localStatus());settings();break;
 }
}
document.addEventListener('click',async e=>{const b=e.target.closest('button[data-act]');if(!b||lock)return;lock=true;b.disabled=true;try{await act(b.dataset.act,b)}catch(err){fail(err)}finally{lock=false;if(b.isConnected)b.disabled=false}});
$('#settings').innerHTML=icon('settings');$('#settings').onclick=settings;
document.addEventListener('submit',async e=>{
 const form=e.target;if(!['quick','recipeform','itemform','inviteform'].includes(form.id))return;e.preventDefault();if(lock)return;lock=true;
 const data=new FormData(form),name=String(data.get('name')||'').trim();
 try{if(form.id==='inviteform'){
  const url=new URL(String(data.get('invite')).trim()),key=url.hash.slice(6);
  if(url.origin!==location.origin||!url.hash.startsWith('#join/')||!tokenOK(key))throw Error('Вставьте приглашение с этого же сайта.');
  await sync.join(key);settings();notify('Семейная кухня подключена');return;
 }
 if(!name)throw Error('Введите название.');
 if(form.id==='quick'){await quickAdd(name);if($('#quick input'))$('#quick input').value=''}
 if(form.id==='itemform'){const old=state.rows[currentItem]?.value;if(!old)throw Error('Этот продукт уже удалён.');await commit([[currentItem,{...old,name,qty:Number(data.get('qty')),unit:data.get('unit'),group:data.get('group')}]]);dlg.close()}
 if(form.id==='recipeform'){const rid=editing||id('r');const rows=[...form.querySelectorAll('.ingrow')].map(row=>{const inp=n=>row.querySelector('[name="'+n+'"]').value;return {name:inp('iname').trim(),qty:Number(inp('iqty')),unit:inp('iunit'),group:inp('igroup')}});
 const steps=String(data.get('steps')).split(/\r?\n/).map(x=>x.trim()).filter(Boolean);if(!steps.length||steps.length>100||steps.some(x=>x.length>1500))throw Error('Введите от 1 до 100 шагов, до 1500 символов в каждом.');
 const desc=String(data.get('desc')||'').trim().slice(0,200),recipe={id:rid,name,kind:data.get('kind'),minutes:Number(data.get('minutes')),base:Number(data.get('base')),ingredients:rows,steps,...(desc?{desc}:{})};
 view.recipeID='';await commit([[rid,recipe]]);dlg.close();location.hash='r/'+rid;notify('Рецепт сохранён')}
 }catch(err){if(dlg.open){let p=$('#formerror');if(!p){p=document.createElement('p');p.id='formerror';p.className='error';form.append(p)}p.textContent=err.message}else fail(err)}finally{lock=false}
});
document.addEventListener('input',e=>{if(e.target.id==='search'){view.query=e.target.value;$('#results').innerHTML=results(state,view)}});
document.addEventListener('change',async e=>{const el=e.target;try{
 if(el.dataset.toggle){const x=state.rows[el.dataset.toggle]?.value;if(x)await commit([[el.dataset.toggle,{...x,done:el.checked}]])}
 if(el.hasAttribute('data-ingredient')){const i=Number(el.dataset.ingredient);if(el.checked)view.selected.add(i);else view.selected.delete(i);const btn=main.querySelector('[data-act=addings]');btn.disabled=!view.selected.size;btn.innerHTML=addLabel(view.selected.size)}
 if(el.id==='importfile'){const file=el.files[0];if(!file)return;if(file.size>5000000)throw Error('Файл больше 5 МБ.');const parsed=JSON.parse(await file.text());if(!valid(parsed))throw Error('Выберите резервную копию «К столу».');state=await update({remote:parsed});channel?.postMessage(1);render();dlg.close();notify('Резервная копия загружена');sync.tick()}
 }catch(err){fail(err)}});
window.addEventListener('hashchange',navigate);
window.addEventListener('storage',sync.refresh);
window.addEventListener('online',()=>{setStatus(localStatus());sync.tick()});
window.addEventListener('offline',()=>setStatus(localStatus()));
// Новая версия применяется, когда ничего не потеряется: вкладка скрыта или пользователь ничего не вводит и нет таймеров.
function maybeReload(){if(updateReady&&!clock.running()&&(document.hidden||(!dlg.open&&!document.activeElement?.matches('input,textarea,select'))))location.reload()}
document.addEventListener('visibilitychange',()=>{if(!document.hidden){refresh().catch(fail);sync.tick();navigator.serviceWorker?.getRegistration().then(r=>r?.update()).catch(()=>{})}maybeReload()});
window.addEventListener('hashchange',maybeReload);
if(channel)channel.onmessage=()=>refresh().catch(fail);
setInterval(sync.tick,18000);
async function start(){
 try{await openDB();state=await update()}catch{saveOK=false}
 navigate();if(!saveOK){setStatus(localStatus());fail(Error('Браузер заблокировал локальное хранение. Разрешите данные сайта и перезагрузите страницу.'))}
 if('serviceWorker' in navigator){const had=Boolean(navigator.serviceWorker.controller);navigator.serviceWorker.addEventListener('controllerchange',()=>{if(had){updateReady=true;setTimeout(maybeReload,1500)}});try{await navigator.serviceWorker.register('./sw.js');await navigator.serviceWorker.ready;readyOffline=true;if(!sync.connected())setStatus(localStatus())}catch{if(!sync.connected())setStatus('Офлайн-загрузка недоступна')}}
 sync.tick();
}
start();
