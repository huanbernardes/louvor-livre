import {createHash} from 'node:crypto';
import {parseFragment} from 'parse5';

const hash=value=>createHash('sha256').update(value).digest('hex');
const plain=html=>{
 const walk=n=>n.nodeName==='#text'?n.value:(n.childNodes||[]).map(walk).join('');
 return walk(parseFragment(html||''));
};
export function publicMedia(database,track){
 if(!track.mediaId)return null;
 const media=database.media.find(m=>m.id===track.mediaId&&m.bandId===track.bandId&&m.songId===track.songId);
 const source=database.bands.find(b=>b.id===media?.bandId)?.state.songs.find(s=>s.id===media.songId);
 if(!media||!source||media.pending||!media.approved||media.purpose==='guide-sample'||media.purpose==='guide-render'&&source.studio?.guide?.renderId!==media.id)return null;
 return media;
}

// Catalog entries reference the original upload. No audio is copied or uploaded again.
export function shareBandSong(database,bandId,songId,includeChart=false){
 const band=database.bands.find(b=>b.id===bandId),source=band?.state.songs.find(s=>s.id===songId);
 if(!source)throw Object.assign(Error('Música não encontrada.'),{status:404});
 const records=database.media.filter(m=>m.bandId===bandId&&m.songId===songId&&!m.pending&&m.approved&&m.purpose!=='guide-sample'&&(m.purpose!=='guide-render'||source.studio?.guide?.renderId===m.id));
 if(source.studio?.package?.tracks.some(t=>!records.some(m=>m.id===t.id)))throw Object.assign(Error('Aguarde todas as faixas do pacote terminarem de enviar.'),{status:409});
 if(!records.length&&(!includeChart||source.privateChartSource))throw Object.assign(Error('Adicione áudio a esta música antes de compartilhar.'),{status:400});
 const id='band-'+hash(bandId+'/'+songId).slice(0,40),catalog=database.catalog||=[],previous=catalog.find(s=>s.id===id);
 const version=source.versions[source.version];
 const entry={id,title:source.title,artist:source.artist,key:version.key||'',chart:'',video:'',club:'',tracks:records.map(m=>({hash:hash(bandId+'/'+m.id),name:m.name,size:m.size,mediaId:m.id,bandId,songId}))};
 if(!source.privateChartSource){
  if(includeChart){
   entry.chart=plain(version.pre);entry.target=source.target;entry.capo=source.capo||0;
   const other=source.version==='main'?'simple':source.version==='simple'?'main':null,alt=source.versions[other];
   entry.versionName=source.version==='simple'?'Simplificada':'Principal';
   if(alt)entry.alternative={name:other==='simple'?'Simplificada':'Principal',key:alt.key,chart:plain(alt.pre)};
  }else if(previous){for(const key of ['chart','alternative','target','capo','versionName'])if(previous[key]!==undefined)entry[key]=previous[key]}
 }
 const index=catalog.findIndex(s=>s.id===id);if(index<0)catalog.push(entry);else catalog[index]=entry;
 return {id,tracks:records.length};
}
