import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import vm from 'node:vm';

const store=await readFile(new URL('./store.js',import.meta.url),'utf8');
const portal=await readFile(new URL('./portal.js',import.meta.url),'utf8');
const app=await readFile(new URL('./app.js',import.meta.url),'utf8');
const key='louvor.ministerio.v3';
const good=()=>({format:3,songs:[],plans:[],people:[{id:'test-member',name:'Descartável',role:'Teste'}]});
// Controlled Web Locks model shared by isolated VM tabs. Grant callbacks run
// later, and the resource stays held until their result settles.
export function lockManager(){
 const held=new Set();
 return {get active(){return held.size>0},request(name,options,callback){
  assert.equal(name,key);
  assert.equal(options.mode,'exclusive');assert.equal(options.ifAvailable,true);
  return new Promise((resolve,reject)=>queueMicrotask(()=>{
   if(held.has(name)){try{resolve(callback(null))}catch(e){reject(e)}return}
   held.add(name);
   Promise.resolve().then(()=>callback({name,mode:'exclusive'})).then(resolve,reject).finally(()=>held.delete(name));
  }));
 }};
}
export function setup(original='{ quebrado',options={}){
 const data=options.data??new Map(original===null?[]:[[key,original]]),writes=options.writes??[],messages=[],downloads=[],elements={};
 let failWrite=!!options.failWrite,failRead=!!options.failRead,submitted,html='';const events={};
 const dialog={open:false,close(){this.open=false;Object.values(elements).forEach(el=>el.isConnected=false)}};
 const ctx=vm.createContext({isSecureContext:options.secure!==false,navigator:options.noLocks?{}:{locks:options.locks??lockManager()},crypto:{randomUUID:()=> 'test-id'},structuredClone,Date,Intl,URL:{
  createObjectURL(blob){downloads.push(blob);return 'blob:test'},revokeObjectURL(){}
 },Blob,SyntaxError,localStorage:{getItem(k){if(failRead)throw Error('Leitura negada');return data.get(k)??null},setItem(k,v){if(options.locks)assert.equal(options.locks.active,true,'write outside exclusive lock');if(failWrite)throw Object.assign(Error('quota'),{name:'QuotaExceededError'});writes.push([k,v]);data.set(k,v)}},
 clubViews:{main:'Principal'},clubAddress:()=>null,notice:m=>messages.push(m),
 $:id=>elements[id]??=( {isConnected:true}),dialog,
 modal(title,body){Object.values(elements).forEach(el=>el.isConnected=false);elements.restore={isConnected:true};elements.restoreError={isConnected:true};const button={disabled:false};elements.entry={isConnected:true,reportValidity:()=>true,querySelector:()=>button};html=body;dialog.open=true},
  harnessForm(title,fields,callback,label){Object.values(elements).forEach(el=>el.isConnected=false);elements.entry={isConnected:true};html=fields;submitted=callback;dialog.open=true;return {}},
 btn:label=>label,location:{hash:'#inicio'},render(){},query:()=>[],
 document:{addEventListener(){},createElement:()=>({click(){}})},
 setTimeout(){},window:{addEventListener(name,fn){events[name]=fn}}
 });
 vm.runInContext(store+'\n'+portal+'\n'+app.split('\n').find(line=>line.startsWith("window.addEventListener('storage'")),ctx);
 vm.runInContext('realForm=form;form=harnessForm',ctx);
 return {run:code=>vm.runInContext(code,ctx),ready:vm.runInContext('storageReady',ctx),data,writes,messages,downloads,dialog,
  get html(){return html},get submitted(){return submitted},storageEvent:event=>events.storage(event),event:name=>events[name](),
  failWrite(){failWrite=true},allowWrite(){failWrite=false},failRead(){failRead=true},
  select:async text=>elements.restore.onchange({target:{files:[new Blob([text])]}}),
  choose:file=>elements.restore.onchange({target:{files:file?[file]:[]}}),
  error:()=>elements.restoreError.textContent};
}
test('invalid JSON, invalid schema and empty raw are preserved without examples',async()=>{
 for(const raw of ['{ quebrado','{"format":2}','']){
  const h=setup(raw);assert.equal(h.run('storageFault'),true);assert.equal(h.run('db.songs.length'),0);
  assert.equal(h.data.get(key),raw);assert.equal(h.writes.length,0);
  assert.equal(await h.run('commit(n=>n.people=[])'),false);assert.equal(h.data.get(key),raw);
 }
});
test('emergency export contains the exact original, including whitespace',async()=>{
 const raw=' \n{ "original": inválido\r\n';const h=setup(raw);h.run('download()');
 assert.equal(await h.downloads[0].text(),raw);assert.equal(h.writes.length,0);
});
test('unreadable storage never exports examples or overwrites unknown original',async()=>{
 const h=setup('{ original',{failRead:true});h.run('download()');assert.equal(h.downloads.length,0);
 assert.equal(await h.run('restoreBackup({format:3,songs:[],plans:[],people:[]},undefined)'),false);
 assert.equal(h.data.get(key),'{ original');
});
test('valid backup restores only after explicit confirmation and unblocks commits',async()=>{
 const h=setup();h.run('backups()');assert.match(h.html,/emergência/);
 await h.select(JSON.stringify(good()));assert.equal(h.writes.length,0);
 assert.match(h.html,/substitui o conteúdo original/);assert.match(h.html,/Cancelar mantém/);
 await h.submitted();assert.deepEqual(JSON.parse(h.data.get(key)),good());assert.equal(h.run('storageFault'),false);
 assert.equal(await h.run('commit(n=>n.people[0].role="Confirmado")'),true);
 h.run('download()');assert.deepEqual(JSON.parse(await h.downloads[0].text()).people[0].role,'Confirmado');
});
test('canceling confirmation or file selection preserves the original',async()=>{
 const h=setup();h.run('backups()');await h.choose(null);assert.equal(h.writes.length,0);
 await h.select(JSON.stringify(good()));h.dialog.close();assert.equal(h.data.get(key),'{ quebrado');assert.equal(h.writes.length,0);
});
test('invalid JSON, schema and oversize files cannot reach confirmation',async()=>{
 for(const text of ['{ inválido','{"format":2}']){
  const h=setup();h.run('backups()');await h.select(text);assert.ok(h.error());assert.equal(h.submitted,undefined);assert.equal(h.writes.length,0);
 }
 const h=setup();h.run('backups()');await h.choose({size:16000001});assert.match(h.error(),/grande/);assert.equal(h.writes.length,0);
});
test('quota failure preserves raw original and emergency export, allows retry',async()=>{
 const h=setup();h.run('backups()');await h.select(JSON.stringify(good()));h.failWrite();await h.submitted();
 assert.equal(h.data.get(key),'{ quebrado');assert.equal(h.run('storageFault'),true);assert.equal(h.dialog.open,true);
 assert.match(h.messages.at(-1),/original foi preservado/);h.run('download()');assert.equal(await h.downloads[0].text(),'{ quebrado');
 h.allowWrite();await h.submitted();assert.deepEqual(JSON.parse(h.data.get(key)),good());assert.equal(h.run('storageFault'),false);
});

test('read failure at confirmation leaves original and in-memory fault untouched',async()=>{
 const h=setup();h.run('backups()');await h.select(JSON.stringify(good()));h.failRead();await h.submitted();
 assert.equal(h.data.get(key),'{ quebrado');assert.equal(h.writes.length,0);assert.equal(h.run('storageFault'),true);
 h.run('download()');assert.equal(await h.downloads[0].text(),'{ quebrado');
});

test('restore preserves songs, plans and band notes from a valid disposable backup',async()=>{
 const backup=good();
 backup.songs=[{id:'test-song',title:'Teste F#m Bb C/E',artist:'Teste',tag:'',path:'',target:'F#m',version:'main',versions:{main:{key:'F#m',pre:'F#m Bb C/E',bandNotes:[{id:'test-note',label:'Verso',occurrence:1,text:'Anotação descartável'}]}}}];
 backup.plans=[{id:'test-plan',title:'Ensaio teste',type:'Ensaio',date:'2026-11-26',time:'19:00',notes:'Orientação descartável',team:['test-member'],items:[{id:'test-item',songId:'test-song',key:'Bb',version:'main',note:'Entrada teste'}]}];
 const h=setup();h.run('backups()');await h.select(JSON.stringify(backup));assert.equal(h.writes.length,0);await h.submitted();
 assert.deepEqual(JSON.parse(h.data.get(key)),backup);h.run('download()');assert.deepEqual(JSON.parse(await h.downloads[0].text()),backup);
});
test('concurrent change before confirmation, including removal, aborts restore',async()=>{
 for(const raw of [JSON.stringify(good()),'{ outro',null]){
  const h=setup();h.run('backups()');await h.select(JSON.stringify(good()));
  if(raw===null)h.data.delete(key);else h.data.set(key,raw);
  await h.submitted();assert.equal(h.data.get(key)??null,raw);assert.equal(h.writes.length,0);assert.match(h.messages.at(-1),/Outra aba/);
 }
});
test('file read does not refresh the expected original when another tab changes it',async()=>{
 const h=setup();h.run('backups()');let done;
 const reading=h.choose({size:1,text:()=>new Promise(resolve=>done=resolve)});
 h.data.set(key,'other tab');done(JSON.stringify(good()));await reading;await h.submitted();
 assert.equal(h.data.get(key),'other tab');assert.equal(h.writes.length,0);
});
test('closing the dialog during file read does not open confirmation',async()=>{
 const h=setup();h.run('backups()');let done;
 const reading=h.choose({size:1,text:()=>new Promise(resolve=>done=resolve)});
 h.dialog.close();done(JSON.stringify(good()));await reading;assert.equal(h.submitted,undefined);assert.equal(h.writes.length,0);
});
test('late results from an older file selection are ignored',async()=>{
 const h=setup();h.run('backups()');let done;
 const reading=h.choose({size:1,text:()=>new Promise(resolve=>done=resolve)});
 await h.select('{ invalid');done(JSON.stringify(good()));await reading;
 assert.equal(h.submitted,undefined);assert.equal(h.writes.length,0);
});
test('storage events during fault retain the original emergency snapshot',async()=>{
 const h=setup();h.data.set(key,JSON.stringify(good()));h.storageEvent({key,newValue:JSON.stringify(good())});
 h.run('download()');assert.equal(await h.downloads[0].text(),'{ quebrado');assert.equal(h.run('storageFault'),true);
});
test('normal valid backup/export and empty first startup remain supported',async()=>{
 const h=setup(JSON.stringify(good()));assert.equal(h.run('storageFault'),false);h.run('download()');
 assert.deepEqual(JSON.parse(await h.downloads[0].text()),good());h.run('backups()');
 await h.select(JSON.stringify({...good(),people:[]}));await h.submitted();assert.equal(JSON.parse(h.data.get(key)).people.length,0);
 const first=setup(null);await first.ready;assert.equal(first.run('storageFault'),false);assert.equal(first.run('db.songs.length'),3);assert.equal(first.writes.length,1);
});
test('first startup quota failure does not expose examples as recovered data',async()=>{
 const h=setup(null,{failWrite:true});await h.ready;
 assert.equal(h.run('storageFault'),true);assert.equal(h.run('stored'),null);assert.equal(h.run('db.songs.length'),0);
});

function fixture(){
 const data=good();
 data.songs=[{id:'test-song',title:'Canção F#m Bb C/E',artist:'Descartável',tag:'Ensaio',path:'',version:'main',target:'F#m',capo:2,bpm:72,youtube:'',versions:{main:{key:'F#m',pre:'[Verso]\nF#m Bb C/E\nLetra teste',bandNotes:[{id:'test-note',label:'Verso',occurrence:1,text:'Entrada teste'}]}}}];
 data.plans=[{id:'test-plan',title:'Ensaio descartável',type:'Ensaio',date:'2026-11-26',time:'19:00',notes:'Orientações teste',items:[{id:'test-item',songId:'test-song',version:'main',key:'Bb',note:'Pausa teste'}],team:['test-member']}];
 return data;
}
test('backup compacto de 16 MB em UTF-8 volta inteiro, incluindo acordes, escala e anotações',async()=>{
 const state=fixture(),limit=16_000_000,template=state.songs[0];
 for(let i=0;i<12;i++){
  const song=structuredClone(template);song.id='large-'+i;
  song.versions.main.pre='á'.repeat(650000);state.songs.push(song);
 }
 const remaining=limit-Buffer.byteLength(JSON.stringify(state));
 assert.ok(remaining>0 && remaining<650000);
 template.versions.main.pre+='x'.repeat(remaining);
 const raw=JSON.stringify(state);
 assert.equal(Buffer.byteLength(raw),limit);
 assert.ok(Buffer.byteLength(JSON.stringify(state,null,2))>limit);
 const source=setup(raw),target=setup('{ original');
 source.run('download()');const [file]=source.downloads;
 assert.equal(file.size,limit);target.run('backups()');
 await target.choose(file);assert.equal(target.writes.length,0);await target.submitted();
 assert.ok(target.data.get(key)===raw,'restauração integral do JSON compacto');
 assert.equal(await source.run('commit(n=>n.songs[0].versions.main.pre+="a")'),false);
 assert.equal(source.writes.length,0);
 target.run('backups()');await target.choose(new Blob([raw,' ']));
 assert.match(target.error(),/grande/);assert.equal(target.writes.length,1);
 const emergency=setup(raw+'!');emergency.run('download()');
 assert.ok(await emergency.downloads[0].text()===raw+'!');
 template.versions.main.pre+='x';
 const legacyRaw=JSON.stringify(state),legacy=setup(legacyRaw);
 legacy.run('download()');assert.equal(legacy.run('storageFault'),false);
 assert.ok(await legacy.downloads[0].text()===legacyRaw);
 assert.match(legacy.messages.at(-1),/emergência/);
});
function tabs(raw=JSON.stringify(fixture())){
 const data=new Map(raw===null?[]:[[key,raw]]),writes=[],locks=lockManager();
 return {a:setup(raw,{data,writes,locks}),b:setup(raw,{data,writes,locks}),data,writes,locks};
}
test('simultaneous saves in isolated tabs never overwrite a winning full fixture',async()=>{
 const {a,b,data,writes}=tabs();
 const results=await Promise.all([a.run('commit(n=>n.people[0].role="A")'),b.run('commit(n=>n.people[0].role="B")')]);
 assert.equal(results.filter(Boolean).length,1);assert.equal(writes.length,1);
 const saved=JSON.parse(data.get(key));assert.equal(saved.people[0].role,'A');assert.deepEqual(saved.songs,fixture().songs);assert.deepEqual(saved.plans,fixture().plans);
 assert.equal(await b.run('commit(n=>n.people[0].role="retry stale")'),false);assert.equal(writes.length,1);
});
test('save versus restore uses the same lock in either winning order',async()=>{
 for(const restoreFirst of [true,false]){
  const {a,b,data,writes}=tabs();a.run('backups()');await a.select(JSON.stringify({...fixture(),people:[{...good().people[0],role:'restore'}]}));
  const save=()=>b.run('commit(n=>n.people[0].role="save")');
  await Promise.all(restoreFirst?[a.submitted(),save()]:[save(),a.submitted()]);
  assert.equal(writes.length,1);assert.equal(JSON.parse(data.get(key)).people[0].role,restoreFirst?'restore':'save');
 }
});
test('two confirmed restorations of invalid raw preserve original snapshot in losing tab',async()=>{
 const {a,b,data,writes}=tabs('{ original inválido');
 for(const h of [a,b]){h.run('backups()');await h.select(JSON.stringify(fixture()))}
 await Promise.all([a.submitted(),b.submitted()]);assert.equal(writes.length,1);assert.deepEqual(JSON.parse(data.get(key)),fixture());
 assert.equal(b.run('storageFault'),true);b.run('download()');assert.equal(await b.downloads[0].text(),'{ original inválido');
});
test('simultaneous initialization and migration write at most once; legacy remains intact',async()=>{
 for(const legacy of [null,JSON.stringify([{...fixture().songs[0],path:'/teste/cancao/'}])]){
  const data=new Map(legacy===null?[]:[['louvor.score.v2',legacy]]),writes=[],locks=lockManager();
  const a=setup(null,{data,writes,locks}),b=setup(null,{data,writes,locks});await Promise.all([a.ready,b.ready]);
  assert.equal(writes.length,1);assert.equal(data.get('louvor.score.v2')??null,legacy);
  const saved=JSON.parse(data.get(key));assert.equal(saved.songs.length,legacy===null?3:1);
 }
});
test('initialization adopts a valid state created before lock acquisition',async()=>{
 const data=new Map(),writes=[],locks=lockManager(),a=setup(null,{data,writes,locks});
 data.set(key,JSON.stringify(fixture()));await a.ready;
 assert.equal(writes.length,0);assert.equal(a.run('db.songs[0].title'),fixture().songs[0].title);
});
test('initialization encountering newly invalid raw preserves it for emergency export',async()=>{
 const data=new Map(),writes=[],locks=lockManager(),a=setup(null,{data,writes,locks});
 data.set(key,'{ late invalid');await a.ready;a.run('download()');
 assert.equal(writes.length,0);assert.equal(a.run('storageFault'),true);assert.equal(await a.downloads[0].text(),'{ late invalid');
});
test('initialization competing with restore cannot replace the newer state',async()=>{
 const data=new Map(),writes=[],locks=lockManager();
 const a=setup(null,{data,writes,locks}),b=setup(null,{data,writes,locks});
 const restore=b.run('restoreBackup('+JSON.stringify(fixture())+',null)');
 await Promise.all([a.ready,b.ready,restore]);assert.equal(writes.length,1);
});
test('quota in one tab releases the lock for another writer',async()=>{
 const {a,b,writes}=tabs();a.failWrite();assert.equal(await a.run('commit(n=>n.people[0].role="A")'),false);
 assert.equal(await b.run('commit(n=>n.people[0].role="B")'),true);assert.equal(writes.length,1);
});
test('unsupported, insecure, denied and throwing lock APIs never fall back to unsafe writes',async()=>{
 for(const options of [{noLocks:true},{secure:false},{locks:{active:false,request:()=>Promise.reject(Error('Denied'))}},{locks:{active:false,request(){throw Error('Denied')}}}]){
  const h=setup(JSON.stringify(fixture()),options);await h.ready;
  assert.equal(await h.run('commit(n=>n.people[0].role="blocked")'),false);
  assert.equal(await h.run('restoreBackup('+JSON.stringify(good())+',stored)'),false);
  assert.equal(h.writes.length,0);assert.deepEqual(JSON.parse(h.data.get(key)),fixture());h.run('download()');assert.deepEqual(JSON.parse(await h.downloads[0].text()),fixture());
  const first=setup(null,options);await first.ready;assert.equal(first.writes.length,0);assert.equal(first.run('db.songs.length'),0);
 }
});
test('busy lock returns promptly, keeps dialog open and permits a later retry',async()=>{
 const {a,locks,writes}=tabs();let release;
 const held=locks.request(key,{mode:'exclusive',ifAvailable:true},()=>new Promise(r=>release=r));
 await new Promise(r=>setImmediate(r));a.run('backups()');await a.select(JSON.stringify(fixture()));await a.submitted();
 assert.equal(writes.length,0);assert.equal(a.dialog.open,true);assert.match(a.messages.at(-1),/Outra aba está salvando/);
 release();await held;await a.submitted();assert.equal(writes.length,1);
});
test('closing confirmation immediately after submit cancels pending restoration',async()=>{
 const h=setup();h.run('backups()');await h.select(JSON.stringify(fixture()));
 const saving=h.submitted();h.dialog.close();await saving;assert.equal(h.writes.length,0);assert.equal(h.data.get(key),'{ quebrado');
});
test('closing a save form cancels pending commit and never closes a replacement dialog',async()=>{
 const h=setup(JSON.stringify(fixture()));h.run('harnessForm("Test","",()=>{})');
 const saving=h.run('finish(n=>n.people[0].role="canceled")');h.dialog.close();h.run('backups()');await saving;
 assert.equal(h.writes.length,0);assert.equal(h.dialog.open,true);assert.deepEqual(JSON.parse(h.data.get(key)),fixture());
});
test('pagehide cancels dispatched writes and pageshow permits retry',async()=>{
 const h=setup(JSON.stringify(fixture()));const saving=h.run('commit(n=>n.people[0].role="closed")');h.event('pagehide');
 assert.equal(await saving,false);assert.equal(h.writes.length,0);h.event('pageshow');
 assert.equal(await h.run('commit(n=>n.people[0].role="retry")'),true);
});
test('late storage events read current disk state instead of reverting to event payload',async()=>{
 const h=setup(JSON.stringify(fixture()));assert.equal(await h.run('commit(n=>n.people[0].role="newest")'),true);
 h.storageEvent({key,newValue:JSON.stringify(fixture())});assert.equal(h.run('db.people[0].role'),'newest');
});
test('real save form awaits persistence, keeps failure open, and reenables submit',async()=>{
 for(const fail of [false,true]){
  const h=setup(JSON.stringify(fixture()));if(fail)h.failWrite();
  h.run('FormData=class{*[Symbol.iterator](){yield ["name","Nome teste"];yield ["role","Voz teste"]}};form=realForm;editPerson("test-member")');
  const saving=h.run('$("entry").onsubmit({preventDefault(){}})');
  assert.equal(h.run('$("entry").querySelector().disabled'),true);
  await saving;assert.equal(h.run('$("entry").querySelector().disabled'),false);
  assert.equal(h.dialog.open,fail);assert.equal(h.writes.length,fail?0:1);
 }
});
