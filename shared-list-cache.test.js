import test from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import {readFileSync} from 'node:fs';
test('shared list cache deduplicates requests, isolates callers and invalidates without caching details',async()=>{
 let calls=0;const listeners={};
 const api=vm.runInNewContext(readFileSync(new URL('./shared-list-cache.js',import.meta.url),'utf8')+'\n({sharedList,invalidateSharedLists})',{structuredClone,Date,window:{addEventListener:(name,fn)=>listeners[name]=fn},cultRead:async()=>{calls++;return {data:{songs:[{id:'a'}]}}}});
 const [a,b]=await Promise.all([api.sharedList('/church/home'),api.sharedList('/church/home')]);assert.equal(calls,1);a.data.songs.length=0;assert.equal(b.data.songs.length,1);
 listeners['louvor-shared-updated']();await api.sharedList('/church/home');assert.equal(calls,2);
 await api.sharedList('/church/home/song/a');await api.sharedList('/church/home/song/a');assert.equal(calls,4);
});
test('fresh option waits for the current network answer and only falls back to a stale copy, flagged, on failure',async()=>{
 let calls=0,reply=async()=>({data:{songs:[{id:'old'}]},offline:false});const store=new Map(),listeners={};
 const api=vm.runInNewContext(readFileSync(new URL('./shared-list-cache.js',import.meta.url),'utf8')+'\n({sharedList,invalidateSharedLists})',{structuredClone,Date,window:{addEventListener:(name,fn)=>listeners[name]=fn},cultRead:(route)=>reply(route),localStorage:{getItem:key=>store.has(key)?store.get(key):null,setItem:(key,value)=>store.set(key,value)}});
 const first=await api.sharedList('/church/home');assert.equal(first.data.songs[0].id,'old');
 // Default SWR still returns the stored copy immediately and refreshes behind.
 listeners['louvor-shared-updated']();reply=async()=>{calls++;return {data:{songs:[{id:'new'}]},offline:false}};
 const swr=await api.sharedList('/church/home');assert.equal(swr.data.songs[0].id,'old');
 await new Promise(resolve=>setTimeout(resolve,0));assert.equal(calls,1);assert.ok(JSON.parse(store.get('louvor.shared-list.v1./church/home')).data.songs[0].id==='new');
 // Fresh waits for the network and is not beaten by the stored copy.
 listeners['louvor-shared-updated']();reply=async()=>{calls++;return {data:{songs:[{id:'fresh'}]},offline:false}};
 const fresh=await api.sharedList('/church/home',{fresh:true});assert.equal(fresh.data.songs[0].id,'fresh');assert.ok(!fresh.stale);assert.equal(calls,2);
 // Failure with a stored copy: returns it identified as stale/offline, never as current data.
 listeners['louvor-shared-updated']();reply=async()=>{calls++;throw Error('rede');};
 const fallback=await api.sharedList('/church/home',{fresh:true});assert.equal(fallback.data.songs[0].id,'fresh');assert.equal(fallback.stale,true);assert.equal(fallback.offline,true);assert.equal(calls,3);
 // Without a stored copy the failure propagates.
 store.clear();
 await assert.rejects(()=>api.sharedList('/church/home',{fresh:true}),/rede/);assert.equal(calls,4);
 // A failed fresh read does not poison the next successful one.
 reply=async()=>({data:{songs:[{id:'recovered'}]},offline:false});
 const recovered=await api.sharedList('/church/home',{fresh:true});assert.equal(recovered.data.songs[0].id,'recovered');assert.ok(!recovered.stale);
});
