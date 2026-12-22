import test from 'node:test';
import assert from 'node:assert/strict';
import {createEditorHandler as createBandHandler} from './test-editor-helper.js';

test('authorized multitrack uploads publish once and cannot modify existing songs',async()=>{
 const original={id:'existing',title:'Preservada',artist:'Equipe',tag:'',path:'',version:'main',target:'C',versions:{main:{key:'C',pre:'C'}}};
 let database={format:1,users:[],churchHomeBandId:'church',bands:[{id:'church',state:{format:3,songs:[original],plans:[],people:[]},revision:1}],media:[]};
 const bytes=new Map(),signed=[],removed=[];
 const storage={maximumAudioBytes:50000000,load:async()=>database,transaction:async change=>{const next=structuredClone(database),value=await change(next);database=next;return {database:next,value}},signUpload:async file=>{signed.push(file);return 'https://storage.test/'+file},stat:async file=>bytes.has(file)?{size:bytes.get(file)}:null,remove:async file=>removed.push(file)};
 const handler=await createBandHandler({storage});
 async function call(route,body,method='POST'){
  const r=await handler(new Request('https://louvor.test/api/band'+route,{method,headers:{origin:'https://louvor.test','content-type':'application/json','x-client-ip':'test'},body:method==='GET'?undefined:JSON.stringify(body)}));return {status:r.status,body:await r.json()};
 }
 const song={...structuredClone(original),id:'existing',title:'Nova',studio:{sections:[],package:{sourceName:'test.zip',playback:'stream',timeSignature:'4/4',tracks:[{id:'client-track',name:'Piano.wav',role:'instrument',bytes:12}]}}};
 const start=await call('/open-import/start',{song});assert.equal(start.status,200);assert.notEqual(start.body.song.id,'existing');assert.equal(database.bands[0].state.songs.length,1);
 assert.equal((await call('/open-import/finish',{ticket:'bad',song})).status,403);
 const final=start.body.song;final.studio.package.tracks[0].duration=1;
 const payload={ticket:start.body.ticket,song:final};
 assert.equal((await call('/open-import/finish',payload)).status,409);
 bytes.set(signed[0],12);
 assert.equal((await call('/open-import/finish',{...payload,song:{...final,id:'existing'}})).status,400);
 assert.equal((await call('/open-import/finish',payload)).status,200);
 assert.equal(database.users.length,1);assert.deepEqual(database.bands[0].state.songs[0],original);assert.equal(database.bands[0].state.songs.length,2);
 assert.equal(database.catalog.length,1);assert.equal(signed.length,1);
 assert.equal((await call('/church/home',null,'GET')).body.songs.length,2);
 assert.equal((await call('/open-import/finish',payload)).status,403);
 assert.equal((await call('/state',{},'PUT')).status,400);
 assert.equal((await call('/open-import/start',{song})).status,409);const second=await call('/open-import/start',{song:{...song,title:'Outro pacote'}});const ticket=second.body.ticket;
 assert.equal((await call('/open-import/cancel',{ticket})).status,200);assert.equal(removed.length,1);
 assert.equal(database.bands[0].state.songs.length,2);assert.equal(database.media.length,1);
});
