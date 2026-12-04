import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import vm from 'node:vm';
import {IDBFactory} from 'fake-indexeddb';
import {validate} from './dist/server/validate.js';
const source=(await readFile(new URL('./voice-guide-core.js',import.meta.url),'utf8'))+'\n'+await readFile(new URL('./offline-band.js',import.meta.url),'utf8');
const community=await readFile(new URL('./community.js',import.meta.url),'utf8');
function fixture(){
 const values=new Map(),permissions=new Map([['song',[{id:'track',songId:'song',name:'Instrumento',vocal:'',approved:true},{id:'voice',songId:'song',name:'Voz',vocal:'Tenor',approved:true}]]]);
 const session={user:{id:'user',name:'Pessoa',email:'privado@example.test'},band:{id:'band',name:'Banda',invite:'SECRET-INVITE'},role:'leader',token:'SECRET-TOKEN'};
 const db={format:3,songs:[{id:'song',title:'Teste',artist:'',tag:'',path:'',version:'main',target:'C',versions:{main:{key:'C',pre:'C'}}}],plans:[],people:[]};
 const env=vm.createContext({Blob,URL,DOMException,crypto,structuredClone,Date,setTimeout,clearTimeout,indexedDB:new IDBFactory(),validate,
  window:{addEventListener(){}},localStorage:{getItem:key=>values.get(key)||null,setItem:(k,v)=>values.set(k,v),removeItem:key=>values.delete(key)},
  bandSession:session,db,bandRevision:1,bandSnapshot:{rehearsals:[]},music:id=>env.db.songs.find(s=>s.id===id),
  bandApi:async route=>structuredClone(permissions.get(new URL('https://test'+route).searchParams.get('songId'))||[]),
  studioBlob:async track=>new Blob([track.id],{type:'audio/wav'}),
 });
 vm.runInContext(source,env);vm.runInContext('offlineEnsureShell=async()=>{}',env);
 return {env,permissions,values,session,run:code=>vm.runInContext(code,env)};
}
test('download guarda áudio privado por conta e restaura somente leitura sem tokens ou convite',async()=>{
 const {env,run}=fixture();await run('offlineBindIdentity(bandSession)');await run('offlineDownloadSongs(["song"])');const cached=await run('offlineGet("meta","active")');assert.equal(cached.scope,'band:user');assert.ok(!JSON.stringify(cached).includes('SECRET'));assert.equal(cached.session.user.email,undefined);
 env.bandSession=null;assert.equal(await run('offlineRestore()'),true);assert.equal(env.bandSession.offline,true);assert.equal(await (await run('offlineBlob({id:"voice",songId:"song",name:"Voz"})')).text(),'voice');
 env.bandSession={user:{id:'other'},band:{id:'band'}};assert.equal((await run('offlineTracks("song")')).length,0);await assert.rejects(run('offlineBlob({id:"voice",songId:"song",name:"Voz"})'),/conta/);
});
test('falha parcial preserva a cópia anterior sem publicar um download incompleto',async()=>{
 const {env,run}=fixture();await run('offlineBindIdentity(bandSession)');await run('offlineDownloadSongs(["song"])');const previous=await run('offlineSongManifest("song")');let count=0;env.studioBlob=async()=>{if(++count===2)throw Error('rede caiu');return new Blob(['novo'])};await assert.rejects(run('offlineDownloadSongs(["song"])'),/rede caiu/);
 const after=await run('offlineSongManifest("song")');assert.deepEqual(after.keys,previous.keys);assert.equal((await run('offlineAll("media")')).length,2);assert.equal(await (await run('offlineBlob({id:"track",songId:"song",name:"Instrumento"})')).text(),'track');
});
test('logout/troca de conta invalida gravações em andamento também pela transação IndexedDB',async()=>{
 const {run,env}=fixture();await run('offlineBindIdentity(bandSession)');const epoch=await run('offlineEpoch()');env.oldEpoch=epoch;await run('offlineForget()');await assert.rejects(run('offlineGuarded(oldEpoch,tx=>tx.objectStore("meta").put({id:"active",scope:"old"}))'),/conta ou o cache mudou/);assert.equal(await run('offlineGet("meta","active")'),undefined);
 await run('offlineBindIdentity(bandSession)');await run('offlineDownloadSongs(["song"])');env.nextSession={user:{id:'other',name:'Outra'},band:{id:'band',name:'Banda'},role:'member'};await run('offlineBindIdentity(nextSession)');assert.equal((await run('offlineAll("media")')).length,0);assert.equal(await run('offlineRestore()'),false);
});
test('reconexão remove voz cujo acesso foi revogado e marca faixas novas como não baixadas',async()=>{
 const {run,permissions}=fixture();await run('offlineBindIdentity(bandSession)');await run('offlineDownloadSongs(["song"])');permissions.set('song',[{id:'track',songId:'song',name:'Instrumento'},{id:'new',songId:'song',name:'Nova'}]);await run('offlineRefreshAccess(bandSession)');const media=await run('offlineAll("media")');assert.equal(media.length,1);assert.equal(media[0].trackId,'track');await assert.rejects(run('offlineBlob({id:"voice",songId:"song",name:"Voz"})'),/conta/);await assert.rejects(run('offlineBlob({id:"new",songId:"song",name:"Nova"})'),/ainda não foi baixada/);
});
test('falha ao revalidar deixa cópia desativada; remoção não altera biblioteca ou áudios locais',async()=>{
 const {run,env}=fixture();await run('offlineBindIdentity(bandSession)');await run('offlineDownloadSongs(["song"])');env.bandApi=async()=>{throw Error('servidor indisponível')};await assert.rejects(run('offlineRefreshAccess(bandSession)'),/indisponível/);assert.equal(await run('offlineRestore()'),false);await run('offlineRemoveSong("song")');assert.equal(env.db.songs.length,1);assert.equal((await run('offlineAll("media")')).length,0);
});
test('API em modo offline bloqueia escrita e não chama rede para recuperar repertório',async()=>{
 const env=vm.createContext({Blob,URL,fetch:()=>{throw Error('não deveria chamar rede')},offlineTracks:async()=>[{id:'cached'}]});vm.runInContext(community,env);vm.runInContext('bandSession={offline:true};bandSnapshot={state:{songs:[]}}',env);assert.equal((await vm.runInContext('bandApi("/state")',env)).state.songs.length,0);assert.equal((await vm.runInContext('bandApi("/media?songId=song")',env))[0].id,'cached');for(const method of ['POST','PUT','PATCH','DELETE']){env.method=method;await assert.rejects(vm.runInContext('bandApi("/state",{method})',env),/alterações e envios/)}
});
test('download antigo que aguardava o shell não apaga os dados de uma conta nova',async()=>{
 const {run,env}=fixture();await run('offlineBindIdentity(bandSession)');let release;env.waitShell=new Promise(resolve=>release=resolve);run('offlineEnsureShell=()=>waitShell');const pending=run('offlineDownloadSongs(["song"])');
 env.bandSession={user:{id:'other',name:'Outra'},band:{id:'other-band',name:'Outra banda'},role:'member'};await run('offlineBindIdentity(bandSession)');env.nextEpoch=await run('offlineEpoch()');await run('offlineGuarded(nextEpoch,tx=>tx.objectStore("media").put({id:"new-account-file",scope:"other-band:other",blob:new Blob(["novo"])}))');release();await assert.rejects(pending,/A conta mudou/);assert.equal((await run('offlineAll("media")'))[0].id,'new-account-file');assert.equal((await run('offlineGet("meta","identity")')).scope,'other-band:other');
});
