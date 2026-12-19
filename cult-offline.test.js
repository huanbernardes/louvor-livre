import test from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import {readFileSync} from 'node:fs';
import {IDBFactory} from 'fake-indexeddb';
const source=readFileSync(new URL('./cult-offline.js',import.meta.url),'utf8');
function fixture(){
 const plan={id:'p',title:'Culto',revision:'one',items:[{id:'first',songId:'a'},{id:'second',songId:'b'},{id:'repeat',songId:'a'}]};
 const song=id=>({id,title:id,target:'D',capo:3,studio:{mixOutput:'split',outputRevision:2},versions:{main:{key:'C',pre:'<b>C</b>\nExemplo'}}});
 const studios=new Map(['a','b'].map(id=>[id,{song:song(id),guideValid:false,records:id==='a'?[{id:'track',size:3,mixRevision:4,sharedMix:{volume:.3,mute:true,solo:true,pan:-.5,monitorOnly:true}}]:[],songs:[{id:'a'},{id:'b'},{id:'foreign'}]}]));
 const readers=new Map(['a','b'].map(id=>[id,{id,title:id,key:'C',target:'D',capo:3,chart:'C\nExemplo',tracks:id==='a'?[{hash:'track',size:3}]:[]} ]));
 const choices=['a','b','foreign'].map(id=>({id,title:id,materials:{chart:{ready:true}}})),controller=new AbortController();
 let offline=false,status=200,shell=true,audio=true;
 const context=vm.createContext({indexedDB:new IDBFactory(),DOMException,Date,TypeError,Error,navigator:{onLine:true},
  offlineEnsureShell:async()=>{if(!shell)throw Error('Falha na página offline')},cultAudioCache:{read:async()=>audio?new Blob(['abc']):null},
  fetch:async url=>{if(offline)throw new TypeError('Network unavailable');if(status!==200)return Response.json({error:'Revogado'},{status});const route=url.replace('/api/band','');const value=route.startsWith('/open-plans/')?{plan,songs:choices}:route.includes('/studio/')?studios.get(route.split('/').pop()):readers.get(route.split('/').pop());return Response.json(value);}
 });
 const api=vm.runInContext(source+'\n({cultOffline,cultRead})',context);
 return {plan,studios,readers,context,controller,...api,prepare:()=>api.cultOffline.prepare(plan,structuredClone(studios),controller.signal),setOffline:value=>offline=value,setStatus:value=>status=value,setShell:value=>shell=value,setAudio:value=>audio=value};
}
test('anonymous snapshot retains sequence, charts, tone, capo and full mix, without an account or foreign songs',async()=>{
 const f=fixture();await f.prepare();f.setOffline(true);
 const plans=await f.cultRead('/open-plans');assert.equal(plans.offline,true);assert.equal(plans.data.plans.length,1);
 const detail=await f.cultRead('/open-plans/p');assert.deepEqual(Array.from(detail.data.plan.items,i=>i.id),['first','second','repeat']);
 assert.deepEqual(Array.from(detail.data.songs,s=>s.id),['a','b']);
 const reader=(await f.cultRead('/church/home/song/a',{planId:'p'})).data;assert.equal(reader.chart,'C\nExemplo');assert.equal(reader.target,'D');assert.equal(reader.capo,3);
 const studio=(await f.cultRead('/church/home/studio/a',{planId:'p'})).data;assert.equal(studio.song.studio.mixOutput,'split');assert.equal(studio.records[0].sharedMix.volume,.3);assert.equal(studio.records[0].sharedMix.monitorOnly,true);assert.equal(studio.records[0].sharedMix.mute,true);assert.equal(studio.records[0].sharedMix.solo,true);assert.equal(studio.records[0].sharedMix.pan,-.5);
 assert.deepEqual(Array.from(studio.songs,s=>s.id),['a','b']);assert.equal(await f.cultOffline.lookup('/church/home/studio/a','other-plan'),null);
 assert.equal(await f.cultOffline.lookup('/state'),null);assert.equal(await f.cultOffline.lookup('/church/private/song/a'),null);
});
test('refresh is atomic: cancelled, changed or incomplete preparation preserves the previous snapshot',async()=>{
 const f=fixture();await f.prepare();const before=JSON.stringify(await f.cultOffline.all());
 f.setShell(false);await assert.rejects(f.prepare(),/página/);f.setShell(true);
 f.setAudio(false);await assert.rejects(f.prepare(),/faixa/);f.setAudio(true);
 const old=structuredClone(f.studios);f.studios.get('a').song.target='E';await assert.rejects(f.cultOffline.prepare(f.plan,old,f.controller.signal),/mudaram/);f.studios.get('a').song.target='D';
 f.controller.abort();await assert.rejects(f.prepare(),{name:'AbortError'});
 assert.equal(JSON.stringify(await f.cultOffline.all()),before);
});
test('network is preferred, explicit denial is respected, and offline fallback requires a prepared item',async()=>{
 const f=fixture();await f.prepare();assert.equal((await f.cultRead('/open-plans/p')).offline,false);
 f.setStatus(404);await assert.rejects(f.cultRead('/open-plans/p'),/Revogado/);
 f.setStatus(503);assert.equal((await f.cultRead('/open-plans/p')).offline,true);
 f.setOffline(true);await assert.rejects(f.cultRead('/open-plans/missing'),/sem cópia/);
 await f.cultOffline.clear();assert.equal((await f.cultOffline.all()).length,0);await assert.rejects(f.cultRead('/open-plans'),/sem cópia/);
});
test('each repertoire uses its own saved mix; looking up an older plan never picks another plans settings',async()=>{
 const f=fixture();await f.prepare();f.plan.id='new';f.studios.get('a').records[0].sharedMix.volume=.9;await f.prepare();f.setOffline(true);
 assert.equal((await f.cultRead('/church/home/studio/a',{planId:'p'})).data.records[0].sharedMix.volume,.3);
 assert.equal((await f.cultRead('/church/home/studio/a',{planId:'new'})).data.records[0].sharedMix.volume,.9);
});
test('offline collections use the newest saved song metadata and missing audio cannot trigger a network download',async()=>{
 const f=fixture();await f.prepare();const newer=(await f.cultOffline.all())[0];newer.id='newer';newer.savedAt+=1000;newer.plan.id='newer';newer.choices[0].title='Título novo';await f.cultOffline.save(newer);
 assert.equal((await f.cultOffline.lookup('/church/home')).data.songs.find(s=>s.id==='a').title,'Título novo');
 const studioSource=readFileSync(new URL('./studio.js',import.meta.url),'utf8');let requests=0;
 const ctx=vm.createContext({cultAudioCache:{read:async()=>null},fetch:async()=>requests++});vm.runInContext(studioSource+'\nsharedStudio={offline:true}',ctx);
 await assert.rejects(vm.runInContext("studioBlob({id:'missing',shared:true})",ctx),/não está mais no aparelho/);assert.equal(requests,0);
});
