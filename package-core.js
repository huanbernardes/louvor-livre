const packageRoles={backing_vocals:['Backing vocals','vocal'],vocals:['Voz principal','vocal'],metronome:['Click','click'],metronomo:['Click','click'],click:['Click','click'],guide:['Voz guia','guide'],guia:['Voz guia','guide'],bass:['Baixo','instrument'],lead:['Instrumento solo','instrument'],rhythm:['Base','instrument'],piano:['Piano','instrument'],keys:['Teclados','instrument'],strings:['Cordas','instrument'],wind:['Sopros','instrument'],kick:['Bumbo','instrument'],snare:['Caixa','instrument'],hat:['Chimbal','instrument'],toms:['Tons','instrument'],cymbals:['Pratos','instrument'],other_kit:['Outras peças da bateria','instrument'],other:['Outros','instrument']};
function packageFileInfo(name){
 const base=name.split(/[\\/]/).at(-1).replace(/\.[^.]+$/,''),suffix=/^(.*)-([A-G][#b]?)(?:[ _-]+(minor|major))?-(\d+(?:[,.]\d+)?)bpm(?:-\d+hz)?$/i.exec(base);
 const prefix=suffix?suffix[1]:base,matched=Object.keys(packageRoles).sort((a,b)=>b.length-a.length).find(role=>new RegExp('(?:^|[-_ ])'+role+'$','i').test(prefix));
 const roleName=base.normalize('NFD').replace(/[\u0300-\u036f]/g,'').replace(/_/g,' ');
 const title=matched?prefix.slice(0,prefix.length-matched.length).replace(/[-_ ]+$/,''):prefix,parts=title.split(/[|｜]/).map(t=>t.trim()),role=matched?packageRoles[matched]:/\b(guide|guia)\b/i.test(roleName)?['Voz guia','guide']:/\b(click|metronom[eo])\b/i.test(roleName)?['Click','click']:[base.replace(/_/g,' '),'instrument'];
 return {artist:parts.length>1?parts[0]:'',title:(parts.length>1?parts.slice(1).join(' · '):title).replace(/\s*\[[^\]]*\]\s*/g,' ').replace(/_/g,' ').trim(),key:suffix?suffix[2][0].toUpperCase()+suffix[2].slice(1)+(suffix[3]?.toLowerCase()==='minor'?'m':''):'',bpm:suffix?Number(suffix[4].replace(',','.')):null,label:role[0],role:role[1]};
}
function packageMetadata(zipName,files){
 const infos=files.map(f=>packageFileInfo(f.name)),first=infos[0]||{},meter=/(?:^|_)(\d{1,2})_(1|2|4|8|16|32)(?:\.zip)?$/i.exec(zipName),fallback=zipName.replace(/\.zip$/i,'').replace(/_[A-G][#b]?_(?:minor|major)_.*$/i,'').replace(/_/g,' ');
 return {title:first.title||fallback||'Nova multitrack',artist:first.artist||'',key:first.key||'',bpm:first.bpm||null,timeSignature:meter?meter[1]+'/'+meter[2]:'',tracks:infos,warnings:[...(infos.some(i=>i.role==='guide')?[]:['Este pacote não contém uma faixa identificada como voz guia.']), 'Partes da música só serão preenchidas se houver um arquivo louvor.json com essas marcações.']};
}
function packageSafePath(name){return name&&!name.startsWith('/')&&!name.includes('\\')&&!/^[a-z]:/i.test(name)&&!name.split('/').some(p=>p==='..'||p==='.')&&!/[\x00-\x1f]/.test(name)}
async function readPackageZip(blob,{maximumBytes=1024*1024*1024}={}){
 if(!blob.size||blob.size>2*1024*1024*1024)throw Error('Use um ZIP com até 2 GB.');
 const tailStart=Math.max(0,blob.size-65557),tail=new DataView(await blob.slice(tailStart).arrayBuffer());let eocd=-1;
 for(let i=tail.byteLength-22;i>=0;i--)if(tail.getUint32(i,true)===0x06054b50&&i+22+tail.getUint16(i+20,true)===tail.byteLength){eocd=i;break}
 if(eocd<0)throw Error('ZIP inválido ou incompleto.');const count=tail.getUint16(eocd+10,true),size=tail.getUint32(eocd+12,true),offset=tail.getUint32(eocd+16,true);
 if(tail.getUint16(eocd+4,true)||tail.getUint16(eocd+6,true)||tail.getUint16(eocd+8,true)!==count||count===65535||count>4096||size>2000000||offset+size>tailStart+eocd)throw Error('Este ZIP usa um formato não suportado (ZIP64 ou vários volumes).');
 const directory=new DataView(await blob.slice(offset,offset+size).arrayBuffer()),decoder=new TextDecoder(),entries=[];let at=0,total=0;const names=new Set();
 for(let i=0;i<count;i++){
  if(at+46>size||directory.getUint32(at,true)!==0x02014b50)throw Error('Índice do ZIP inválido.');const flags=directory.getUint16(at+8,true),method=directory.getUint16(at+10,true),crc=directory.getUint32(at+16,true),packed=directory.getUint32(at+20,true),bytes=directory.getUint32(at+24,true),nameBytes=directory.getUint16(at+28,true),extra=directory.getUint16(at+30,true),comment=directory.getUint16(at+32,true),local=directory.getUint32(at+42,true);
  if(at+46+nameBytes+extra+comment>size)throw Error('Nome inválido no ZIP.');const name=decoder.decode(new Uint8Array(directory.buffer,at+46,nameBytes));at+=46+nameBytes+extra+comment;
  if(name.startsWith('__MACOSX/')||['.DS_Store','Icon\r'].includes(name.split('/').at(-1)))continue;
  if(!packageSafePath(name))throw Error('O ZIP contém um caminho inválido.');if(name.endsWith('/')||name.startsWith('__MACOSX/'))continue;
  if(names.has(name))throw Error('Há arquivos repetidos no ZIP.');names.add(name);if(flags&1)throw Error('Use um ZIP sem senha.');if(![0,8].includes(method))throw Error('Use compactação ZIP padrão (armazenado ou Deflate).');
  total+=bytes;if(bytes>150*1024*1024||total>maximumBytes||local+30+packed>offset)throw Error('O pacote excede o limite de tamanho da importação.');
  const header=new DataView(await blob.slice(local,local+30).arrayBuffer());if(header.byteLength!==30||header.getUint32(0,true)!==0x04034b50||header.getUint16(8,true)!==method)throw Error('Cabeçalho de arquivo inválido.');const start=local+30+header.getUint16(26,true)+header.getUint16(28,true);if(start+packed>offset)throw Error('O arquivo ultrapassa o conteúdo do ZIP.');
  entries.push({name,size:bytes,packed,method,crc,source:blob.slice(start,start+packed)});
 }
 if(at!==size)throw Error('Índice do ZIP incompleto.');return entries;
}
const packageCrcTable=Array.from({length:256},(_,n)=>{for(let i=0;i<8;i++)n=n&1?0xedb88320^(n>>>1):n>>>1;return n>>>0});
async function extractPackageFile(entry,{signal}={}){
 if(signal?.aborted)throw new DOMException('Importação cancelada.','AbortError');let stream=entry.source.stream();
 if(entry.method===8){try{stream=stream.pipeThrough(new DecompressionStream('deflate-raw'))}catch{throw Error('Atualize o navegador para abrir este ZIP compactado.')}}
 const reader=stream.getReader(),chunks=[];let bytes=0,crc=0xffffffff;
 try{while(true){if(signal?.aborted)throw new DOMException('Importação cancelada.','AbortError');const {value,done}=await reader.read();if(done)break;bytes+=value.length;if(bytes>entry.size||bytes>150*1024*1024)throw Error('Arquivo descompactado maior que o declarado.');for(const valueByte of value)crc=packageCrcTable[(crc^valueByte)&255]^(crc>>>8);if(entry.method!==0)chunks.push(value)}}finally{await reader.cancel().catch(()=>{});reader.releaseLock()}
 if(bytes!==entry.size||((crc^0xffffffff)>>>0)!==entry.crc)throw Error('O arquivo '+entry.name+' está corrompido. Baixe o pacote novamente.');
 const extension=entry.name.split('.').at(-1).toLowerCase(),type={mp3:'audio/mpeg',wav:'audio/wav',m4a:'audio/mp4',ogg:'audio/ogg',flac:'audio/flac'}[extension]||'application/octet-stream';
 return entry.method===0?entry.source.slice(0,bytes,type):new Blob(chunks,{type});
}
function validatePackageInfo(info){
 if(!info||typeof info.sourceName!=='string'||!info.sourceName||info.sourceName.length>500||!Array.isArray(info.tracks)||!info.tracks.length||info.tracks.length>128||info.tracks.some(t=>!t||typeof t.id!=='string'||!/^[\w-]{1,100}$/.test(t.id)||typeof t.name!=='string'||!t.name||t.name.length>500||!['instrument','vocal','guide','click'].includes(t.role)||!Number.isInteger(t.bytes)||t.bytes<1||t.bytes>150*1024*1024||(t.duration!==undefined&&(!Number.isFinite(t.duration)||t.duration<=0||t.duration>3600)))||new Set(info.tracks.map(t=>t.id)).size!==info.tracks.length||typeof info.timeSignature!=='string'||(info.timeSignature&&!/^(?:[1-9]|1[0-2])\/(?:1|2|4|8|16|32)$/.test(info.timeSignature))||info.playback!=='stream')throw Error('Metadados do pacote inválidos.');return info;
}
