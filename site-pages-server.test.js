import test from 'node:test';
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {createBandHandler} from './band-server.js';

test('only church administrators can manage pages and visitors can only read published content',async()=>{
 const tokens={owner:'a'.repeat(48),member:'b'.repeat(48),other:'c'.repeat(48)};
 const sessions=Object.fromEntries(Object.entries(tokens).map(([userId,token])=>[
  createHash('sha256').update(token).digest('hex'),{userId,expires:Date.now()+3600000}
 ]));
 const church={id:'church',leader:'owner'},other={id:'other-band',leader:'other'};
 let database={format:1,churchHomeBandId:church.id,bands:[church,other],media:[],sessions,
  users:[{id:'owner',bandId:church.id},{id:'member',bandId:church.id},{id:'other',bandId:other.id}]};
 const storage={load:async()=>structuredClone(database),transaction:async mutate=>{
  const next=structuredClone(database),value=await mutate(next);database=next;
  return {database:next,value};
 }};
 const handler=await createBandHandler({storage});
 const call=(path,method='GET',actor,value)=>handler(new Request('https://louvor.test/api/band/site-pages'+path,{
  method,headers:{origin:'https://louvor.test',...(actor?{cookie:'louvor_session='+tokens[actor]}:{})},
  body:value===undefined?undefined:JSON.stringify(value)
 }));
 const fields={title:'Avisos de ensaio',content:'Texto para ensaio.',published:false};
 const navigation=(method='GET',actor,value,route='')=>handler(new Request('https://louvor.test/api/band/site-navigation'+route,{
  method,headers:{origin:'https://louvor.test',...(actor?{cookie:'louvor_session='+tokens[actor]}:{})},
  body:value===undefined?undefined:JSON.stringify(value)
 }));
 const defaultBar=await (await navigation()).json();
 assert.deepEqual(defaultBar.items.map(item=>item.id),['inicio','cultos','buscar','estudio','conta']);
 assert.equal(defaultBar.revision,0);
 assert.equal((await call('/manage')).status,401);
 assert.equal((await navigation('GET',undefined,undefined,'/manage')).status,401);
 for(const actor of ['member','other']){
  assert.equal((await call('/manage','GET',actor)).status,403);
  assert.equal((await call('','POST',actor,fields)).status,403);
  assert.equal((await navigation('PUT',actor,{ids:['conta'],revision:0})).status,403);
  assert.equal((await navigation('GET',actor,undefined,'/manage')).status,403);
 }
 const created=await call('','POST','owner',fields);
 assert.equal(created.status,201);
 const draft=await created.json(),route='/'+draft.slug;
 const pageId='paginas/'+draft.slug;
 assert.equal((await navigation('PUT','owner',{ids:[pageId],revision:0})).status,409);
 assert.equal((await navigation('PUT','owner',{ids:['buscar','buscar'],revision:0})).status,400);
 assert.deepEqual((await (await call('')).json()).pages,[]);
 assert.equal((await call(route)).status,404);
 const published=await (await call(route,'PUT','owner',{...draft,title:'Orientações',published:true})).json();
 assert.equal(published.slug,draft.slug);
 assert.equal((await (await call(route)).json()).content,fields.content);
 assert.deepEqual((await (await call('')).json()).pages,[{slug:draft.slug,title:'Orientações'}]);
 const ids=[pageId,'buscar','conta'];
 const bar=await (await navigation('PUT','owner',{ids,revision:0})).json();
 assert.deepEqual(bar.items.map(item=>item.id),ids);
 assert.equal(bar.items[0].label,'Orientações');
 assert.deepEqual(await (await navigation()).json(),bar);
 assert.equal((await navigation('PUT','owner',{ids:['inicio'],revision:0})).status,409);
 const appearance=[{id:pageId,label:'Guia',icon:'book'},{id:'buscar',label:'  Cifras  ',icon:'music'}];
 for(const invalid of [{...appearance[0],icon:'__proto__'},{...appearance[0],label:'X'.repeat(33)}]){
  assert.equal((await navigation('PUT','owner',{ids,revision:bar.revision,appearance:[invalid]})).status,400);
 }
 const decorated=await (await navigation('PUT','owner',{ids,revision:bar.revision,appearance})).json();
 assert.deepEqual(decorated.items.map(({id,label,icon})=>[id,label,icon]),[
  [pageId,'Guia','book'],['buscar','Cifras','music'],['conta','Conta','account']
 ]);
 assert.equal((await (await call(route)).json()).title,'Orientações');
 const hiddenShortcut=await (await navigation('PUT','owner',{ids:ids.slice(1),revision:decorated.revision})).json();
 assert.deepEqual(hiddenShortcut.items.map(item=>item.id),ids.slice(1));
 const managed=await (await navigation('GET','owner',undefined,'/manage')).json();
 assert.equal(managed.appearance.find(item=>item.id===pageId).label,'Guia');
 const restored=await (await navigation('PUT','owner',{ids,revision:managed.revision})).json();
 assert.equal(restored.items[0].icon,'book');
 const reset=await (await navigation('PUT','owner',{
  ids,revision:restored.revision,appearance:[appearance[0],{id:'buscar',label:'',icon:''}]
 })).json();
 assert.deepEqual(reset.items.slice(1).map(item=>item.label),['Buscar','Conta']);
 assert.equal((await call(route,'DELETE','member',{revision:published.revision})).status,403);
 assert.equal((await call(route,'DELETE','owner',{revision:draft.revision})).status,409);
 const hidden=await (await call(route,'PUT','owner',{...published,published:false})).json();
 const remaining=await (await navigation()).json();
 assert.deepEqual(remaining.items.map(item=>item.id),['buscar','conta']);
 assert.equal(remaining.revision,reset.revision+1);
 assert.equal((await call(route)).status,404);
 assert.equal((await (await call('/manage','GET','owner')).json()).pages[0].content,fields.content);
 assert.equal((await call(route,'DELETE','owner',{revision:hidden.revision})).status,200);
 assert.deepEqual((await (await call('/manage','GET','owner')).json()).pages,[]);
 const finalBar=await (await navigation()).json();
 assert.deepEqual(finalBar.items,remaining.items);
 assert.equal(finalBar.revision,remaining.revision+1);
 assert.deepEqual((await (await navigation('GET','owner',undefined,'/manage')).json()).appearance,[]);
});
