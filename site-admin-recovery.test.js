import test from 'node:test';
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {createBandHandler} from './band-server.js';

test('deleted pages go to trash, navigation changes can be undone and site backup round-trips',async()=>{
 const tokens={owner:'a'.repeat(48),member:'b'.repeat(48)};
 const sessions=Object.fromEntries(Object.entries(tokens).map(([userId,token])=>[
  createHash('sha256').update(token).digest('hex'),{userId,expires:Date.now()+3600000}
 ]));
 const church={id:'church',leader:'owner'};
 let database={format:1,churchHomeBandId:church.id,bands:[church],media:[],sessions,
  users:[{id:'owner',bandId:church.id},{id:'member',bandId:church.id}]};
 const storage={load:async()=>structuredClone(database),transaction:async mutate=>{
  const next=structuredClone(database),value=await mutate(next);database=next;
  return {database:next,value};
 }};
 const handler=await createBandHandler({storage});
 const call=(path,method='GET',actor='owner',value)=>handler(new Request('https://louvor.test/api/band'+path,{
  method,headers:{origin:'https://louvor.test',...(actor?{cookie:'louvor_session='+tokens[actor]}:{})},
  body:value===undefined?undefined:JSON.stringify(value)
 }));

 const created=await (await call('/site-pages','POST','owner',
  {title:'Avisos',content:'# Ensaio\n- **Sábado** às 18h',published:true})).json();
 assert.equal(created.slug,'avisos');

 const bar=await (await call('/site-navigation','PUT','owner',
  {ids:['paginas/avisos','buscar','conta'],revision:0})).json();
 assert.equal(bar.revision,1);
 assert.equal((await (await call('/site-navigation/manage')).json()).canUndo,true);
 assert.equal((await call('/site-navigation/undo','POST','member',{})).status,403);
 const undone=await (await call('/site-navigation/undo','POST','owner',{})).json();
 assert.deepEqual(undone.items.map(item=>item.id),['inicio','cultos','buscar','estudio','conta']);
 assert.equal((await call('/site-navigation/undo','POST','owner',{})).status,409);

 const backup=await (await call('/site-pages/export')).json();
 assert.equal(backup.format,'louvor-site-backup');
 assert.equal(backup.pages[0].slug,'avisos');
 assert.equal((await call('/site-pages/export','GET','member')).status,403);
 assert.equal((await call('/site-pages/import','POST','owner',{format:'outro'})).status,400);

 const deleted=await (await call('/site-pages/avisos','DELETE','owner',{revision:created.revision})).json();
 assert.equal(deleted.trashed,true);
 assert.equal((await call('/site-pages/avisos','GET',null)).status,404);
 const managed=await (await call('/site-pages/manage')).json();
 assert.deepEqual(managed.pages,[]);
 assert.equal(managed.trash[0].slug,'avisos');

 const restored=await (await call('/site-pages/restore','POST','owner',{slug:'avisos'})).json();
 assert.equal(restored.published,false);
 assert.equal((await call('/site-pages/restore','POST','owner',{slug:'avisos'})).status,404);

 await call('/site-pages/avisos','DELETE','owner',{revision:restored.revision});
 assert.equal((await call('/site-pages/trash','DELETE','member',{slug:'avisos'})).status,403);
 assert.equal((await call('/site-pages/trash','DELETE','owner',{slug:'avisos'})).status,200);
 assert.deepEqual((await (await call('/site-pages/manage')).json()).trash,[]);

 const imported=await (await call('/site-pages/import','POST','owner',backup)).json();
 assert.equal(imported.pages,1);
 const live=await (await call('/site-pages/avisos','GET',null)).json();
 assert.equal(live.title,'Avisos');
 const importedBar=await (await call('/site-navigation','GET',null)).json();
 assert.deepEqual(importedBar.items.map(item=>item.id),['inicio','cultos','buscar','estudio','conta']);
});
