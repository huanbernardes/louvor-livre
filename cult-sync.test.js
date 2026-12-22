import test from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import {readFileSync} from 'node:fs';
import {IDBFactory} from 'fake-indexeddb';
import {createEditorHandler as createBandHandler} from './test-editor-helper.js';
const source=['cult-offline.js','cult-sync.js'].map(name=>readFileSync(new URL(name,import.meta.url),'utf8')).join('\n');
async function fixture(){
 const song={id:'s',title:'Canção de teste',artist:'Equipe',tag:'',path:'',version:'main',target:'C',capo:0,versions:{main:{key:'C',pre:'<b>C</b>\nCifra preservada',bandNotes:[]}},studio:{sections:[],mixOutput:'stereo'}};
 let database={format:1,users:[],churchHomeBandId:'church',bands:[{id:'church',revision:1,state:{format:3,songs:[song],plans:[],people:[]}}],media:[{id:'t',bandId:'church',songId:'s',name:'Piano.wav',approved:true,size:3,file:'private/audio'}]};
 const storage={load:async()=>structuredClone(database),transaction:async fn=>{const next=structuredClone(database),value=await fn(next);database=next;return {database:next,value}}};
 const handler=await createBandHandler({storage}),idb=new IDBFactory();let network=true,transport;
 const call=async(route,data)=>handler(new Request('https://louvor.test/api/band'+route,{method:data?'POST':'GET',headers:{origin:'https://louvor.test','content-type':'application/json'},body:data?JSON.stringify(data):undefined}));
 const make=()=>{
  const env=vm.createContext({indexedDB:idb,crypto,DOMException,Date,Error,TypeError,structuredClone,navigator:{onLine:false},packageFileInfo:()=>({role:'instrument'}),
   fetch:async(url,options={})=>{if(!network)throw new TypeError('Offline');if(transport)return transport(url,options);return call(url.replace('/api/band',''),options.body?JSON.parse(options.body):undefined)}
  });const api=vm.runInContext(source+'\n({cultSync,cultOffline,cultRead})',env);return {...api,env};
 };
 const first=make(),studio=await (await call('/church/home/studio/s')).json(),reader=await (await call('/church/home/song/s')).json();
 const plan={id:'p',title:'Culto',items:[{id:'one',songId:'s',key:'C',capo:0}]};
 await first.cultOffline.save({id:'p',savedAt:Date.now(),plan,choices:[{id:'s',key:'C',capo:0,materials:{chart:{ready:true}}}],songs:[{id:'s',studio,reader}]});
 return {...first,make,call,get db(){return database},change:fn=>fn(database),network:value=>network=value,transport:value=>transport=value};
}
const tone=value=>({songId:'s',title:'Canção',kind:'tone',base:'C',value});
const mix={volume:.35,pan:-.4,mute:true,solo:false,monitorOnly:true};
test('offline edits survive reload, overlay prepared screens and sync every setting as the responsible editor',async()=>{
 const f=await fixture();await f.cultSync.queue(tone('D'));await f.cultSync.queue({songId:'s',kind:'capo',base:0,value:3});
 await f.cultSync.queue({songId:'s',kind:'track',trackId:'t',base:{volume:.8,pan:0,mute:false,solo:false,monitorOnly:false},value:mix,baseRevision:0});await f.cultSync.queue({songId:'s',kind:'output',base:'stereo',value:'split',baseRevision:0});
 const reloaded=f.make();assert.equal((await reloaded.cultSync.list()).length,4);
 const reader=(await reloaded.cultOffline.lookup('/church/home/song/s','p')).data;assert.equal(reader.target,'D');assert.equal(reader.capo,3);
 const studio=(await reloaded.cultOffline.lookup('/church/home/studio/s','p')).data;assert.equal(studio.records[0].sharedMix.volume,.35);assert.equal(studio.song.studio.mixOutput,'split');
 reloaded.env.navigator.onLine=true;await reloaded.cultSync.sync();assert.equal((await reloaded.cultSync.list()).length,0);
 const saved=f.db.bands[0].state.songs[0];assert.equal(saved.target,'D');assert.equal(saved.capo,3);assert.equal(saved.studio.mixOutput,'split');assert.equal(f.db.media[0].sharedMix.pan,-.4);assert.equal(f.db.users.length,1);assert.equal(saved.versions.main.pre,'<b>C</b>\nCifra preservada');
 assert.equal((await reloaded.cultOffline.lookup('/church/home/song/s','p')).data.target,'D');
 assert.equal((await reloaded.cultOffline.lookup('/church/home/studio/s','p')).data.records[0].mixRevision,1);
});
test('conflicts preserve site and local choices, recheck races and archive the local version when site wins',async()=>{
 const f=await fixture();await f.cultSync.queue(tone('D'));f.change(db=>db.bands[0].state.songs[0].target='E');f.env.navigator.onLine=true;await f.cultSync.sync();
 let pending=(await f.cultSync.list())[0];assert.equal(pending.state,'conflict');assert.equal(pending.value,'D');assert.equal(pending.remote,'E');assert.equal(f.db.bands[0].state.songs[0].target,'E');
 f.env.navigator.onLine=false;await f.cultSync.resolve(pending.id,'local',pending.opId);f.change(db=>db.bands[0].state.songs[0].target='F');f.env.navigator.onLine=true;await f.cultSync.sync();
 pending=(await f.cultSync.list())[0];assert.equal(pending.remote,'F');assert.equal(f.db.bands[0].state.songs[0].target,'F');
 await f.cultSync.resolve(pending.id,'remote',pending.opId);assert.equal((await f.cultSync.list()).length,0);const archive=await f.cultSync.list('archive');assert.equal(archive[0].value,'D');assert.equal((await f.cultOffline.lookup('/church/home/song/s','p')).data.target,'F');
 f.env.navigator.onLine=false;await f.cultSync.reapply(archive[0].id);f.env.navigator.onLine=true;await f.cultSync.sync();assert.equal(f.db.bands[0].state.songs[0].target,'D');assert.equal((await f.cultSync.list('archive')).length,1);
});
test('a lost acknowledgement is retried idempotently without another history entry',async()=>{
 const f=await fixture();await f.cultSync.queue(tone('G'));f.transport(async(url,options)=>{await f.call(url.replace('/api/band',''),JSON.parse(options.body));throw new TypeError('Connection lost after commit')});f.env.navigator.onLine=true;await f.cultSync.sync();
 assert.equal((await f.cultSync.list()).length,1);assert.equal(f.db.bands[0].state.songs[0].target,'G');const history=f.db.bands[0].recoveryHistory.length,revision=f.db.bands[0].revision;
 f.transport(null);const reloaded=f.make();reloaded.env.navigator.onLine=true;await reloaded.cultSync.sync();assert.equal((await reloaded.cultSync.list()).length,0);assert.equal(f.db.bands[0].recoveryHistory.length,history);assert.equal(f.db.bands[0].revision,revision);
});
test('a newer edit made during synchronization survives the older acknowledgement and uses its new base',async()=>{
 const f=await fixture();await f.cultSync.queue(tone('D'));let release,entered;const started=new Promise(r=>entered=r);
 f.transport(async(url,options)=>{const response=await f.call(url.replace('/api/band',''),JSON.parse(options.body));entered();await new Promise(r=>release=r);return response});f.env.navigator.onLine=true;const syncing=f.cultSync.sync();await started;
 await f.cultSync.queue(tone('E'));release();await syncing;const pending=(await f.cultSync.list())[0];assert.equal(pending.value,'E');assert.equal(pending.base,'D');
 f.transport(null);await f.cultSync.sync();assert.equal((await f.cultSync.list()).length,0);assert.equal(f.db.bands[0].state.songs[0].target,'E');
});
test('two tabs preserve different fields; stale conflict decisions and invalid or foreign writes are rejected',async()=>{
 const f=await fixture(),other=f.make();await Promise.all([f.cultSync.queue(tone('A')),other.cultSync.queue({songId:'s',kind:'capo',base:0,value:4})]);f.env.navigator.onLine=other.env.navigator.onLine=true;await Promise.all([f.cultSync.sync(),other.cultSync.sync()]);
 assert.equal((await f.cultSync.list()).length,0);assert.equal(f.db.bands[0].state.songs[0].capo,4);assert.equal(f.db.bands[0].state.songs[0].target,'A');
 f.env.navigator.onLine=false;await f.cultSync.queue(tone('B'));const old=(await f.cultSync.list())[0];await f.cultSync.queue(tone('F#'));await assert.rejects(f.cultSync.resolve(old.id,'remote',old.opId),/outra aba/);assert.equal((await f.cultSync.list())[0].value,'F#');
 const operation={opId:crypto.randomUUID(),kind:'output',base:'stereo',value:'split',baseRevision:0};assert.equal((await f.call('/open-sync/foreign',operation)).status,404);
 assert.equal((await f.call('/open-sync/s',{...operation,kind:'capo',base:0,value:20})).status,400);
 assert.equal((await f.call('/open-sync/s',{...operation,kind:'track',trackId:'foreign',base:mix,value:mix})).status,404);
});
test('new mix edits after acknowledgement use the confirmed clock even if the open mixer has an older clock',async()=>{
 const f=await fixture(),base={volume:.8,pan:0,mute:false,solo:false,monitorOnly:false};
 await f.cultSync.queue({songId:'s',kind:'track',trackId:'t',base,value:mix,baseRevision:0});f.env.navigator.onLine=true;await f.cultSync.sync();
 f.env.navigator.onLine=false;await f.cultSync.queue({songId:'s',kind:'track',trackId:'t',base,value:{...mix,volume:.5},baseRevision:0});const entry=(await f.cultSync.list())[0];assert.equal(entry.baseRevision,1);assert.equal(entry.base.volume,.35);
 f.env.navigator.onLine=true;await f.cultSync.sync();assert.equal((await f.cultSync.list()).length,0);assert.equal(f.db.media[0].sharedMix.volume,.5);assert.equal(f.db.media[0].mixRevision,2);
});
test('server unavailability and deleted media retain edits; removing prepared copies never deletes the outbox',async()=>{
 const f=await fixture();await f.cultSync.queue(tone('B'));f.transport(async()=>Response.json({error:'Unavailable'},{status:503}));f.env.navigator.onLine=true;await f.cultSync.sync();assert.equal((await f.cultSync.list())[0].state,'pending');
 f.transport(async()=>Response.json({error:'Música removida'},{status:404}));await f.cultSync.sync();assert.equal((await f.cultSync.list())[0].state,'blocked');
 await f.cultOffline.clear();assert.equal((await f.cultSync.list())[0].value,'B');assert.equal((await f.cultOffline.all()).length,0);
});
