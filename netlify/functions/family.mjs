import {getStore} from '@netlify/blobs';
import {valid} from '../../public/model.js';
export async function handle(request,store){
 const json=(data,status=200)=>Response.json(data,{status,headers:{'Cache-Control':'no-store','X-Content-Type-Options':'nosniff'}});
 const token=/^Bearer ([a-f0-9]{64})$/.exec(request.headers.get('Authorization')||'')?.[1];
 if(!token)return json({error:'Нужна ссылка-приглашение.'},401);
 if(request.method==='GET'){
  const entry=await store.getWithMetadata(token,{type:'json'});
  return entry?json({state:entry.data,etag:entry.etag}):json({error:'Кухня по этой ссылке не найдена.'},404);
 }
 if(request.method!=='PUT')return json({error:'Метод недоступен.'},405);
 const raw=await request.text();if(raw.length>1500000)return json({error:'Достигнут лимит размера кухни.'},413);
 let data;try{data=JSON.parse(raw)}catch{return json({error:'Некорректный JSON.'},400)}
 if(!valid(data?.state)||!(data.etag===null||typeof data.etag==='string'&&data.etag.length>0&&data.etag.length<256))return json({error:'Некорректные данные.'},400);
 const precondition=data.etag===null?{onlyIfNew:true}:{onlyIfMatch:data.etag};
 const result=await store.set(token,JSON.stringify(data.state),precondition);
 return result.modified?json({etag:result.etag}):json({error:'Список уже обновился.'},409);
}
export default async request=>handle(request,getStore({name:'family-kitchens-v1',consistency:'strong'}));
