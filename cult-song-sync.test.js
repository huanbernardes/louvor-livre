import {soundingSongKey} from './song-identity.js';
import test from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import {readFileSync} from 'node:fs';
import {IDBFactory} from 'fake-indexeddb';
import {createEditorHandler as createBandHandler} from './test-editor-helper.js';
import {encodeChart} from './dist/server/validate.js';
const source=['cult-offline.js','cult-sync.js','cult-plan-sync.js','cult-song-sync.js'].map(name=>readFileSync(new URL(name,import.meta.url),'utf8')).join('\n');
async function fixture(){
 const song={id:'a',title:'Canção original',artist:'Equipe',tag:'',path:'',version:'main',target:'D',capo:2,versions:{main:{key:'C',pre:encodeChart('  C       G\nTexto original para teste'),bandNotes:[{id:'note',label:'Verso',occurrence:1,text:'Nota privada'}]},simple:{key:'C',pre:encodeChart('C   G\nVersão simples original')}},studio:{sections:[],mixOutput:'split'},privateChartSource:{provider:'cifralize',url:'https://www.cifralize.com.br/equipe/exemplo',scope:'church-private'}};
 let database={format:1,users:[],churchHomeBandId:'church',bands:[{id:'church',revision:1,state:{format:3,songs:[song],plans:[],people:[]}}],media:[{id:'track',songId:'a',bandId:'church',name:'Piano.wav',size:3,approved:true,file:'private/audio',sharedMix:{volume:.3,pan:-.4,mute:true,solo:false,monitorOnly:true}}]};
 const storage={load:async()=>structuredClone(database),transaction:async fn=>{const next=structuredClone(database),value=await fn(next);database=next;return {database:next,value}}};
 const handler=await createBandHandler({storage}),idb=new IDBFactory();let transport;
 const call=(route,data)=>handler(new Request('https://louvor.test/api/band'+route,{method:data?'POST':'GET',headers:{origin:'https://louvor.test','content-type':'application/json'},body:data?JSON.stringify(data):undefined}));
 const make=()=>{const env=vm.createContext({indexedDB:idb,DOMException,Date,Error,TypeError,TextEncoder,Uint8Array,crypto,structuredClone,soundingSongKey,encodeChart,navigator:{onLine:false},fetch:async(url,options={})=>transport?transport(url,options):call(url.replace('/api/band',''),options.body?JSON.parse(options.body):undefined)});return {...vm.runInContext(source+'\n({cultOffline,cultSync,cultPlanSync,cultSongSync,cultRead})',env),env};};
 const client=make(),reader=await (await call('/church/home/song/a')).json(),studio=await (await call('/church/home/studio/a')).json(),collection=await (await call('/open-plans')).json();
 await client.cultPlanSync.remember(collection);await client.cultOffline.save({id:'p',plan:{id:'p',title:'Culto',date:'2026-12-20',time:'19:00',type:'Culto',items:[{id:'one',songId:'a',title:song.title,key:'D',capo:2,audioCount:1,materials:collection.songs[0].materials}]},choices:collection.songs,songs:[{id:'a',reader,studio}],savedAt:Date.now()});
 return {...client,make,call,get db(){return database},change:fn=>fn(database),transport:value=>transport=value};
}
const values={title:'Música nova',artist:'Equipe de teste',capo:1,version:'main',key:'G',chart:'  G          C\nTexto novo & símbolos < preservados\n\nD       G'};
test('category-only editing survives an offline reload and updates the public search without replacing chart metadata',async()=>{
 const f=await fixture();
 f.change(db=>{db.bands[0].state.songs[0].tag='Multitrack'});
 const editor=(await f.cultRead('/open-song-sync/a')).data;
 await f.cultSongSync.queue(editor,{...editor,category:'Adoração',...editor.versions.main});
 const reloaded=f.make();
 assert.equal((await reloaded.cultRead('/open-song-sync/a')).data.category,'Adoração');
 assert.deepEqual(Array.from((await reloaded.cultSync.list())[0].changedFields),['category']);
 reloaded.env.navigator.onLine=true;
 await reloaded.cultSync.sync();
 const song=f.db.bands[0].state.songs[0];
 assert.equal(song.tag,'Multitrack');
 assert.equal(song.versions.main.bandNotes[0].text,'Nota privada');
 const result=await (await f.call('/church/home?search=canção')).json();
 assert.equal(result.songs[0].category,'Adoração');
 const live=await (await f.call('/open-song-sync/a')).json();
 await reloaded.cultSongSync.queue(live,{...live,category:'',...live.versions.main});
 await reloaded.cultSync.sync();
 assert.equal((await (await f.call('/church/home?search=canção')).json()).songs[0].category,'');
});
test('new lyrics and chords survive reload, edits to both versions and sync without duplicate music',async()=>{
 const f=await fixture(),created=await f.cultSongSync.queue(null,values),reload=f.make();let editor=(await reload.cultRead('/open-song-sync/'+created.id)).data;
 assert.equal(editor.versions.main.chart,values.chart);await reload.cultSongSync.queue(editor,{...values,title:'Título final',version:'simple',key:'C',chart:'C   G\nSimplificada de teste'});
 const again=f.make(),reader=(await again.cultRead('/church/home/song/'+created.id)).data;assert.equal(reader.title,'Título final');assert.equal(reader.chart,values.chart);assert.equal(reader.alternative.chart,'C   G\nSimplificada de teste');
 again.env.navigator.onLine=true;await again.cultSync.sync();assert.equal((await again.cultSync.list()).length,0);assert.equal(f.db.bands[0].state.songs.filter(s=>s.id===created.id).length,1);assert.equal(f.db.users.length,1);
 const published=await (await f.call('/church/home/song/'+created.id)).json();assert.equal(published.chart,values.chart);assert.equal(published.alternative.chart,'C   G\nSimplificada de teste');
});
test('prepared charts can be edited offline and unedited versions, audio, source and private notes are preserved',async()=>{
 const f=await fixture(),editor=(await f.cultRead('/open-song-sync/a')).data,live=await (await f.call('/open-song-sync/a')).json();assert.equal(editor.revision,live.revision);
 await f.cultSongSync.queue(editor,{...values,title:'Minha cifra',artist:editor.artist,capo:2,key:'C',chart:'C       F\nMinha edição offline'});f.change(db=>db.bands[0].state.songs[0].versions.simple.pre=encodeChart('C\nSimplificada alterada no site'));f.env.navigator.onLine=true;await f.cultSync.sync();
 const conflict=(await f.cultSync.list())[0];assert.equal(conflict.state,'conflict');await f.cultSync.resolve(conflict.id,'local',conflict.opId);await f.cultSync.sync();
 const saved=f.db.bands[0].state.songs[0];assert.equal(saved.title,'Minha cifra');assert.equal(saved.target,'D');assert.equal(saved.capo,2);assert.equal(saved.versions.main.bandNotes[0].text,'Nota privada');assert.equal(saved.privateChartSource.provider,'cifralize');assert.equal(saved.versions.simple.pre,encodeChart('C\nSimplificada alterada no site'));assert.equal(saved.studio.mixOutput,'split');assert.equal(f.db.media[0].file,'private/audio');assert.equal(f.db.media[0].sharedMix.volume,.3);
 const dto=await (await f.call('/open-song-sync/a')).json();assert.equal(JSON.stringify(dto).includes('Nota privada'),false);assert.equal((await f.cultSongSync.localChoices()).find(s=>s.id==='a').audioCount,1);
});
test('new music is available to offline repertoires and is synchronized before dependent plans',async()=>{
 const f=await fixture(),created=await f.cultSongSync.queue(null,values),local=await f.cultPlanSync.localData();assert.ok(local.songs.some(s=>s.id===created.id));
 const plan=await f.cultPlanSync.queue(null,{title:'Culto com música nova',date:'2026-12-20',time:'19:00',type:'Culto',items:[{id:'new-item',songId:created.id}]},local.songs);
 f.transport(async()=>Response.json({error:'Unavailable'},{status:503}));f.env.navigator.onLine=true;await f.cultSync.sync();assert.equal(f.db.bands[0].state.plans.length,0);assert.equal((await f.cultSync.list()).length,2);
 f.transport(null);await f.cultSync.sync();assert.equal((await f.cultSync.list()).length,0);assert.equal(f.db.bands[0].state.plans[0].id,plan.id);assert.equal(f.db.bands[0].state.plans[0].items[0].songId,created.id);
});
test('lost acknowledgement retries without duplication; a later server edit produces a recoverable conflict',async()=>{
 const f=await fixture(),created=await f.cultSongSync.queue(null,values);f.transport(async(url,options)=>{await f.call(url.replace('/api/band',''),JSON.parse(options.body));throw new TypeError('Lost reply')});f.env.navigator.onLine=true;await f.cultSync.sync();assert.equal((await f.cultSync.list()).length,1);
 f.transport(null);await f.cultSync.sync();assert.equal((await f.cultSync.list()).length,0);assert.equal(f.db.bands[0].state.songs.filter(s=>s.id===created.id).length,1);
 f.env.navigator.onLine=false;const editor=(await f.cultRead('/open-song-sync/'+created.id)).data;await f.cultSongSync.queue(editor,{...values,title:'Local guardada'});f.transport(async(url,options)=>{await f.call(url.replace('/api/band',''),JSON.parse(options.body));throw new TypeError('Lost reply')});f.env.navigator.onLine=true;await f.cultSync.sync();
 f.change(db=>db.bands[0].state.songs.find(s=>s.id===created.id).title='Título mais novo no site');f.transport(null);await f.cultSync.sync();const entry=(await f.cultSync.list())[0];assert.equal(entry.state,'conflict');assert.equal(entry.remote.title,'Título mais novo no site');await f.cultSync.resolve(entry.id,'remote',entry.opId);assert.equal((await f.cultSync.list('archive'))[0].value.title,'Local guardada');
});
test('capo and tone edits stay visible beside a pending creation and editor capo changes use the settings queue',async()=>{
 const f=await fixture(),created=await f.cultSongSync.queue(null,values);await f.cultSync.queue({songId:created.id,kind:'capo',base:1,value:4});await f.cultSync.queue({songId:created.id,kind:'tone',base:soundingSongKey(values.key,values.capo),value:'A'});
 let reader=(await f.cultRead('/church/home/song/'+created.id)).data;assert.equal(reader.capo,4);assert.equal(reader.target,'A');f.env.navigator.onLine=true;await f.cultSync.sync();assert.equal((await f.cultSync.list()).length,0);
 f.env.navigator.onLine=false;await f.cultSync.queue({songId:created.id,kind:'capo',base:4,value:6});await f.cultSync.queue({songId:created.id,kind:'tone',base:'A',value:'B'});const unrelated=(await f.cultRead('/open-song-sync/a')).data;assert.equal(unrelated.capo,2);assert.equal(unrelated.target,'D');f.env.navigator.onLine=true;await f.cultSync.sync();
 f.env.navigator.onLine=false;const editor=(await f.cultRead('/open-song-sync/a')).data;await f.cultSongSync.queue(editor,{...values,title:'Metadados novos',capo:5,key:'C'});f.env.navigator.onLine=true;await f.cultSync.sync();assert.equal((await f.cultSync.list()).length,0);assert.equal(f.db.bands[0].state.songs[0].capo,5);
 f.env.navigator.onLine=false;const reopened=(await f.cultRead('/open-song-sync/a')).data;await f.cultSongSync.queue(reopened,{...values,title:'Outra edição',capo:5,key:'C'});f.env.navigator.onLine=true;await f.cultSync.sync();assert.equal((await f.cultSync.list()).length,0);
});
test('editing during a send preserves the newer draft and copies include every arrangement',async()=>{
 const f=await fixture(),created=await f.cultSongSync.queue(null,values);let release,entered;const start=new Promise(r=>entered=r);
 f.transport(async(url,options)=>{const reply=await f.call(url.replace('/api/band',''),JSON.parse(options.body));entered();await new Promise(r=>release=r);return reply});f.env.navigator.onLine=true;const pending=f.cultSync.sync();await start;
 const editor=(await f.cultRead('/open-song-sync/'+created.id)).data;await f.cultSongSync.queue(editor,{...values,title:'Editada durante envio'});release();await pending;assert.equal((await f.cultSync.list())[0].value.title,'Editada durante envio');f.transport(null);await f.cultSync.sync();assert.equal((await f.cultSync.list()).length,0);
 f.env.navigator.onLine=false;const original=(await f.cultRead('/open-song-sync/a')).data,copy=await f.cultSongSync.copy({value:original});const copied=(await f.cultRead('/open-song-sync/'+copy.id)).data;assert.equal(copied.versions.main.chart,original.versions.main.chart);assert.equal(copied.versions.simple.chart,original.versions.simple.chart);f.env.navigator.onLine=true;await f.cultSync.sync();const published=f.db.bands[0].state.songs.find(s=>s.id===copy.id);assert.ok(published.versions.simple);assert.equal(published.target,original.target);assert.equal(published.capo,original.capo);
});
test('stale editors preserve the newer local draft and may save a separate new music',async()=>{
 const f=await fixture(),original=(await f.cultRead('/open-song-sync/a')).data;await f.cultSongSync.queue(original,{...values,title:'Primeira aba',capo:2});await assert.rejects(f.cultSongSync.queue(original,{...values,title:'Outra aba',capo:2}),/outra aba/);assert.equal((await f.cultSync.list()).find(c=>c.kind==='song').value.title,'Primeira aba');
 const copy=await f.cultSongSync.queue(null,{...values,title:'Outra aba',copyVersions:original.versions});assert.notEqual(copy.id,'a');assert.equal((await f.cultSync.list()).filter(c=>c.kind==='song').length,2);
});
