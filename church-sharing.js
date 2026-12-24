import {voiceGuideState} from './dist/server/validate.js';
import {randomBytes} from 'node:crypto';
import {parseFragment} from 'parse5';
import {readFile} from 'node:fs/promises';
import path from 'node:path';
import {publicMedia} from './band-publication.js';
import {normalizedSongText} from './song-identity.js';
import {printCollection} from './print-collection.js';

export function churchLink(band,renew=false){
 if(renew||!band.churchReadLink)band.churchReadLink=randomBytes(24).toString('hex');
 return band.churchReadLink;
}
const plain=html=>{
 const walk=n=>n.nodeName==='#text'?n.value:(n.childNodes||[]).map(walk).join('');
 return walk(parseFragment(html||''));
};
const searchCategory=tag=>{
 const value=normalizedSongText(tag);
 if(value==='louvor')return 'Louvor';
 if(value==='adoracao')return 'Adoração';
 return '';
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
 if(action==='print')return json(printCollection(band));
 const tracks=songId=>database.media.filter(m=>m.bandId===band.id&&m.songId===songId&&publicMedia(database,{mediaId:m.id,bandId:band.id,songId})).map(m=>({name:m.name,hash:m.id,size:m.size}));
 if(!action){
  const terms=normalizedSongText(new URL(request.url).searchParams.get('search')?.slice(0,200)).split(/\s+/).filter(Boolean);
  const songs=band.state.songs.map((s,index)=>({source:s,id:s.id,title:s.title,artist:s.artist,key:s.target||s.versions[s.version].key||'',kind:s.versions[s.version].pre.trim()?'chart':'media',audioCount:tracks(s.id).length,addedOrder:index,category:searchCategory(s.tag)})).filter(s=>{if(!terms.length)return true;const text=normalizedSongText(s.title+' '+s.artist+' '+Object.values(s.source.versions).map(v=>plain(v.pre)).join(' '));return terms.every(term=>text.includes(term))}).map(({source,...song})=>song);
  return json({title:'Louvores da igreja',uploads:token==='home'&&Boolean(storage),songs});
 }
 if(action==='song'){
  const song=band.state.songs.find(s=>s.id===id);
  return song?json(readerSong(song,tracks(id))):json({error:'Música indisponível.'},404);
 }
 if(action==='studio'){
  const source=band.state.songs.find(s=>s.id===id);if(!source)return json({error:'Música indisponível.'},404);
  const available=tracks(id),ids=new Set(available.map(t=>t.hash));
  const song={id:source.id,title:source.title,artist:source.artist,path:'',tag:source.tag||'',version:source.version,target:source.target,capo:source.capo||0,versions:Object.fromEntries(Object.entries(source.versions).map(([v,chart])=>[v,{key:chart.key,pre:chart.pre}])),studio:{sections:source.studio?.sections||[]}};
  for(const key of ['bpm','cover','albumTitle'])if(source[key]!==undefined)song[key]=source[key];
  if(source.studio?.package)song.studio.package={...source.studio.package,tracks:source.studio.package.tracks.filter(t=>ids.has(t.id))};
  if(song.studio.package&&!song.studio.package.tracks.length)delete song.studio.package;
  if(source.studio?.grid)song.studio.grid=source.studio.grid;
  if(source.studio?.mixOutput)song.studio.mixOutput=source.studio.mixOutput;
  song.studio.outputRevision=source.studio?.outputRevision||0;
  if(source.studio?.guide?.renderId&&ids.has(source.studio.guide.renderId))song.studio.guide=source.studio.guide;
  const records=available.map(t=>{const media=database.media.find(m=>m.id===t.hash);return {id:t.hash,name:t.name,size:t.size,purpose:media.purpose||'',approved:true,mixRevision:media.mixRevision||0,...(media.sharedMix?{sharedMix:media.sharedMix}:{}),...(media.edits?{edits:media.edits}:{})}});
  return json({song,records,guideValid:voiceGuideState(source,database.media.filter(m=>m.bandId===band.id&&m.songId===id&&!m.pending)).valid,songs:band.state.songs.map(s=>({id:s.id,title:s.title}))});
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
