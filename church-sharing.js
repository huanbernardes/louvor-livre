import {randomBytes} from 'node:crypto';
import {parseFragment} from 'parse5';
import {readFile} from 'node:fs/promises';
import path from 'node:path';
import {publicMedia} from './band-publication.js';

export function churchLink(band,renew=false){
 if(renew||!band.churchReadLink)band.churchReadLink=randomBytes(24).toString('hex');
 return band.churchReadLink;
}
const plain=html=>{
 const walk=n=>n.nodeName==='#text'?n.value:(n.childNodes||[]).map(walk).join('');
 return walk(parseFragment(html||''));
};
function readerSong(source,tracks){
 const version=source.versions[source.version],other=source.version==='main'?'simple':source.version==='simple'?'main':null,alt=source.versions[other];
 const song={id:source.id,title:source.title,artist:source.artist,key:version.key||'',chart:plain(version.pre),target:source.target,capo:source.capo||0,versionName:source.version==='simple'?'Simplificada':'Principal',tracks};
 if(alt)song.alternative={name:other==='simple'?'Simplificada':'Principal',key:alt.key,chart:plain(alt.pre)};
 if(source.bpm)song.bpm=source.bpm;
 if(source.privateChartSource)song.privateChartSource=structuredClone(source.privateChartSource);
 return song;
}

// Possession of this unlisted, revocable church link permits reading songs only.
export async function churchRequest({route,request,database,storage,directory}){
 const [, ,token,action,id]=route.split('/');
 const json=(value,status=200)=>Response.json(value,{status,headers:{'cache-control':'no-store','x-robots-tag':'noindex, nofollow','referrer-policy':'no-referrer'}});
 const band=token==='home'?database.bands.find(b=>b.id===database.churchHomeBandId):/^[a-f0-9]{48}$/.test(token||'')&&database.bands.find(b=>b.churchReadLink===token);
 if(!band||request.method!=='GET')return json({error:'Link da igreja indisponível. Peça o link atualizado ao responsável.'},404);
 const tracks=songId=>database.media.filter(m=>m.bandId===band.id&&m.songId===songId&&publicMedia(database,{mediaId:m.id,bandId:band.id,songId})).map(m=>({name:m.name,hash:m.id,size:m.size}));
 if(!action)return json({title:'Louvores da igreja',uploads:token==='home'&&Boolean(storage),songs:band.state.songs.map(s=>({id:s.id,title:s.title,artist:s.artist,key:s.versions[s.version].key||'',kind:s.versions[s.version].pre.trim()?'chart':'media',audioCount:tracks(s.id).length}))});
 if(action==='song'){
  const song=band.state.songs.find(s=>s.id===id);
  return song?json(readerSong(song,tracks(id))):json({error:'Música indisponível.'},404);
 }
 if(action==='audio'){
  const media=database.media.find(m=>m.id===id&&m.bandId===band.id);
  if(!media||!publicMedia(database,{mediaId:id,bandId:band.id,songId:media.songId}))return json({error:'Faixa indisponível.'},404);
  const headers={'cache-control':'no-store','x-robots-tag':'noindex, nofollow'};
  if(storage)return new Response(null,{status:302,headers:{...headers,location:await storage.signDownload(media.file)}});
  return new Response(await readFile(path.join(directory,'audio',media.file)),{headers:{...headers,'content-type':media.type,'x-content-type-options':'nosniff'}});
 }
 return json({error:'Recurso indisponível.'},404);
}
