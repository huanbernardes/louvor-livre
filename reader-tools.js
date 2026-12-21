const readerPreferenceKey='louvor.leitura.v1';
function readerPreferences(){try{const p=JSON.parse(localStorage.getItem(readerPreferenceKey)||'{}');return {fontSize:[13,15,17,19,21,23,25,27,29].includes(p.fontSize)?p.fontSize:17,speed:[1,2,3].includes(p.speed)?p.speed:2,color:['blue','green','violet','amber'].includes(p.color)?p.color:'blue',degrees:p.degrees===true}}catch{return {fontSize:17,speed:2,color:'blue',degrees:false}}}
function saveReaderPreferences(value){try{localStorage.setItem(readerPreferenceKey,JSON.stringify(value));return true}catch{return false}}
function readerFretboard(shape){
 const positive=shape.frets.filter(f=>f>0),start=positive.length&&Math.max(...positive)>4?Math.min(...positive):1,count=shape.frets.length,svg=document.createElementNS('http://www.w3.org/2000/svg','svg');
 svg.setAttribute('viewBox','0 0 230 190');svg.setAttribute('role','img');svg.setAttribute('aria-label','Casas por corda, grave para aguda: '+shape.frets.map(f=>f<0?'abafada':f).join(', '));svg.classList.add('readerFretboard');
 const x=i=>45+i*145/(count-1);let markup='';
 for(let fret=0;fret<=4;fret++)markup+='<path d="M45 '+(40+fret*30)+'H190" stroke="currentColor" stroke-width="'+(fret===0&&start===1?4:1)+'"/>';
 for(let i=0;i<count;i++){const f=shape.frets[i];markup+='<path d="M'+x(i)+' 40V160" stroke="currentColor"/>';
  markup+='<text x="'+x(i)+'" y="22" text-anchor="middle" fill="currentColor" font-size="13">'+(f<0?'×':f===0?'○':'')+'</text>';
  if(f>0)markup+='<circle cx="'+x(i)+'" cy="'+(55+(f-start)*30)+'" r="9" fill="currentColor"/>';
  markup+='<text x="'+x(i)+'" y="184" text-anchor="middle" fill="currentColor" font-size="12">'+(count-i)+'</text>';
 }markup+='<text x="12" y="60" fill="currentColor" font-size="12">'+start+'ª</text>';svg.innerHTML=markup;return svg;
}
async function readerAudioFile(key,value){
 const database=await new Promise((resolve,reject)=>{const request=indexedDB.open('louvor.reader.audio.v1',1);request.onupgradeneeded=()=>request.result.createObjectStore('files');request.onsuccess=()=>resolve(request.result);request.onerror=()=>reject(request.error)});
 try{return await new Promise((resolve,reject)=>{const tx=database.transaction('files',value===undefined?'readonly':'readwrite'),store=tx.objectStore('files'),request=value===undefined?store.get(key):value===null?store.delete(key):store.put(value,key);tx.oncomplete=()=>resolve(request.result);tx.onabort=()=>reject(tx.error);tx.onerror=()=>{}})}finally{database.close()}
}
function mountReaderChord(host,name,song){
 const info=readerChord(name);if(!info){host.append(node('p','Diagrama indisponível para esta notação.'));return}
 const capo=Number(song.capo||0),key=playingKey(song),heading=node('h3',name),notes=node('p','Notas: '+info.notes.join(' · ')),label=node('label','Instrumento'),select=node('select'),diagram=node('div','','readerDiagram');
 for(const [id,title] of [['keyboard','Teclado'],['guitar','Violão / guitarra'],['cavaco','Cavaquinho']])select.add(new Option(title,id));
 label.append(select);host.append(heading,notes,label,diagram);
 if(capo)host.append(node('p','Forma escrita com capo na '+capo+'ª casa. Som real: '+shift(name,capo,song.target||key)+'.'));
 function draw(){
  stopMusicPractice();diagram.replaceChildren();
  if(select.value==='keyboard'){
   const keys=node('div','','readerKeyboard');keys.setAttribute('role','img');keys.setAttribute('aria-label','Teclas de '+name+': '+info.notes.join(', '));
   for(let p=0;p<24;p++){const key=node('span',sharp[p%12],info.pitches.includes(p%12)?'isNote':'');key.classList.add([1,3,6,8,10].includes(p%12)?'blackKey':'whiteKey');keys.append(key)}
   diagram.append(keys,node('p','Toque '+info.bassName+' no baixo; distribua as demais notas na região confortável.'));
  }else{
   const shape=readerFingering(name,select.value);
   if(shape){const table=node('table'),body=node('tbody'),head=node('tr');for(const title of ['Corda (grave → aguda)','Casa','Nota'])head.append(node('th',title));body.append(head);
    shape.frets.forEach((f,i)=>{const row=node('tr');for(const value of [String(shape.frets.length-i),f<0?'Abafar':f===0?'Solta':String(f),f<0?'—':sharp[(shape.tuning[i]+f)%12]])row.append(node('td',value));body.append(row)});table.append(body);diagram.append(readerFretboard(shape),table);
    if(select.value==='cavaco')diagram.append(node('p','Afinação: Ré · Sol · Si · Ré (grave → aguda).'));
   }else diagram.append(node('p','Não há posição completa confortável nesta afinação. Confira as notas no teclado.'));
  }
 }select.onchange=draw;draw();
 const listen=node('button','Ouvir acorde');listen.type='button';host.append(listen);
 listen.onclick=async()=>{let ctx;try{stopMusicPractice();ctx=new AudioContext();const stop=()=>{practiceCleanup.delete(stop);ctx.close().catch(()=>{})};practiceCleanup.add(stop);await ctx.resume();if(!practiceCleanup.has(stop))return;[info.bass+48,...info.pitches.map(p=>60+p)].forEach((midi,i)=>practiceVoice(ctx,440*2**((midi+capo-69)/12),ctx.currentTime+i*.035,.9,.055,'triangle'));setTimeout(stop,1300)}catch{ctx?.close().catch(()=>{});notice('Não foi possível ouvir o acorde.')}};
 const harmony=readerHarmony(name,key);if(harmony){const area=node('section','','readerHarmony');area.append(node('h3','Contexto harmônico · '+key),node('p','Grau '+harmony.degree+' · '+harmony.function),node('p',harmony.description),node('p',harmony.field.join('  ·  ')));host.append(area)}
 return ()=>stopMusicPractice();
}
function mountReaderAudio(host,original,options={}){
 let objectURL='',disposed=false,generation=0;
 const title=node('h3','Ouvir junto da cifra'),body=node('div','','readerAudioBody'),status=node('p'),source=node('input'),label=node('label','YouTube'),attach=node('button','Vincular YouTube'),file=node('input'),fileLabel=node('label','MP3 ou outro áudio deste aparelho');
 source.type='url';source.placeholder='https://www.youtube.com/watch?v=…';source.setAttribute('aria-label','Link do YouTube');file.type='file';file.accept='audio/*,.mp3,.wav,.m4a,.ogg';fileLabel.append(file);label.append(source);host.append(title,body,label,attach,fileLabel,status);
 const storage='louvor.audio-referencia.v1.'+options.scope+'.'+original.id;
 let saved='';try{saved=localStorage.getItem(storage)||''}catch{}
 function clear(){body.querySelectorAll('audio').forEach(a=>{a.pause();a.removeAttribute('src');a.load()});body.querySelectorAll('iframe').forEach(f=>f.src='about:blank');body.replaceChildren();if(objectURL){URL.revokeObjectURL(objectURL);objectURL=''}}
 function video(id){clear();const frame=document.createElement('iframe');frame.src='https://www.youtube-nocookie.com/embed/'+id;frame.title='YouTube · '+original.title;frame.allow='autoplay; encrypted-media';frame.className='readerVideo';body.append(frame,node('small','YouTube exige o player visível e pode exibir anúncios. Para áudio sem vídeo, use um arquivo do aparelho.'))}
 const initial=youtubeId(saved)||options.video;if(initial){source.value='https://www.youtube.com/watch?v='+initial;video(initial)}
 for(const track of options.tracks||[]){const audio=document.createElement('audio');audio.controls=true;audio.preload='none';audio.src=options.audioBase+track.hash;const label=node('label',track.name);label.append(audio);body.append(label)}
 function audioFile(file){clear();objectURL=URL.createObjectURL(file);const audio=document.createElement('audio');audio.controls=true;audio.preload='metadata';audio.src=objectURL;body.append(node('p',file.name),audio)}
 readerAudioFile(storage).then(file=>{if(file&&!disposed&&!generation&&!saved){audioFile(file);status.textContent='Áudio guardado neste aparelho.'}}).catch(()=>{});
 attach.onclick=()=>{const id=youtubeId(source.value.trim());if(!id){status.textContent='Informe um link válido do YouTube.';return}generation++;video(id);try{localStorage.setItem(storage,source.value.trim());status.textContent='Referência salva neste aparelho.'}catch{status.textContent='Referência disponível só nesta leitura.'}};
 file.onchange=async()=>{const chosen=file.files[0];if(disposed||!chosen)return;if(chosen.size>150*1024*1024){status.textContent='Use um áudio de até 150 MB.';return}const current=++generation;audioFile(chosen);status.textContent='Guardando áudio neste aparelho…';try{await readerAudioFile(storage,chosen);if(current!==generation)return;try{localStorage.removeItem(storage)}catch{}if(!disposed)status.textContent='Áudio salvo neste aparelho. Use o estúdio para compartilhar com a banda.'}catch{if(!disposed&&current===generation)status.textContent='Sem espaço para guardar. O áudio permanece disponível nesta leitura.'}};
 return ()=>{disposed=true;clear()};
}
