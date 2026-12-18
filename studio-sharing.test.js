import test from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import {readFile} from 'node:fs/promises';

test('studio uploads bytes once, shares after completion, and defers packages until all tracks finish',async()=>{
 const calls=[],notices=[],session={role:'leader',capabilities:{directUploads:true,maximumAudioBytes:50000000}};
 const context=vm.createContext({bandSession:session,FormData,notice:message=>notices.push(message),
  bandApi:async(route,{body})=>{calls.push([route,body]);return route==='/media/prepare'?{id:'uploaded',uploadUrl:'https://storage.test/upload'}:{id:'uploaded'}},
  fetch:async(url,{method,body})=>{calls.push([url,method,body.size]);return {ok:true}}});
 vm.runInContext(await readFile(new URL('./studio.js',import.meta.url),'utf8'),context);
 const save=vm.runInContext('studioSave',context),track={songId:'song',name:'Piano.wav',blob:new Blob(['audio'])};
 const result=await save(track,true);assert.equal(result.id,'uploaded');
 assert.deepEqual(calls.map(c=>c[0]),['/media/prepare','https://storage.test/upload','/media/complete','/share-song']);
 calls.length=0;await save(track,true,true);
 assert.deepEqual(calls.map(c=>c[0]),['/media/prepare','https://storage.test/upload','/media/complete']);
 calls.length=0;await save({...track,vocal:'Tenor'},true);
 assert.equal(calls.some(c=>c[0]==='/share-song'),false);
 calls.length=0;await save({...track,purpose:'guide-sample'},true);
 assert.equal(calls.some(c=>c[0]==='/share-song'),false);assert.equal(notices.length,0);
});
