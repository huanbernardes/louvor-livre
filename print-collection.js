import {songCategory} from './song-identity.js';

export function printCollection(band){
 const songs=band.state.songs.map(s=>({id:s.id,title:s.title,artist:s.artist,category:songCategory(s.category??s.tag),path:'',tag:'',version:s.version,target:s.target,capo:s.capo||0,versions:Object.fromEntries(Object.entries(s.versions).map(([id,v])=>[id,{key:v.key,pre:v.pre}]))}));
 const lookup=new Map(songs.map(s=>[s.id,s]));
 const plans=band.state.plans.map(p=>({id:p.id,title:p.title,date:p.date,time:p.time,type:p.type,items:p.items.filter(i=>lookup.has(i.songId)).map(i=>{const song=lookup.get(i.songId);return {id:i.id,songId:i.songId,version:song.version,key:song.target||song.versions[song.version].key,note:''}})}));
 return {songs,plans,revision:band.revision||0};
}
