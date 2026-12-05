// Read only a bounded ID3 header. No audio decoding or network lookup is needed.
function audioTagText(bytes){
 if(!bytes.length)return '';const encoding=bytes[0],data=bytes.subarray(1);try{return new TextDecoder(encoding===0?'windows-1252':encoding===1?'utf-16':encoding===2?'utf-16be':'utf-8').decode(data).replace(/\0/g,'').trim()}catch{return ''}
}
function audioZero(bytes,at,wide=false){for(let i=at;i<bytes.length-(wide?1:0);i+=wide?2:1)if(bytes[i]===0&&(!wide||bytes[i+1]===0))return i;return bytes.length}
async function readAudioTags(blob){
 const head=new Uint8Array(await blob.slice(0,10).arrayBuffer()),out={};if(head.length<10||String.fromCharCode(...head.subarray(0,3))!=='ID3'||![3,4].includes(head[3])||head[5]&0xc0)return out;
 const sync=(bytes,at)=>((bytes[at]&127)<<21)|((bytes[at+1]&127)<<14)|((bytes[at+2]&127)<<7)|(bytes[at+3]&127),size=sync(head,6);if(size>2*1024*1024||size+10>blob.size)return out;
 const bytes=new Uint8Array(await blob.slice(10,10+size).arrayBuffer()),view=new DataView(bytes.buffer);let at=0;
 while(at+10<=bytes.length){const name=String.fromCharCode(...bytes.subarray(at,at+4)),length=head[3]===4?sync(bytes,at+4):view.getUint32(at+4),flags=view.getUint16(at+8);if(!/^[A-Z0-9]{4}$/.test(name)||!length||at+10+length>bytes.length)break;const frame=bytes.subarray(at+10,at+10+length);at+=10+length;if(flags)continue;
  const field={TIT2:'title',TPE1:'artist',TALB:'albumTitle',TBPM:'bpm',TKEY:'key'}[name];if(field){const text=audioTagText(frame);if(text)out[field]=text;continue}
  if(name==='WXXX'){const wide=[1,2].includes(frame[0]),end=audioZero(frame,1,wide);const url=new TextDecoder('windows-1252').decode(frame.subarray(Math.min(frame.length,end+(wide?2:1)))).replace(/\0/g,'').trim();if(url)out.youtube=url}
  if(name==='WOAS'||name==='WOAF'){const url=new TextDecoder('windows-1252').decode(frame).replace(/\0/g,'').trim();if(url&&!out.youtube)out.youtube=url}
  if(name==='USLT'&&frame.length>4){const wide=[1,2].includes(frame[0]),end=audioZero(frame,4,wide),text=audioTagText(new Uint8Array([frame[0],...frame.subarray(Math.min(frame.length,end+(wide?2:1)))]));if(text.length<=680000)out.lyrics=text}
  if(name==='APIC'&&frame.length>5){const end=audioZero(frame,1),mime=new TextDecoder().decode(frame.subarray(1,end)),description=audioZero(frame,end+2,[1,2].includes(frame[0])),start=description+([1,2].includes(frame[0])?2:1);if(['image/jpeg','image/png','image/webp'].includes(mime)&&start<frame.length&&(!out.coverBlob||frame[end+1]===3))out.coverBlob=new Blob([frame.subarray(start)],{type:mime})}
 }
 return out;
}
async function importCover(blob){
 if(!blob?.size||blob.size>10*1024*1024)return '';let bitmap;
 try{bitmap=await createImageBitmap(blob);const canvas=document.createElement('canvas');canvas.width=canvas.height=320;const side=Math.min(bitmap.width,bitmap.height);canvas.getContext('2d').drawImage(bitmap,(bitmap.width-side)/2,(bitmap.height-side)/2,side,side,0,0,320,320);const result=canvas.toDataURL('image/webp',.82);return result.length<=180000?result:''}catch{return ''}finally{bitmap?.close()}
}
function applyImportTags(info,tags){
 for(const key of ['title','artist','albumTitle'])if(typeof tags[key]==='string'&&tags[key].trim()&&tags[key].length<=250)info[key]=tags[key].trim();
 const bpm=Number(tags.bpm);if(Number.isInteger(bpm)&&bpm>=1&&bpm<=400)info.bpm=bpm;
 if(typeof tags.key==='string'){const key=tags.key.replace(/\s*(minor|min)$/i,'m').replace(/\s*(major|maj)$/i,'').trim();if(keyOK(key))info.key=key}
 if(typeof tags.youtube==='string'&&youtubeId(tags.youtube))info.youtube='https://www.youtube.com/watch?v='+youtubeId(tags.youtube);
 if(typeof tags.lyrics==='string'&&tags.lyrics.length<=680000)info.lyrics=tags.lyrics;
 return info;
}
