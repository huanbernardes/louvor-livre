import test from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import {readFile} from 'node:fs/promises';
import {createEditorHandler as createBandHandler} from './test-editor-helper.js';

test('authorized shared mixes persist by song and track, survive reopening, and reject stale or invalid changes',async()=>{
 const song={id:'song',title:'Ensaio',artist:'Equipe',path:'',tag:'',version:'main',target:'G',capo:2,versions:{main:{key:'C',pre:'<b>C</b>\nEnsaio'}}};
 let database={format:1,users:[],churchHomeBandId:'church',bands:[{id:'church',revision:1,state:{format:3,songs:[song],plans:[],people:[]}}],media:[{id:'piano',songId:'song',bandId:'church',approved:true,file:'private/piano.audio',owner:'private-user',name:'Piano.wav'},{id:'foreign',songId:'song',bandId:'another',approved:true},{id:'pending',songId:'song',bandId:'church',approved:true,pending:true}]};
 const storage={load:async()=>structuredClone(database),transaction:async change=>{const next=structuredClone(database),value=await change(next);database=next;return {database:next,value}}};
 let handle=await createBandHandler({storage});
 const call=async(route,method='GET',body)=>{const r=await handle(new Request('https://louvor.test/api/band'+route,{method,headers:{origin:'https://louvor.test','content-type':'application/json'},body:body?JSON.stringify(body):undefined}));return {status:r.status,data:await r.json()}};
 const mix={volume:.35,mute:true,solo:false,monitorOnly:true,pan:-.4};
 const payload={trackId:'piano',mix,expectedRevision:0};
 assert.equal((await call('/open-songs/song/mix','PATCH',payload)).status,200);
 assert.deepEqual(database.media[0].sharedMix,mix);assert.equal(database.media[0].mixRevision,1);
 assert.equal((await call('/open-songs/song/mix','PATCH',payload)).status,409);
 assert.equal((await call('/open-songs/song/mix','PATCH',{...payload,expectedRevision:1,mix:{...mix,volume:.7,solo:true,mute:false}})).status,200);
 for(const bad of [{volume:2},{pan:-2},{mute:'true'},{owner:'fake'}])assert.equal((await call('/open-songs/song/mix','PATCH',{...payload,mix:{...mix,...bad}})).status,400);
 for(const trackId of ['foreign','pending','missing'])assert.equal((await call('/open-songs/song/mix','PATCH',{...payload,trackId})).status,404);
 assert.equal((await call('/open-songs/song/mix','PATCH',{output:'split',expectedRevision:0})).status,200);
 assert.equal((await call('/open-songs/song/mix','PATCH',{output:'stereo',expectedRevision:0})).status,409);
 handle=await createBandHandler({storage});
 const restored=await call('/church/home/studio/song');assert.equal(restored.status,200);
 assert.deepEqual(restored.data.records[0].sharedMix,{...mix,volume:.7,solo:true,mute:false});assert.equal(restored.data.records[0].mixRevision,2);
 assert.equal(restored.data.song.studio.mixOutput,'split');assert.equal(restored.data.song.studio.outputRevision,1);
 assert.equal(restored.data.song.target,'G');assert.equal(restored.data.song.capo,2);assert.deepEqual(restored.data.song.versions,song.versions);
 assert.equal(restored.data.records[0].file,undefined);assert.equal(restored.data.records[0].owner,undefined);assert.equal(database.users.length,1);
});

test('consecutive slider and button saves use the latest acknowledged revision in order',async()=>{
 const calls=[],state={id:'track',mixRevision:0};let release;
 const env=vm.createContext({bandApi:async(route,{body})=>{calls.push({route,body});if(calls.length===1)await new Promise(r=>release=r);return {revision:body.expectedRevision+1}}});
 vm.runInContext(await readFile(new URL('./studio.js',import.meta.url),'utf8'),env);
 const persist=vm.runInContext('persistSharedMix',env),first=persist('song',state,{trackId:'track',mix:{volume:.4}}),second=persist('song',state,{trackId:'track',mix:{volume:.6}});
 await new Promise(r=>setImmediate(r));assert.equal(calls.length,1);release();await Promise.all([first,second]);
 assert.deepEqual(calls.map(c=>c.body.expectedRevision),[0,1]);assert.equal(state.mixRevision,2);
});
