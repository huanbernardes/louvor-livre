import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {IDBFactory} from 'fake-indexeddb';
const source=await readFile(new URL('studio.js',import.meta.url),'utf8');
function fixture(session=null){const calls=[];return {calls,core:new Function('indexedDB','bandApi','bandSession',source+';return {studioMayRemove,studioDeleteTrack,localAudio,setSession:s=>bandSession=s};')(new IDBFactory(),async(...args)=>calls.push(args),session)}}
test('remover uma faixa local preserva as outras e o arquivo original fornecido',async()=>{
 const {core}=fixture(),original=new Blob(['audio original']);await core.localAudio('readwrite',s=>s.put({id:'teclas-demo',songId:'song',blob:original}));await core.localAudio('readwrite',s=>s.put({id:'keep',songId:'song',blob:original}));await core.studioDeleteTrack({id:'teclas-demo'});const records=await core.localAudio('readonly',s=>s.getAll());assert.deepEqual(records.map(r=>r.id),['keep']);assert.equal(await records[0].blob.text(),'audio original');assert.equal(await original.text(),'audio original');
});
test('remoção respeita líder, autor, offline e troca de conta',async()=>{
 const member={role:'member',user:{id:'member'}},leader={role:'leader',user:{id:'leader'}},record={id:'track',owner:'other'};const {core,calls}=fixture(member);assert.equal(core.studioMayRemove(record,member),false);assert.equal(core.studioMayRemove({...record,owner:'member'},member),true);assert.equal(core.studioMayRemove(record,leader),true);assert.equal(core.studioMayRemove(record,{...leader,offline:true}),false);
 await assert.rejects(core.studioDeleteTrack(record),/Somente/);assert.equal(calls.length,0);core.setSession(leader);await assert.rejects(core.studioDeleteTrack(record,member),/conta mudou/);await core.studioDeleteTrack(record,leader);assert.deepEqual(calls,[['/media/track',{method:'DELETE'}]]);
});
test('falha da API de remoção é propagada, sem simular sucesso',async()=>{
 const session={role:'leader',user:{id:'leader'}},core=new Function('bandApi','bandSession',source+';return {studioDeleteTrack};')(async()=>{throw Error('Falha do servidor')},session);await assert.rejects(core.studioDeleteTrack({id:'track'}),/Falha do servidor/);
});
test('guias salvas continuam validadas e audíveis sem exigir editor ou alterar dados',()=>{
 const song={id:'song',studio:{sections:[],guide:{renderId:'guide'}}},before=JSON.stringify(song);let valid=false,paused=0;
 const core=new Function('music','$','voiceGuideState',source+';return {refreshSavedStudioGuide};')(()=>song,()=>null,()=>({valid}));
 const mixer={tracks:[{id:'audio',buffer:{duration:5}},{id:'guide',buffer:{duration:8}}],playing:true,offset:7,loop:{start:0,end:8},pause(){paused++;this.playing=false},mix(){}},session={mixer,records:[{id:'audio'},{id:'guide',purpose:'guide-render'}],mediaRecords:[]};
 core.refreshSavedStudioGuide(song,session);assert.equal(paused,1);assert.equal(mixer.tracks[1].unavailable,true);assert.equal(mixer.duration,5);assert.equal(mixer.loop,null);valid=true;core.refreshSavedStudioGuide(song,session);assert.equal(mixer.tracks[1].unavailable,false);assert.equal(mixer.duration,8);assert.equal(JSON.stringify(song),before);
});
