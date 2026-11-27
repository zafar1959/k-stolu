import {groups,units} from './recipes.js';
export const empty = () => ({version:1, rows:{}});
const text = (value,max) => typeof value === 'string' && value.trim().length > 0 && value.length <= max;
const number = (v,max) => Number.isFinite(v) && v > 0 && v <= max;
const ingredient = x => x && text(x.name,100) && number(x.qty,999999) && units.includes(x.unit) && groups.includes(x.group);
const idPattern = /^(i|r|f)-[a-zA-Z0-9-]{1,70}$/;
export function valid(s) {
 if(!s || s.version!==1 || !s.rows || typeof s.rows!=='object' || Array.isArray(s.rows) || Object.keys(s.rows).length>12000) return false;
 return Object.entries(s.rows).every(([id,row])=>{
  if(!idPattern.test(id) || !row || !Number.isSafeInteger(row.n) || row.n<1 || row.n>1e14 || !text(row.actor,64)) return false;
  const v=row.value;
  if(v===null) return true;
  if(id.startsWith('i-')) return ingredient(v) && typeof v.done==='boolean';
  if(id.startsWith('f-')) return typeof v==='boolean';
  return v && v.id===id && text(v.name,100) && text(v.kind,40) && (v.desc===undefined || (typeof v.desc==='string' && v.desc.length<=200)) && number(v.minutes,1440) && number(v.base,50) && !v.image && Array.isArray(v.ingredients) && v.ingredients.length>0 && v.ingredients.length<=100 && v.ingredients.every(ingredient) && Array.isArray(v.steps) && v.steps.length>0 && v.steps.length<=100 && v.steps.every(x=>text(x,1500));
 });
}
export function merge(a,b){
 const rows={...a.rows};
 for(const [id,r] of Object.entries(b.rows)){
  const old=rows[id];
  if(!old || r.n>old.n || (r.n===old.n && r.actor>old.actor)) rows[id]=r;
 }
 return {version:1,rows};
}
export function write(s,changes,actor){
 const n=Object.values(s.rows).reduce((max,r)=>Math.max(max,r.n),0)+1;
 const patch=empty();
 for(const [id,value] of changes) patch.rows[id]={n,actor,value};
 return merge(s,patch);
}
export function entries(s,prefix){
 return Object.entries(s.rows).filter(([id,row])=>id.startsWith(prefix+'-') && row.value!==null).map(([id,row])=>({...row.value,id}));
}
