import test from 'node:test';
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {createBandHandler} from './band-server.js';

const song=(id,title,extra={})=>({
 id,title,artist:'Artista',tag:'',path:'',version:'main',target:'C',capo:0,
 versions:{main:{key:'C',pre:'<p>[C]Letra</p>'}},...extra
});

test('only church administrators can categorize songs in bulk',async()=>{
 const tokens={owner:'a'.repeat(48),member:'b'.repeat(48),other:'c'.repeat(48)};
 const sessions=Object.fromEntries(Object.entries(tokens).map(([userId,token])=>[
  createHash('sha256').update(token).digest('hex'),{userId,expires:Date.now()+3600000}
 ]));
 const church={id:'church',leader:'owner',revision:7,state:{songs:[
  song('a','Canção A'),
  song('b','Canção B',{tag:'louvor'}),
  song('c','Canção C',{category:'Adoração'})
 ],plans:[],people:[]}};
 const other={id:'other-band',leader:'other',state:{songs:[],plans:[],people:[]}};
 let database={format:1,churchHomeBandId:church.id,bands:[church,other],media:[],sessions,
  users:[{id:'owner',bandId:church.id},{id:'member',bandId:church.id},{id:'other',bandId:other.id}]};
 const storage={load:async()=>structuredClone(database),transaction:async mutate=>{
  const next=structuredClone(database),value=await mutate(next);database=next;
  return {database:next,value};
 }};
 const handler=await createBandHandler({storage});
 const call=(method='GET',actor,value)=>handler(new Request('https://louvor.test/api/band/song-categories',{
  method,headers:{origin:'https://louvor.test',...(actor?{cookie:'louvor_session='+tokens[actor]}:{})},
  body:value===undefined?undefined:JSON.stringify(value)
 }));

 assert.equal((await call()).status,401);
 for(const actor of ['member','other']){
  assert.equal((await call('GET',actor)).status,403);
  assert.equal((await call('PUT',actor,{category:'Louvor',ids:['a']})).status,403);
 }

 const listed=await (await call('GET','owner')).json();
 assert.deepEqual(listed.counts,{total:3,louvor:1,adoracao:1,semCategoria:1});
 assert.equal(listed.songs.find(item=>item.id==='b').category,'Louvor');

 for(const invalid of [
  {category:'Celebração',ids:['a']},
  {category:'Louvor',ids:[]},
  {category:'Louvor',ids:['a','a']},
  {category:'Louvor',ids:['a b']}
 ])assert.equal((await call('PUT','owner',invalid)).status,400);
 assert.equal((await call('PUT','owner',{category:'Louvor',ids:['missing']})).status,409);
 assert.equal((await call('DELETE','owner')).status,405);

 const applied=await (await call('PUT','owner',{category:'Adoração',ids:['a','c']})).json();
 assert.equal(applied.updated,1);
 assert.equal(applied.unchanged,1);
 assert.deepEqual(applied.counts,{total:3,louvor:1,adoracao:2,semCategoria:0});
 const stored=database.bands[0];
 assert.equal(stored.revision,8);
 assert.equal(stored.state.songs.find(item=>item.id==='a').category,'Adoração');
 assert.equal(stored.recoveryHistory.length,1);
 assert.equal(stored.recoveryHistory[0].entityId,'a');
 assert.equal(stored.recoveryHistory[0].snapshot.category,'');

 const removed=await (await call('PUT','owner',{category:'',ids:['b']})).json();
 assert.equal(removed.updated,1);
 assert.equal(removed.songs.find(item=>item.id==='b').category,'');
 assert.equal(database.bands[0].state.songs.find(item=>item.id==='b').category,'');

 const noop=await (await call('PUT','owner',{category:'',ids:['b']})).json();
 assert.equal(noop.updated,0);
 assert.equal(database.bands[0].revision,9);
});
