import test from 'node:test';import assert from 'node:assert/strict';import vm from 'node:vm';import {readFileSync} from 'node:fs';
test('updating chosen setlists preserves other snapshots and keeps legacy references recoverable',async()=>{
 const original={id:'song',title:'Antes',artist:'Equipe',key:'Bb',target:'Db',capo:3,chart:'Bb\nOriginal'},folders=[{id:'a',songs:[{id:'song',title:'Antes'}]},{id:'b',songs:[{id:'song',title:'Antes',snapshot:structuredClone(original)}]}];
 const api=vm.runInNewContext(readFileSync(new URL('./setlist-copies.js',import.meta.url),'utf8')+'\n({preserveSetlistCopies,updateSetlistCopies})',{structuredClone,personalPlaylists:()=>folders,changePlaylist:async(id,change)=>change(folders.find(f=>f.id===id))});
 await api.preserveSetlistCopies(original);await api.updateSetlistCopies({...original,title:'Depois',chart:'Bb\nEditada'},['a']);assert.equal(folders[0].songs[0].snapshot.chart,'Bb\nEditada');assert.deepEqual(folders[1].songs[0].snapshot,original);assert.equal(folders[0].songs[0].snapshot.target,'Db');assert.equal(folders[0].songs[0].snapshot.capo,3);assert.equal(original.chart,'Bb\nOriginal');
});
test('setlist export and import retain edited chart copies and reject invalid snapshots',async()=>{
 const saved=new Map(),env={savePlaylistBatch:async folders=>{for(const folder of folders)saved.set('folders.'+folder.id,JSON.stringify(folder))},structuredClone,youtubeId:()=>'',playlistPrefix:'folders.',uid:()=> 'imported',localStorage:{setItem:(key,value)=>saved.set(key,value),removeItem:key=>saved.delete(key)}};
 const source=readFileSync(new URL('./setlist-model.js',import.meta.url),'utf8').replace(/\bexport /g,'')+'\n'+readFileSync(new URL('./setlist-copies.js',import.meta.url),'utf8')+'\n'+readFileSync(new URL('./playlist-folders.js',import.meta.url),'utf8');
 const api=vm.runInNewContext(source+'\n({setlistSnapshot,validatePlaylistPackage,importPlaylistFile})',env),snapshot=api.setlistSnapshot({id:'song',title:'Teste',artist:'Equipe',key:'Bb',target:'Db',capo:3,chart:'Bb\nMinha edição'});
 const data={format:'louvor-setlists-1',folders:[{id:'a',title:'Pasta',songs:[{id:'song',title:'Teste',route:'musicas/song',snapshot}]}]};assert.doesNotThrow(()=>api.validatePlaylistPackage(data));await api.importPlaylistFile({size:1000,text:async()=>JSON.stringify(data)});assert.equal(JSON.parse(saved.get('folders.imported')).songs[0].snapshot.chart,snapshot.chart);
 data.folders[0].songs[0].snapshot.capo=12;assert.throws(()=>api.validatePlaylistPackage(data),/inválida/);
});
