import test from 'node:test';
import assert from 'node:assert/strict';
import {createEditorHandler as createBandHandler} from './test-editor-helper.js';

async function fixture(){
 const song=id=>({id,title:'Canção '+id,artist:'Equipe',path:'',tag:'',version:'main',target:'G',capo:2,versions:{main:{key:'C',pre:'<b>C</b>\nCanto de exemplo',bandNotes:[{id:'note',label:'Verso',occurrence:1,text:'orientação privada'}]},simple:{key:'C',pre:'<b>C</b>\nSimples'}},studio:{sections:[]}});
 const a=song('a'),b=song('b'),plan={id:'p',title:'Culto',date:'2026-12-20',time:'19:00',type:'Culto',notes:'orientação privada',team:[],items:[{id:'one',songId:'a',version:'main',key:'G',note:'entrada privada'},{id:'two',songId:'b',version:'main',key:'G',note:''}]};
 let database={format:1,users:[],churchHomeBandId:'church',bands:[{id:'church',revision:1,state:{format:3,songs:[a,b],plans:[plan],people:[]},songHistory:[{savedAt:'2026-12-01T12:00:00.000Z',song:{...structuredClone(a),title:'Canção antiga',target:'D',capo:0}}]},{id:'foreign',state:{format:3,songs:[song('foreign')],plans:[],people:[]}}],media:[{id:'piano',bandId:'church',songId:'a',name:'Piano.wav',file:'private/object',owner:'private-owner',approved:true},{id:'click',bandId:'church',songId:'a',name:'Click.wav',file:'private/click',approved:true},{id:'foreign-track',bandId:'foreign',songId:'foreign',name:'Other',approved:true}]};
 const storage={load:async()=>structuredClone(database),transaction:async fn=>{const next=structuredClone(database),value=await fn(next);database=next;return {database:next,value}}};
 const handler=await createBandHandler({storage});
 const call=async(route,method='GET',body)=>{const response=await handler(new Request('https://louvor.test/api/band'+route,{method,headers:{origin:'https://louvor.test','content-type':'application/json'},body:body?JSON.stringify(body):undefined}));return {status:response.status,data:await response.json()}};
 return {call,get db(){return database},change:fn=>fn(database)};
}
test('song history includes legacy charts, protects private fields, detects stale restores and supports undo',async()=>{
 const f=await fixture(),{call}=f,base='/open-history/songs/a',before=structuredClone(f.db.bands[0].state.songs[0]);
 const initial=await call(base);assert.equal(initial.status,200);assert.equal(initial.data.versions.length,1);assert.equal(JSON.stringify(initial.data).includes('orientação privada'),false);
 const legacy=await call(base+'/'+initial.data.versions[0].id);assert.equal(legacy.data.version.snapshot.title,'Canção antiga');assert.equal(legacy.data.version.snapshot.versions.main.chart,'C\nCanto de exemplo');
 assert.equal((await call('/open-songs/a/tone','PATCH',{tone:'A',expectedTone:'G'})).status,200);
 const listed=await call(base);assert.equal(listed.data.versions.length,2);
 assert.equal((await call('/open-songs/a/capo','PATCH',{capo:4,expectedCapo:2})).status,200);
 const unchanged=structuredClone(f.db);assert.equal((await call(base+'/restore','POST',{revision:listed.data.revision,versionId:listed.data.versions[0].id})).status,409);assert.deepEqual(f.db,unchanged);
 const fresh=await call(base),edited=structuredClone(f.db.bands[0].state.songs[0]);
 assert.equal((await call(base+'/restore','POST',{revision:fresh.data.revision,versionId:initial.data.versions[0].id})).status,200);
 const restored=f.db.bands[0].state.songs[0];assert.equal(restored.title,'Canção antiga');assert.equal(restored.target,'D');assert.equal(restored.capo,0);assert.deepEqual(restored.studio,before.studio);assert.deepEqual(restored.versions.main.bandNotes,before.versions.main.bandNotes);
 const undo=await call(base),entry=undo.data.versions.find(v=>v.label==='Antes da restauração');
 assert.equal((await call(base+'/restore','POST',{revision:undo.data.revision,versionId:entry.id})).status,200);assert.deepEqual(f.db.bands[0].state.songs[0],edited);assert.equal(f.db.users.length,1);
});
test('repertoire restoration preserves internal notes and repeated items; missing songs roll back everything',async()=>{
 const f=await fixture(),{call}=f,base='/open-history/plans/p',original=structuredClone(f.db.bands[0].state.plans[0]);
 const plan=(await call('/open-plans/p')).data.plan;assert.equal((await call('/open-plans/p','PATCH',{...plan,title:'Ensaio',items:[plan.items[1],plan.items[0],{songId:'a'}]})).status,200);
 const listed=(await call(base)).data;assert.equal(listed.current.items.length,3);assert.equal(JSON.stringify(listed).includes('privada'),false);
 const version=listed.versions[0].id,preview=(await call(base+'/'+version)).data.version.snapshot;assert.deepEqual(preview.items.map(i=>i.songId),['a','b']);assert.equal(JSON.stringify(preview).includes('privada'),false);
 assert.equal((await call(base+'/restore','POST',{revision:listed.revision,versionId:version})).status,200);assert.deepEqual(f.db.bands[0].state.plans[0],original);
 const current=(await call(base)).data;f.change(db=>db.bands[0].state.songs.pop());const expected=structuredClone(f.db);
 assert.equal((await call(base+'/restore','POST',{revision:current.revision,versionId:current.versions[0].id})).status,409);assert.deepEqual(f.db,expected);
});
test('mix history restores all controls and output, preserves audio and rejects pending stale track writes',async()=>{
 const f=await fixture(),{call}=f,base='/open-history/mixes/a',mix={volume:.25,pan:-.5,mute:true,solo:true,monitorOnly:true};
 assert.equal((await call('/open-songs/a/mix','PATCH',{trackId:'piano',expectedRevision:0,mix})).status,200);
 assert.equal((await call('/open-songs/a/mix','PATCH',{output:'split',expectedRevision:0})).status,200);
 const listed=(await call(base)).data;assert.equal(listed.versions.length,2);assert.equal(JSON.stringify(listed).includes('private'),false);
 const baseline=listed.versions.at(-1),preview=(await call(base+'/'+baseline.id)).data.version.snapshot;assert.equal(preview.tracks.find(t=>t.id==='click').mix.monitorOnly,true);
 f.change(db=>db.media.push({id:'new',bandId:'church',songId:'a',name:'New.wav',approved:true,sharedMix:{...mix,volume:.6}}));
 assert.equal((await call(base+'/restore','POST',{revision:listed.revision,versionId:baseline.id})).status,409);
 const fresh=(await call(base)).data;assert.equal((await call(base+'/restore','POST',{revision:fresh.revision,versionId:baseline.id})).status,200);
 const track=f.db.media.find(m=>m.id==='piano');assert.deepEqual(track.sharedMix,{volume:.8,pan:0,mute:false,solo:false,monitorOnly:false});assert.equal(track.file,'private/object');assert.equal(track.owner,'private-owner');assert.equal(f.db.media.find(m=>m.id==='new').sharedMix.volume,.6);assert.equal(f.db.bands[0].state.songs[0].studio.mixOutput,'stereo');
 assert.equal((await call('/open-songs/a/mix','PATCH',{trackId:'piano',expectedRevision:1,mix})).status,409);
 const missing=(await call(base)).data;f.change(db=>db.media.find(m=>m.id==='click').approved=false);const before=structuredClone(f.db);
 const revision=(await call(base)).data.revision;assert.equal((await call(base+'/restore','POST',{revision,versionId:missing.versions[0].id})).status,409);assert.deepEqual(f.db,before);
});
test('history is scoped to each item, keeps twenty versions and serializes competing restores',async()=>{
 const f=await fixture(),{call}=f;
 assert.equal((await call('/open-history/songs/foreign')).status,404);assert.equal((await call('/open-history/unknown/a')).status,404);
 for(let i=0;i<23;i++)assert.equal((await call('/open-songs/a/tone','PATCH',{tone:i%2?'D':'E'})).status,200);
 const a=(await call('/open-history/songs/a')).data;assert.equal(a.versions.length,20);assert.equal((await call('/open-history/songs/b')).data.versions.length,0);
 const payload={revision:a.revision,versionId:a.versions[0].id};const responses=await Promise.all([call('/open-history/songs/a/restore','POST',payload),call('/open-history/songs/a/restore','POST',payload)]);assert.deepEqual(responses.map(r=>r.status).sort(),[200,409]);
 assert.equal((await call('/open-history/songs/b/restore','POST',payload)).status,409);assert.equal((await call('/open-history/songs/a/restore','POST',{})).status,400);
});
