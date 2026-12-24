import test from 'node:test';import assert from 'node:assert/strict';import vm from 'node:vm';import {readFileSync} from 'node:fs';import {createHash} from 'node:crypto';import {createBandHandler} from './band-server.js';import {cleanAccountFolder,moveSetlistSong,validateAccountFolders} from './setlist-model.js';
const source=readFileSync(new URL('./setlist-store.js',import.meta.url),'utf8'),snapshot={id:'song',title:'Cifra',artist:'Equipe',key:'Bb',target:'Db',capo:3,chart:'Bb\nOriginal',tracks:[],video:''},folder=(id='folder')=>({id,title:'Pasta',parentId:null,songs:[{id:'song',title:'Cifra',artist:'Equipe',route:'musicas/song',snapshot:structuredClone(snapshot)}]});
function memory(){const map=new Map();return {map,get length(){return map.size},key:i=>[...map.keys()][i]??null,getItem:key=>map.get(key)??null,setItem:(key,value)=>map.set(key,String(value)),removeItem:key=>map.delete(key)}}
function fixture(){const tokens={a:'a'.repeat(48),b:'b'.repeat(48)};let database={format:1,users:['a','b'].map(id=>({id,name:id,bandId:id})),bands:['a','b'].map(id=>({id,leader:null,state:{format:3,songs:[],plans:[],people:[]}})),media:[],sessions:Object.fromEntries(Object.entries(tokens).map(([id,token])=>[createHash('sha256').update(token).digest('hex'),{userId:id,expires:Date.now()+3600000}]))},chain=Promise.resolve();const storage={load:async()=>structuredClone(database),transaction(fn){const work=chain.then(async()=>{const next=structuredClone(database),value=await fn(next);database=next;return {database:next,value}});chain=work.catch(()=>{});return work}};
 const call=async(owner,url,options={})=>{const handler=await createBandHandler({storage});return handler(new Request('https://louvor.test'+url,{method:options.method||'GET',headers:{origin:'https://louvor.test','content-type':'application/json',...(owner?{cookie:'louvor_session='+tokens[owner]}:{})},body:options.body}))};
 function device(owner='a',localStorage=memory()){let transport,cookieOwner=owner;const env={crypto,structuredClone,cleanAccountFolder,moveSetlistSong,validateAccountFolders,localStorage,bandSession:owner?{user:{id:owner}}:null,navigator:{onLine:false},loadSetlistSnapshot:async()=>structuredClone(snapshot)};env.fetch=(url,options)=>{if(!env.navigator.onLine)throw new TypeError('offline');return transport?transport(url,options,()=>call(cookieOwner,url,options)):call(cookieOwner,url,options)};vm.createContext(env);const store=vm.runInContext(source+'\nsetlistStore',env);return {store,env,localStorage,online:()=>env.navigator.onLine=true,offline:()=>env.navigator.onLine=false,transport:fn=>transport=fn,switchAccount(id){cookieOwner=id;env.bandSession=id?{user:{id}}:null}}}
 return {device,call,get db(){return database}};
}
test('folders, subfolders, chart copies, tuning and order appear on a second device and are private to the account',async()=>{
 const f=fixture(),a=f.device();await a.store.save(folder('parent'));await a.store.save({...folder('child'),parentId:'parent',title:'Subpasta'});a.online();await a.store.sync();const b=f.device();b.online();await b.store.connect();assert.equal(b.store.list().length,2);assert.equal(b.store.read('child').parentId,'parent');assert.deepEqual(JSON.parse(JSON.stringify(b.store.read('child').songs[0].snapshot)),snapshot);
 b.offline();await b.store.change('child',p=>{p.songs[0].snapshot.chart='Bb\nEditada no tablet';p.songs[0].snapshot.capo=2});b.online();await b.store.sync();await a.store.sync();assert.equal(a.store.read('child').songs[0].snapshot.chart,'Bb\nEditada no tablet');assert.equal(a.store.read('child').songs[0].snapshot.capo,2);
 a.switchAccount('b');await a.store.connect();assert.equal(a.store.list().length,0);assert.equal(a.store.read('parent'),null);assert.equal((await f.call('b','/api/band/setlists/parent')).status,404);assert.equal((await f.call('b','/api/band/setlists?accountId=a')).status,409);assert.equal((await f.call(null,'/api/band/setlists')).status,401);a.switchAccount('a');await a.store.connect();assert.equal(a.store.list().length,2);
});
test('renaming and moving a subfolder syncs its hierarchy and leaves chart copies intact',async()=>{
 const f=fixture(),phone=f.device(),tablet=f.device();
 await phone.store.saveMany([
  {...folder('original'),title:'Original'},
  {...folder('destination'),title:'Destino'},
  {...folder('child'),title:'Subpasta',parentId:'original'},
  {...folder('grandchild'),title:'Filha',parentId:'child'}
 ]);
 phone.online();
 await phone.store.sync();
 tablet.online();
 await tablet.store.connect();
 const folders=readFileSync(new URL('./playlist-folders.js',import.meta.url),'utf8');
 let submit;
 const edit=vm.runInNewContext(folders+'\neditSetlistFolder',{
  bandSession:{user:{id:'a'}},
  personalPlaylists:()=>phone.store.list(),
  changePlaylist:(id,change)=>phone.store.change(id,change),
  opt:(value,label)=>label,field:()=>'',picker:()=>'',requiredText:value=>value.trim(),
  form:(title,fields,callback)=>{submit=callback},
  dialog:{close(){}},render(){},notice(){}
 });
 edit(phone.store.read('child'));
 await assert.rejects(submit({title:'Nova',parentId:'grandchild'}),/destino/);
 assert.equal(phone.store.read('child').parentId,'original');
 await submit({title:'Nova',parentId:'destination'});
 await phone.store.sync();
 await tablet.store.sync();
 const child=tablet.store.read('child');
 assert.equal(child.title,'Nova');
 assert.equal(child.parentId,'destination');
 assert.equal(tablet.store.read('grandchild').parentId,'child');
 assert.deepEqual(JSON.parse(JSON.stringify(child.songs[0].snapshot)),snapshot);
});
test('legacy folders import once, preserve originals, hydrate chart copies and are not reassigned to another account',async()=>{
 const f=fixture(),local=memory(),legacy={...folder('legacy'),songs:[{id:'song',title:'Cifra',route:'musicas/song'}]};local.setItem('louvor.repertorio.publico.v1.legacy',JSON.stringify(legacy));const a=f.device('a',local);a.online();await a.store.connect();assert.equal(f.db.accountSetlists.a.legacy.folder.songs[0].snapshot.chart,snapshot.chart);assert.equal(local.getItem('louvor.repertorio.publico.v1.legacy'),JSON.stringify(legacy));
 a.switchAccount('b');await a.store.connect();assert.equal(a.store.list().length,0);assert.equal(f.db.accountSetlists.b,undefined);a.switchAccount(null);assert.equal(a.store.list().length,0);
});
test('concurrent edits keep both versions and resolve by saving a new folder instead of overwriting',async()=>{
 const f=fixture(),a=f.device(),b=f.device();await a.store.save(folder());a.online();await a.store.sync();b.online();await b.store.connect();a.offline();b.offline();await a.store.change('folder',p=>p.title='Edição do celular');await b.store.change('folder',p=>p.title='Edição do tablet');a.online();await a.store.sync();b.online();await b.store.sync();assert.equal(f.db.accountSetlists.a.folder.folder.title,'Edição do celular');assert.equal(b.store.read('folder').title,'Edição do tablet');assert.match(b.store.message(),/dois aparelhos/);await b.store.resolveCopy('folder');await a.store.sync();assert.equal(a.store.list().length,2);assert.equal(a.store.read('folder').title,'Edição do celular');assert.ok(a.store.list().some(p=>p.title.startsWith('Edição do tablet')));
});
test('lost acknowledgement and a newer local edit resume without duplication or a false conflict',async()=>{
 const f=fixture(),a=f.device();await a.store.save(folder());let lose=true;a.transport(async(url,options,call)=>{const response=await call();if(options.method==='PUT'&&lose){lose=false;throw new TypeError('lost reply')}return response});a.online();await a.store.sync();a.offline();await a.store.change('folder',p=>p.title='Rascunho mais novo');a.online();await a.store.sync();assert.equal(f.db.accountSetlists.a.folder.folder.title,'Rascunho mais novo');assert.equal(Object.keys(f.db.accountSetlists.a).length,1);assert.doesNotMatch(a.store.message(),/dois aparelhos|aguardando/);
});
test('an edit made during an upload is sent afterwards and an account switch cannot import the old response',async()=>{
 const f=fixture(),a=f.device();await a.store.save(folder());let release,entered;const pending=new Promise(r=>entered=r);a.transport(async(url,options,call)=>{if(options.method==='PUT'&&!release){entered();await new Promise(r=>release=r)}return call()});a.online();const sync=a.store.sync();await pending;await a.store.change('folder',p=>p.title='Durante o envio');release();await sync;assert.equal(f.db.accountSetlists.a.folder.folder.title,'Durante o envio');
 const b=f.device();let finish,start;const blocked=new Promise(r=>start=r);b.transport(async(url,options,call)=>{const response=await call();if(!finish){start();await new Promise(r=>finish=r)}return response});b.online();const pull=b.store.connect();await blocked;b.switchAccount('b');finish();await pull;assert.equal(b.store.list().length,0);await b.store.connect();assert.equal(b.store.list().length,0);
});
test('server rejects stale revisions, malformed copies, cross-account writes and cyclic folders',async()=>{
 const f=fixture(),put=(owner,id,revision,value,accountId=owner)=>f.call(owner,'/api/band/setlists/'+id,{method:'PUT',body:JSON.stringify({accountId,expectedRevision:revision,writeId:crypto.randomUUID(),folder:value})});assert.equal((await put('a','folder',0,folder())).status,200);assert.equal((await put('b','folder',0,folder(),'a')).status,409);assert.equal((await put('a','folder',0,{...folder(),title:'Stale'})).status,409);assert.equal((await put('a','folder',1,{...folder(),parentId:'folder'})).status,400);const bad=folder('bad');bad.songs[0].snapshot.capo=12;assert.equal((await put('a','bad',0,bad)).status,400);assert.equal(Object.keys(f.db.accountSetlists.a).length,1);
});
test('legacy collisions keep the cloud folder and import the local hierarchy with new IDs',async()=>{
 const f=fixture(),cloud=f.device();await cloud.store.save({...folder('parent'),title:'Já estava na conta'});cloud.online();await cloud.store.sync();const local=memory(),old={...folder('parent'),title:'Veio deste aparelho'},child={...folder('child'),parentId:'parent'};local.setItem('louvor.repertorio.publico.v1.parent',JSON.stringify(old));local.setItem('louvor.repertorio.publico.v1.child',JSON.stringify(child));const device=f.device('a',local);device.online();await device.store.connect();const imported=device.store.list().find(p=>p.title.startsWith('Veio deste aparelho'));assert.notEqual(imported.id,'parent');assert.equal(device.store.read('parent').title,'Já estava na conta');assert.equal(device.store.read('child').parentId,imported.id);assert.equal(local.getItem('louvor.repertorio.publico.v1.parent'),JSON.stringify(old));
});
test('an offline restored account resumes when online and a failed local import rolls back its writes',async()=>{
 const f=fixture(),a=f.device();a.env.bandSession.offline=true;await a.store.save(folder());a.online();await a.store.sync();assert.equal(f.db.accountSetlists.a.folder.folder.title,'Pasta');
 const guest=f.device(null),existing=folder('old');await guest.store.save(existing);const write=guest.localStorage.setItem;let fail=true;guest.localStorage.setItem=(key,value)=>{if(fail&&key.endsWith('.new')){fail=false;throw Error('QuotaExceeded')}return write(key,value)};
 await assert.rejects(guest.store.saveMany([{...folder('old'),title:'Não aplicar'},folder('new')]),/QuotaExceeded/);assert.equal(guest.store.read('old').title,'Pasta');assert.equal(guest.store.read('new'),null);
});


test('moving a song synchronizes both folders together and keeps its saved chart and tuning',async()=>{
 const f=fixture(),phone=f.device(),tablet=f.device();
 await phone.store.saveMany([folder('original'),{...folder('destination'),songs:[]}]);
 phone.online();
 await phone.store.sync();
 tablet.online();
 await tablet.store.connect();
 await phone.store.moveSong('original','destination','song');
 await tablet.store.sync();
 assert.equal(tablet.store.read('original').songs.length,0);
 assert.deepEqual(JSON.parse(JSON.stringify(tablet.store.read('destination').songs[0].snapshot)),snapshot);
});

test('failed account moves preserve both folders when the destination already has the music or the revision changed',async()=>{
 const f=fixture(),phone=f.device();
 await phone.store.saveMany([folder('original'),folder('duplicate'),{...folder('destination'),songs:[]}]);
 phone.online();
 await phone.store.sync();
 await assert.rejects(phone.store.moveSong('original','duplicate','song'),/já contém/);
 const move=(actor,fromRevision,toRevision)=>f.call(actor,'/api/band/setlists',{
  method:'POST',
  body:JSON.stringify({accountId:actor,fromId:'original',toId:'destination',songId:'song',fromRevision,toRevision,writeId:crypto.randomUUID()})
 });
 assert.equal((await move('a',1,2)).status,409);
 assert.equal((await move('b',1,1)).status,404);
 assert.equal(f.db.accountSetlists.a.original.folder.songs.length,1);
 assert.equal(f.db.accountSetlists.a.destination.folder.songs.length,0);
});

test('offline moves survive reload, keep the full saved copy and sync in order on reconnect',async()=>{
 const f=fixture(),phone=f.device(),tablet=f.device();
 await phone.store.saveMany([folder('start'),{...folder('middle'),songs:[]},{...folder('end'),songs:[]}]);
 phone.online();
 await phone.store.connect();
 tablet.online();
 await tablet.store.connect();
 phone.offline();
 assert.equal(await phone.store.moveSong('start','middle','song'),true);
 const reloaded=f.device('a',phone.localStorage);
 reloaded.env.bandSession=null; // The cookie persists, but boot could not reach the session API.
 assert.equal(reloaded.store.restoreOfflineAccount(),true);
 assert.equal(reloaded.store.read('start').songs.length,0);
 assert.deepEqual(structuredClone(reloaded.store.read('middle').songs[0].snapshot),snapshot);
 assert.equal(await reloaded.store.moveSong('middle','end','song'),true);
 assert.equal(f.db.accountSetlists.a.start.folder.songs.length,1);
 await tablet.store.change('end',p=>p.title='Renomeada no tablet');
 await tablet.store.sync();
 reloaded.online();
 await reloaded.store.sync();
 await tablet.store.sync();
 assert.equal(tablet.store.read('start').songs.length,0);
 assert.equal(tablet.store.read('middle').songs.length,0);
 assert.equal(tablet.store.read('end').title,'Renomeada no tablet');
 assert.deepEqual(structuredClone(tablet.store.read('end').songs[0].snapshot),snapshot);
 assert.doesNotMatch(reloaded.store.message(),/aguardando|revisão/);
 reloaded.store.clearOfflineAccount();
 assert.equal(reloaded.store.restoreOfflineAccount(),false);
 assert.equal(reloaded.store.read('end'),null);
});

test('moving offline preserves a conflicting remote chart and never overwrites a destination copy',async()=>{
 const f=fixture(),phone=f.device(),tablet=f.device();
 await phone.store.saveMany([folder('start'),{...folder('end'),songs:[]}]);
 phone.online();
 await phone.store.connect();
 tablet.online();
 await tablet.store.connect();
 phone.offline();
 await phone.store.moveSong('start','end','song');
 await tablet.store.change('start',p=>p.songs[0].snapshot.capo=5);
 await tablet.store.sync();
 phone.online();
 await phone.store.sync();
 assert.match(phone.store.message(),/precisa de revisão/);
 assert.equal(phone.store.read('start').songs[0].snapshot.capo,5);
 assert.equal(phone.store.read('end').songs.length,0);
 assert.equal(f.db.accountSetlists.a.start.folder.songs[0].snapshot.capo,5);
 assert.equal(f.db.accountSetlists.a.end.folder.songs.length,0);
});

test('a pending move waits for offline folder writes and resumes after a lost response without duplicating music',async()=>{
 const f=fixture(),phone=f.device();
 await phone.store.saveMany([folder('start'),{...folder('end'),songs:[]}]);
 await phone.store.change('start',p=>p.songs[0].snapshot.target='F');
 assert.equal(await phone.store.moveSong('start','end','song'),true);
 let lost=false;
 phone.transport(async(url,options,call)=>{
  const response=await call();
  if(options.method==='POST'&&!lost){
   lost=true;
   throw new TypeError('lost reply');
  }
  return response;
 });
 phone.online();
 await phone.store.sync();
 assert.equal(lost,true);
 assert.match(phone.store.message(),/aguardando confirmação/);
 await phone.store.sync();
 assert.equal(f.db.accountSetlists.a.start.revision,2);
 assert.equal(f.db.accountSetlists.a.end.revision,2);
 assert.equal(f.db.accountSetlists.a.end.folder.songs.length,1);
 assert.equal(phone.store.read('end').songs[0].snapshot.target,'F');
 assert.doesNotMatch(phone.store.message(),/aguardando confirmação/);
});
