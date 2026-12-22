import {soundingSongKey} from './song-identity.js';
import test from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import {readFileSync} from 'node:fs';
import {IDBFactory} from 'fake-indexeddb';
import {encodeChart} from './dist/server/validate.js';
const names=['cult-offline.js','cult-sync.js','cult-plan-sync.js','cult-song-sync.js','cult-print.js'];
const code=names.map(n=>readFileSync(new URL(n,import.meta.url),'utf8')).join('\n');
function fixture(){const idb=new IDBFactory(),env=vm.createContext({indexedDB:idb,DOMException,Date,Error,TypeError,TextEncoder,Uint8Array,crypto,structuredClone,soundingSongKey,encodeChart,navigator:{onLine:false},decode:s=>s.replace(/&amp;/g,'&'),offlineEnsureShell:async()=>{},fetch:async()=>{throw new TypeError('offline')}});return {...vm.runInContext(code+'\n({cultOffline,cultSync,cultPlanSync,cultSongSync,cultPrint})',env),env};}
const song={id:'a',title:'Canção em teste',artist:'Equipe',version:'main',target:'D',capo:2,versions:{main:{key:'C',pre:encodeChart('C       F\nLetra original')},simple:{key:'C',pre:encodeChart('C\nVersão simples')}}};
const plan={id:'p',title:'Culto',date:'2026-12-20',time:'19:00',type:'Culto',items:[{id:'one',songId:'a',version:'main',key:'D'},{id:'repeat',songId:'a',version:'main',key:'D'}]};
test('offline printing combines saved sheets, new music, repeated repertoire items and pending tone/capo/chart edits',async()=>{
 const f=fixture();await f.cultSync.tx((d,s)=>s.printSources.put({id:'home',data:{songs:[song],plans:[plan]},savedAt:Date.now()-1000}));
 const editor=await f.cultSongSync.editor('a');assert.equal(editor.versions.main.chart,'C       F\nLetra original');await f.cultSongSync.queue(editor,{title:'Título editado offline',artist:'Equipe',version:'main',key:'C',capo:2,chart:'C       G\nMinha cifra offline'});
 await f.cultSync.queue({songId:'a',kind:'tone',base:'D',value:'E'});await f.cultSync.queue({songId:'a',kind:'capo',base:2,value:4});
 const created=await f.cultSongSync.queue(null,{title:'Nova cifra offline',artist:'Equipe',version:'simple',key:'G',capo:1,chart:'G\nLetra nova'});
 const local=await f.cultPlanSync.localData();await f.cultPlanSync.queue(null,{...plan,id:undefined,title:'Encontro novo',items:[{id:'new',songId:created.id}]},[...local.songs]);
 const result=await f.cultPrint.read(),saved=result.data.songs.find(s=>s.id==='a');assert.equal(result.offline,true);assert.equal(saved.target,'E');assert.equal(saved.capo,4);assert.match(saved.versions.main.pre,/Minha cifra offline/);assert.deepEqual(Array.from(result.data.plans.find(p=>p.id==='p').items,i=>[i.songId,i.key,i.capo]),[['a','E',4],['a','E',4]]);assert.ok(result.data.songs.some(s=>s.id===created.id));assert.ok(result.data.plans.some(p=>p.title==='Encontro novo'));assert.equal((await f.cultSync.list('changes')).length,5);
});
test('prepared repertoires can print without visiting printing online and missing text stays visible',async()=>{
 const f=fixture(),reader={id:'a',title:song.title,artist:song.artist,key:'C',target:'D',capo:2,chart:'C\nTexto preparado',versionName:'Principal',tracks:[]};await f.cultOffline.save({id:'p',plan:{...plan,items:[...plan.items,{id:'missing',songId:'missing',title:'Falta guardar'}]},choices:[],songs:[{id:'a',reader,studio:{records:[]}}],savedAt:Date.now()});
 const result=await f.cultPrint.read();assert.equal(result.data.plans[0].items.length,3);assert.equal(result.data.songs.find(s=>s.id==='a').capo,2);assert.match(result.data.songs.find(s=>s.id==='a').versions.main.pre,/Texto preparado/);assert.equal(result.data.songs.find(s=>s.id==='missing').versions.main.pre,'');
});
test('confirmed tone/capo and chart changes update the durable print copy without removing unedited versions',async()=>{
 const f=fixture();await f.cultSync.tx((d,s)=>s.printSources.put({id:'home',data:{songs:[song],plans:[plan]},savedAt:Date.now()}));
 await f.cultSync.tx((d,s)=>{f.cultSongSync.acceptSetting(d,s,{songId:'a',kind:'capo',value:5});f.cultSongSync.acceptSetting(d,s,{songId:'a',kind:'tone',value:'G'});});const editor=await f.cultSongSync.editor('a');assert.equal(editor.capo,5);assert.equal(editor.target,'G');editor.title='Confirmada';await f.cultSync.tx((d,s)=>f.cultSongSync.acceptEditor(d,s,editor));const result=await f.cultPrint.read();assert.equal(result.data.songs[0].title,'Confirmada');assert.equal(result.data.songs[0].capo,5);assert.equal(result.data.songs[0].versions.simple.pre,song.versions.simple.pre);
});
test('prepared versions of the same song retain each repertoire tuning and pending settings override both',async()=>{
 const f=fixture();for(const [id,target,capo,savedAt] of [['p','D',2,100],['second','F',1,200]])await f.cultOffline.save({id,plan:{...plan,id},choices:[],songs:[{id:'a',reader:{id:'a',title:song.title,artist:'Equipe',key:'C',target,capo,chart:'C\nPreparada',versionName:'Principal'},studio:{records:[]}}],savedAt});
 let result=await f.cultPrint.read();assert.equal(result.data.plans.find(p=>p.id==='p').items[0].key,'D');assert.equal(result.data.plans.find(p=>p.id==='second').items[0].capo,1);await f.cultSync.queue({songId:'a',kind:'capo',base:2,value:5});result=await f.cultPrint.read();assert.ok(result.data.plans.every(p=>p.items.every(i=>i.capo===5)));
});
test('v4 migration adds print storage without removing a pending change or an existing song draft',async()=>{
 const f=fixture();await new Promise((resolve,reject)=>{const open=f.env.indexedDB.open('louvor-cult-offline',4);open.onupgradeneeded=()=>{for(const n of ['plans','changes','heads','archive','drafts','catalog','songDrafts'])open.result.createObjectStore(n,{keyPath:'id'});};open.onsuccess=()=>{const db=open.result,tx=db.transaction(['changes','songDrafts'],'readwrite');tx.objectStore('changes').put({id:'keep',kind:'tone',value:'F'});tx.objectStore('songDrafts').put({id:'draft',editor:{title:'Manter meu texto'}});tx.oncomplete=()=>{db.close();resolve();};};open.onerror=()=>reject(open.error);});
 assert.equal((await f.cultSync.list())[0].value,'F');assert.equal((await f.cultSync.list('songDrafts'))[0].editor.title,'Manter meu texto');assert.equal((await f.cultSync.list('printSources')).length,0);
});
test('a print response started before synchronization cannot replace a newer confirmed chart or capo',async()=>{
 const f=fixture();await f.cultSync.tx((d,s)=>s.printSources.put({id:'home',data:{songs:[song],plans:[plan],revision:1},savedAt:1}));const editor=await f.cultSongSync.editor('a');editor.title='Confirmada durante a consulta';editor.versions.main.chart='C\nTexto mais recente';
 f.env.navigator.onLine=true;f.env.fetch=async()=>{await f.cultSync.tx((d,s)=>f.cultSongSync.acceptEditor(d,s,editor,2));await f.cultSync.tx((d,s)=>f.cultSongSync.acceptSetting(d,s,{songId:'a',kind:'capo',value:5,serverRevision:3}));return {ok:true,json:async()=>({songs:[song],plans:[plan],revision:1})};};const result=await f.cultPrint.read();assert.equal(result.data.songs[0].title,editor.title);assert.equal(result.data.songs[0].capo,5);assert.match(result.data.songs[0].versions.main.pre,/Texto mais recente/);assert.equal((await f.cultSync.list('printSources'))[0].data.revision,3);
});
