const readerPreferenceKey='louvor.leitura.v1';
function readerPreferences(){try{const p=JSON.parse(localStorage.getItem(readerPreferenceKey)||'{}');return {fontSize:[13,15,17,19,21,23,25,27,29].includes(p.fontSize)?p.fontSize:17,speed:[1,2,3].includes(p.speed)?p.speed:2,color:['blue','green','violet','amber'].includes(p.color)?p.color:'blue',degrees:p.degrees===true,instrument:['keyboard','guitar','cavaco'].includes(p.instrument)?p.instrument:'keyboard'}}catch{return {fontSize:17,speed:2,color:'blue',degrees:false}}}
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
function mountReaderChord(host,name,song,options={}){
 const info=readerChord(name);if(!info){host.append(node('p','Diagrama indisponível para esta notação.'));return}
 const key=playingKey(song),harmony=readerHarmony(name,key),capo=Number(song.capo||0),preview=node('div','','readerChordPreview'),description=node('p',readerChordDescription(info),'readerChordDescription'),badge=node('p',harmony?harmony.degreeName+' · '+(harmony.scaleDegree?harmony.scaleDegree+'º grau':harmony.degree)+' de '+key:'Acorde fora de um tom definido','readerChordBadge'),notes=node('p',info.notes.map(readerNoteName).join(' · '),'readerChordNotes'),diagram=node('div','','readerDiagram'),switcher=node('div','','readerChordInstruments'),details=node('section','','readerChordDetails'),more=node('button','Ver detalhes','readerDetailsButton primary');
 let instrument=options.instrument||'keyboard';switcher.setAttribute('role','group');switcher.setAttribute('aria-label','Instrumento do acorde');
 for(const [id,title] of [['keyboard','Teclado'],['guitar','Violão'],['cavaco','Cavaco']]){const b=node('button',title);b.type='button';b.dataset.instrument=id;b.onclick=()=>{instrument=id;options.onInstrumentChange?.(id);draw()};switcher.append(b)}
 preview.append(description,badge,notes,diagram,switcher,more);host.append(preview,details);details.hidden=true;
 const expandedTable=node('div');
 const tonality=node('div','','readerHarmonyKey');tonality.append(node('small','Tonalidade atual'),node('strong',key+(key.endsWith('m')?' · menor':' · maior')));if(options.onChooseTone){const change=node('button','Alterar tom');change.type='button';change.onclick=options.onChooseTone;tonality.append(change)}details.append(tonality);
 function draw(){
  stopMusicPractice();diagram.replaceChildren();expandedTable.replaceChildren();for(const b of switcher.children)b.setAttribute('aria-pressed',String(b.dataset.instrument===instrument));
  if(instrument==='keyboard'){
   const keys=node('div','','readerKeyboard');keys.setAttribute('role','img');keys.setAttribute('aria-label','Teclas de '+name+': '+info.notes.map(readerNoteName).join(', '));
   const voicing=new Set(info.intervals.map(interval=>info.root+interval));
   for(let p=0;p<24;p++){const key=node('span','',voicing.has(p)?'isNote':'');key.classList.add([1,3,6,8,10].includes(p%12)?'blackKey':'whiteKey');keys.append(key)}diagram.append(keys);
   expandedTable.append(node('p','Baixo: '+readerNoteName(info.bassName)+'. Distribua as notas numa região confortável do teclado.'));
  }else{
   const shape=readerFingering(name,instrument);
   if(shape){diagram.append(readerFretboard(shape));const table=node('table'),body=node('tbody'),head=node('tr');for(const title of ['Corda','Casa','Nota'])head.append(node('th',title));body.append(head);
    shape.frets.forEach((f,i)=>{const row=node('tr');for(const value of [String(shape.frets.length-i),f<0?'Abafar':f===0?'Solta':String(f),f<0?'—':readerNoteName(sharp[(shape.tuning[i]+f)%12])])row.append(node('td',value));body.append(row)});table.append(body);expandedTable.append(table);
    if(instrument==='cavaco')expandedTable.append(node('p','Afinação grave → aguda: Ré · Sol · Si · Ré.'));
   }else diagram.append(node('p','Sem posição completa confortável. Veja as notas no teclado.'));
  }
 }draw();
 const formation=node('section','','readerFormation'),formationGrid=node('div','','readerFormationGrid');formation.append(node('h3','Como o acorde é formado'),formationGrid);
 for(const item of readerChordFormation(info)){const card=node('div');card.append(node('strong',item.degree),node('small',item.label),node('b',item.note));formationGrid.append(card)}details.append(formation);
 if(harmony){
  const field=node('section','','readerField'),fieldGrid=node('div','','readerFieldGrid');field.append(node('h3','No campo harmônico de '+key),fieldGrid);
  harmony.field.forEach((chord,i)=>{const card=node('div',null,i===harmony.fieldIndex?'isCurrent':'');card.append(node('strong',chord),node('small',['I','II','III','IV','V','VI','VII'][i]));fieldGrid.append(card)});
  const facts=node('div','','readerHarmonyFacts'),functionCard=node('section'),character=node('section');functionCard.append(node('h3','Função harmônica'),node('strong',harmony.function),node('p',harmony.description));character.append(node('h3','Caráter do acorde'),node('strong',readerChordDescription(info)),node('p',info.intervals.includes(3)?'A terça menor define a sonoridade menor.':info.intervals.includes(4)?'A terça maior define a sonoridade maior.':'A formação não contém uma terça maior ou menor.'));
  facts.append(functionCard,character);details.append(field,facts);
 }
 details.append(expandedTable);if(capo)details.append(node('p','Forma com capo '+capo+'. Som real: '+shift(name,capo,song.target||key)+'.'));
 const substitutions=readerSubstitutions(name,key);if(substitutions.length){const area=node('section','','readerSubstitutions'),list=node('div');area.append(node('h3','Substituições possíveis'),list,node('p','Acordes com função de referência e notas em comum. Confira a melodia e o baixo antes de substituir.'));for(const candidate of substitutions){const button=node('button');button.type='button';button.append(node('strong',candidate.name),node('small',candidate.shared+' notas em comum'));button.onclick=()=>options.onChooseChord?.(candidate.name);list.append(button)}details.append(area)}
 const tip=node('div','','readerHarmonyTip');tip.append(node('strong','Dica rápida'),node('p','Ouça o acorde dentro da progressão. Melodia, baixo e encadeamento definem sua função no trecho.'));details.append(tip);
 const listen=node('button','Ouvir acorde','readerListenChord');listen.type='button';details.append(listen);
 listen.onclick=async()=>{let ctx;try{stopMusicPractice();ctx=new AudioContext();const stop=()=>{practiceCleanup.delete(stop);ctx.close().catch(()=>{})};practiceCleanup.add(stop);await ctx.resume();if(!practiceCleanup.has(stop))return;[info.bass+48,...info.intervals.map(i=>60+info.root+i)].forEach((midi,i)=>practiceVoice(ctx,440*2**((midi+capo-69)/12),ctx.currentTime+i*.035,.9,.055,'triangle'));setTimeout(stop,1300)}catch{ctx?.close().catch(()=>{});notice('Não foi possível ouvir o acorde.')}};
 more.onclick=()=>{details.hidden=!details.hidden;preview.hidden=!details.hidden;host.closest('dialog')?.classList.toggle('isDetailed',!details.hidden);};
 const back=node('button','‹ Voltar ao acorde','readerDetailsBack');back.type='button';back.onclick=()=>{details.hidden=true;preview.hidden=false;host.closest('dialog')?.classList.remove('isDetailed')};details.prepend(back);
 return ()=>stopMusicPractice();
}
function mountReaderAudio(host,original,options={}){
 let objectURL='',disposed=false,generation=0;
 const title=node('h3','Ouvir junto da cifra'),body=node('div','','readerAudioBody'),status=node('p'),source=node('input'),label=node('label','YouTube'),attach=node('button','Vincular YouTube'),file=node('input'),fileLabel=node('label','MP3 ou outro áudio deste aparelho');
 const settings=node('details','','readerAudioSettings'),summary=node('summary','Anexar ou trocar música');
 source.type='url';source.placeholder='https://www.youtube.com/watch?v=…';source.setAttribute('aria-label','Link do YouTube');file.type='file';file.accept='audio/*,.mp3,.wav,.m4a,.ogg';fileLabel.append(file);label.append(source);settings.append(summary,label,attach,fileLabel);host.append(title,body,settings,status);
 const storage='louvor.audio-referencia.v1.'+options.scope+'.'+original.id;
 let saved='';try{saved=localStorage.getItem(storage)||''}catch{}
 function clear(){body.querySelectorAll('audio').forEach(a=>{a.pause();a.removeAttribute('src');a.load()});body.querySelectorAll('iframe').forEach(f=>f.src='about:blank');body.replaceChildren();if(objectURL){URL.revokeObjectURL(objectURL);objectURL=''}}
 function video(id){clear();const frame=document.createElement('iframe');frame.src='https://www.youtube-nocookie.com/embed/'+id+(options.autoplay?'?autoplay=1':'');frame.title='YouTube · '+original.title;frame.allow='autoplay; encrypted-media';frame.className='readerVideo';body.append(frame,node('small','YouTube exige o player visível e pode exibir anúncios. Para áudio sem vídeo, use um arquivo do aparelho.'))}
 const initial=youtubeId(saved)||options.video;if(initial){source.value='https://www.youtube.com/watch?v='+initial;video(initial)}
 for(const track of options.tracks||[]){const audio=document.createElement('audio');audio.controls=true;audio.preload='none';audio.src=options.audioBase+track.hash;const label=node('label',track.name);label.append(audio);body.append(label);if(options.autoplay&&options.tracks.length===1)void audio.play().catch(()=>{})}
 if(!initial&&!options.tracks?.length)settings.open=true;
 function audioFile(file,autoplay=false){clear();objectURL=URL.createObjectURL(file);const audio=document.createElement('audio');audio.controls=true;audio.preload='metadata';audio.src=objectURL;body.append(node('p',file.name),audio);if(autoplay)void audio.play().catch(()=>{})}
 readerAudioFile(storage).then(file=>{if(file&&!disposed&&!generation&&!saved){audioFile(file,options.autoplay);settings.open=false;status.textContent='Áudio guardado neste aparelho.'}}).catch(()=>{});
 attach.onclick=()=>{const id=youtubeId(source.value.trim());if(!id){status.textContent='Informe um link válido do YouTube.';return}generation++;video(id);try{localStorage.setItem(storage,source.value.trim());status.textContent='Referência salva neste aparelho.'}catch{status.textContent='Referência disponível só nesta leitura.'}};
 file.onchange=async()=>{const chosen=file.files[0];if(disposed||!chosen)return;if(chosen.size>150*1024*1024){status.textContent='Use um áudio de até 150 MB.';return}const current=++generation;audioFile(chosen);settings.open=false;status.textContent='Guardando áudio neste aparelho…';try{await readerAudioFile(storage,chosen);if(current!==generation)return;try{localStorage.removeItem(storage)}catch{}if(!disposed)status.textContent='Áudio salvo neste aparelho. Use o estúdio para compartilhar com a banda.'}catch{if(!disposed&&current===generation)status.textContent='Sem espaço para guardar. O áudio permanece disponível nesta leitura.'}};
 return ()=>{disposed=true;clear()};
}
