import {icon} from './icons.js';
import {book,groups,units,kinds} from './recipes.js';
import {entries} from './model.js';
import {norm,pantry} from './products.js';
import {stepHTML} from './cook.js';
export const esc=x=>String(x??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
export const fmt=n=>new Intl.NumberFormat('ru',{maximumFractionDigits:2}).format(n);
export const attr=(k,v)=>' '+k+'="'+esc(v)+'"';
export const opts=(arr,v)=>arr.map(x=>'<option'+attr('value',x)+(x===v?' selected':'')+'>'+esc(x)+'</option>').join('');
export const button=(act,txt,cls='plain',data='')=>'<button type="button" class="'+cls+'" data-act="'+act+'" '+data+'>'+txt+'</button>';
export const recipes=s=>[...entries(s,'r'),...book];
export const items=s=>entries(s,'i').sort((a,b)=>a.name.localeCompare(b.name,'ru'));
export const faved=(s,id)=>s.rows['f-'+id]?.value===true;
const qty=x=>fmt(x.qty)+' '+esc(x.unit);
// «1 шт.» — значение по умолчанию, в списке его не показываем.
const listQty=x=>x.qty===1&&x.unit==='шт.'?'':qty(x);
function row(x){
 return '<div class="item '+(x.done?'done':'')+'"><label><input type="checkbox" data-toggle="'+x.id+'" '+(x.done?'checked':'')+'><span>'+esc(x.name)+'</span></label><span class="qty">'+listQty(x)+'</span>'+button('edititem',icon('edit'),'miniicon',attr('data-id',x.id)+attr('aria-label','Изменить '+x.name))+'</div>';
}
const kindClass=k=>'k'+(kinds.indexOf(k)+1);
const art=(r,cls='placeholder')=>'<div class="'+cls+' '+kindClass(r.kind)+'" aria-hidden="true"><span>'+esc(r.name.charAt(0))+'</span></div>';
export function card(r){
 const photo=r.image?'<img loading="lazy" src="assets/'+r.image+'.webp" alt="">':art(r);
 return '<a class="card" href="#r/'+r.id+'">'+photo+'<div class="cardtxt"><div class="meta">'+icon('clock')+r.minutes+' мин · '+esc(r.kind)+'</div><h3>'+esc(r.name)+'</h3></div></a>';
}
function quick(){
 return '<form id="quick" class="quick"><input name="name" aria-label="Название продукта" placeholder="Молоко 2 л, 10 яиц, хлеб…" maxlength="100" required autocomplete="off" enterkeyhint="done"><button class="btn" aria-label="Добавить продукт">'+icon('plus')+'</button></form>';
}
function quickPicks(s){
 const have=new Set(items(s).filter(x=>!x.done).map(x=>norm(x.name)));
 const picks=['Молоко','Яйца','Хлеб','Бананы','Сыр','Помидоры','Курица','Кофе'].filter(x=>!have.has(norm(x))).slice(0,3);
 return picks.length?'<div class="chips">'+picks.map(x=>button('preset','+ '+x,'chip',attr('data-name',x))).join('')+'</div>':'<div class="chips"></div>';
}
// Рецепт дня меняется в полночь по местному времени.
const day=()=>Math.floor((Date.now()-new Date().getTimezoneOffset()*6e4)/864e5);
export function home(s){
 const pending=items(s).filter(x=>!x.done),n=book.length,d=day(),hero=book[d%n],more=[book[(d+5)%n],book[(d+11)%n]];
 const pic=hero.image?'<div class="hero-pic"><img src="assets/'+hero.image+'.webp" alt="'+esc(hero.name)+'"></div>':art(hero,'hero-pic hero-art');
 return '<section class="hero"><div class="hero-copy"><div class="eyebrow">Рецепт дня · '+hero.minutes+' мин</div><h1>'+esc(hero.name).replace(/(^|\s)([а-яёА-ЯЁ]{1,2})\s/g,'$1$2\u00a0')+'</h1><p>'+esc(hero.desc)+'</p><a class="btn" href="#r/'+hero.id+'">'+icon('book')+' Открыть рецепт</a></div>'+pic+'</section>'+
 '<div class="twocol"><section><div class="sectionhead"><h2>Список покупок</h2><a class="link" href="#list">Весь список'+(pending.length?' · '+pending.length:'')+'</a></div><div class="shopcard">'+quick()+quickPicks(s)+(pending.length?pending.slice(0,5).map(row).join(''):'<p class="small">Что взять в магазине? Можно сразу с количеством: «молоко 2 л».</p>')+'</div></section><section><div class="sectionhead"><h2>Что ещё приготовить</h2><a class="link" href="#recipes">Все рецепты</a></div><div class="cards smallcards">'+more.map(card).join('')+'</div></section></div>';
}
export function shopping(s){
 const list=items(s),pending=list.filter(x=>!x.done),done=list.filter(x=>x.done);
 const grouped=groups.map(g=>{const batch=pending.filter(x=>x.group===g);return batch.length?'<h3 class="group">'+g+'</h3>'+batch.map(row).join(''):''}).join('');
 return '<div class="wrap"><div class="pagetop"><div><h1>Список покупок</h1><p class="small">Купить · '+pending.length+'　 Куплено · '+done.length+'</p></div>'+button('sharelist',icon('share')+' Поделиться')+'</div><div class="shopcard">'+quick()+quickPicks(s)+grouped+(!list.length?'<p class="empty">Список пока пуст. Введите продукт — отдел подберётся сам — или добавьте ингредиенты из рецепта.</p>':'')+(done.length?'<div class="spread"><h3 class="group">Куплено</h3>'+button('cleardone','Убрать купленное','link')+'</div>'+done.map(row).join(''):'')+'</div></div>';
}
function filters(s){
 const present=new Set(recipes(s).map(r=>r.kind));
 return ['Все','Избранное','Мои',...kinds.filter(k=>present.has(k)),...[...present].filter(k=>!kinds.includes(k))];
}
export function library(s,view){
 return '<div class="pagetop"><h1>Книга рецептов</h1>'+button('newrecipe',icon('plus')+' Свой рецепт','btn')+'</div><input id="search" type="search" placeholder="Найти блюдо или ингредиент" aria-label="Поиск по рецептам" value="'+esc(view.query)+'"><div class="chips">'+filters(s).map(f=>button('filter',f,'chip '+(f===view.filter?'active':''),attr('data-name',f)+attr('aria-pressed',f===view.filter))).join('')+'</div><div id="results">'+results(s,view)+'</div>';
}
export function results(s,v){
 const q=norm(v.query),rs=recipes(s).filter(r=>(v.filter==='Все'||(v.filter==='Избранное'?faved(s,r.id):v.filter==='Мои'?r.id.startsWith('r-'):r.kind===v.filter))&&norm(r.name+' '+r.ingredients.map(i=>i.name).join(' ')).includes(q));
 return rs.length?'<div class="cards">'+rs.map(card).join('')+'</div>':'<p class="empty">'+(v.filter==='Избранное'&&!q?'Нажмите «В избранное» в рецепте, и он появится здесь.':'Рецептов по этому запросу пока нет.')+'</p>';
}
export const addLabel=n=>icon('bag')+' В список покупок'+(n?' · '+n:'');
export function detail(s,r,v){
 const fav=faved(s,r.id),mine=r.id.startsWith('r-');
 const inList=new Set(items(s).filter(x=>!x.done).map(x=>norm(x.name)));
 const part=r.ingredients.map((x,i)=>'<div class="item"><label><input type="checkbox" data-ingredient="'+i+'" '+(v.selected.has(i)?'checked':'')+'><span>'+esc(x.name)+(inList.has(norm(x.name))?' <em class="tag">в списке</em>':'')+'</span></label><span class="qty">'+qty({...x,qty:x.qty*v.portions/r.base})+'</span></div>').join('');
 const note=r.ingredients.some(pantry)?'<p class="small note">Соль, специи и масло в ложках не отмечены — обычно они есть дома.</p>':'';
 const steps=r.steps.map((t,i)=>{const on=v.doneSteps.has(i);return '<li class="'+(on?'done':'')+'">'+button('step',on?icon('check'):String(i+1),'stepnum',attr('data-i',i)+attr('aria-pressed',on)+attr('aria-label','Шаг '+(i+1)+(on?', выполнен':', отметить выполненным')))+'<span>'+stepHTML(t,i+1)+'</span></li>'}).join('');
 const wake=v.wake.supported?button('wake',icon('sun')+(v.wake.on()?' Экран не гаснет':' Не гасить экран'),'chip'+(v.wake.on()?' active':''),'aria-pressed="'+v.wake.on()+'"'):'';
 return '<a class="link back" href="#recipes">К книге рецептов</a><div class="pagetop"><div><div class="meta">'+icon('clock')+r.minutes+' мин · '+esc(r.kind)+'</div><h1>'+esc(r.name)+'</h1></div><div class="row">'+button('fav',icon('heart')+(fav?' В избранном':' В избранное'),'plain'+(fav?' faved':''),'aria-pressed="'+fav+'"')+(mine?button('editrecipe',icon('edit'),'icon','aria-label="Изменить рецепт"'):'')+'</div></div>'+(r.desc?'<p class="sub">'+esc(r.desc)+'</p>':'')+(r.image?'<img class="cover" src="assets/'+r.image+'.webp" alt="'+esc(r.name)+'">':'')+'<div class="detail"><section class="shopcard recipe-ingredients"><h2>Ингредиенты</h2><div class="spread"><span>Порции</span><div class="count">'+button('minus','−','','aria-label="Уменьшить порции" '+(v.portions<=1?'disabled':''))+'<strong>'+v.portions+'</strong>'+button('plus','+','','aria-label="Увеличить порции" '+(v.portions>=50?'disabled':''))+'</div></div>'+part+note+'<div class="actions">'+button('addings',addLabel(v.selected.size),'btn',v.selected.size?'':'disabled')+'</div></section><section><div class="spread cookhead"><h2>Как приготовить</h2>'+wake+'</div><p class="small hint">Нажмите на время в шаге — запустится таймер. Нажмите на номер — шаг отметится.</p><ol class="steps">'+steps+'</ol></section></div>';
}
export function itemForm(x){
 return '<form id="itemform" class="stack"><label>Продукт<input name="name" maxlength="100" value="'+esc(x.name)+'" required></label><div class="grid2"><label>Количество<input name="qty" type="number" step="any" min="0.001" max="999999" value="'+x.qty+'" required></label><label>Единица<select name="unit">'+opts(units,x.unit)+'</select></label></div><label>Отдел<select name="group">'+opts(groups,x.group)+'</select></label><div class="spread">'+button('delitem','Удалить','link')+'<button class="btn">Сохранить</button></div></form>';
}
export function ingredientRow(x={}){
 return '<div class="ingrow shopcard stack"><label>Продукт<input name="iname" maxlength="100" required value="'+esc(x.name)+'"></label><div class="grid2"><label>Количество<input name="iqty" type="number" step="any" min="0.001" max="999999" required value="'+esc(x.qty||1)+'"></label><label>Единица<select name="iunit">'+opts(units,x.unit)+'</select></label></div><label>Отдел<select name="igroup">'+opts(groups,x.group||'Другое')+'</select></label>'+button('rming','Убрать ингредиент','link')+'</div>';
}
export function recipeForm(r){
 const list=kinds.includes(r.kind)||!r.kind?kinds:[...kinds,r.kind];
 return '<form id="recipeform" class="stack"><label>Название блюда<input name="name" required maxlength="100" value="'+esc(r.name)+'"></label><label>Раздел<select name="kind">'+opts(list,r.kind||'Ужин')+'</select></label><div class="grid2"><label>Минуты<input type="number" min="1" max="1440" name="minutes" required value="'+(r.minutes||20)+'"></label><label>Порции<input type="number" min="1" max="50" name="base" required value="'+(r.base||2)+'"></label></div><label>Короткое описание<input name="desc" maxlength="200" placeholder="Необязательно" value="'+esc(r.desc)+'"></label><h3>Ингредиенты</h3><div id="ingrows" class="stack">'+(r.ingredients||[{}]).map(ingredientRow).join('')+'</div>'+button('moreing','Добавить ингредиент')+'<label>Шаги приготовления<textarea name="steps" required rows="5" placeholder="Каждый шаг с новой строки. Время вроде «10 минут» станет таймером.">'+esc((r.steps||[]).join('\n'))+'</textarea></label><div class="spread">'+(r.id?button('delrecipe','Удалить рецепт','link'):'<span></span>')+'<button class="btn">Сохранить рецепт</button></div></form>';
}
