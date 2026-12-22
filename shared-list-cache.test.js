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
