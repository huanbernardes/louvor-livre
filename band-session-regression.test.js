import test from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import {readFileSync} from 'node:fs';

test('a valid admin session stays available when the band library fails, without using another account’s state',async()=>{
 const original={songs:[{id:'old'}],plans:[],people:[]};
 const session={user:{id:'admin'},role:'leader',band:{id:'church'}};
 const env={
  db:original,location:{protocol:'https:'},localStorage:{getItem:()=>null},FormData,
  emptyState:()=>({songs:[],plans:[],people:[]}),
  offlineBindIdentity:async()=>{},offlineRefreshAccess:async()=>{},
  notice:()=>{},validate:()=>{},storageFault:false,
  fetch:async route=>route.endsWith('/session')?Response.json(session):Response.json({error:'Biblioteca indisponível'},{status:503})
 };
 const source=readFileSync(new URL('./community.js',import.meta.url),'utf8');
 const api=vm.runInNewContext(source+'\n({initializeBand,bandCommit,session:()=>bandSession})',env);
 assert.equal((await api.initializeBand()).user.id,'admin');
 assert.equal(api.session().role,'leader');
 assert.equal(env.db.songs.length,0);
 assert.equal(original.songs.length,1);
 assert.equal(await api.bandCommit(()=>assert.fail('The unavailable library must not be edited')),false);
});
