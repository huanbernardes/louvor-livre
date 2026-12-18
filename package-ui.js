let packageImportBusy=false;
const importEntryBlob=(entry,options={})=>entry.directFile?Promise.resolve(entry.source):extractPackageFile(entry,options);
function packageAudioDuration(blob,signal){
 return new Promise((resolve,reject)=>{
  if(signal?.aborted){reject(new DOMException('Importação cancelada.','AbortError'));return}
  const audio=new Audio(),url=URL.createObjectURL(blob);let timer;
  const done=error=>{clearTimeout(timer);signal?.removeEventListener('abort',abort);audio.onloadedmetadata=null;audio.onerror=null;const duration=audio.duration;audio.removeAttribute('src');audio.load();URL.revokeObjectURL(url);error?reject(error):resolve(duration)};
  const abort=()=>done(new DOMException('Importação cancelada.','AbortError'));
  audio.onloadedmetadata=()=>done(!Number.isFinite(audio.duration)||audio.duration<=0||audio.duration>3600?Error('Use áudios com duração de até uma hora.'):null);audio.onerror=()=>done(Error('O navegador não reconheceu um dos áudios do pacote.'));timer=setTimeout(()=>done(Error('Tempo esgotado ao conferir o áudio.')),20000);signal?.addEventListener('abort',abort,{once:true});audio.preload='metadata';audio.src=url;audio.load();
 });
}
async function openPackageImport(){
 if(packageImportBusy){notice('Aguarde a importação atual.');return}
 if(!bandSession&&!churchUploadsAvailable&&location.protocol!=='file:'){
  modal('Enviar para o site','<p>Entre na sua banda para enviar uma única vez e disponibilizar os áudios para qualquer pessoa com o link, sem login.</p><button id="packageLogin" class="primary">Entrar na banda</button><button id="packageLocal">Importar somente neste aparelho</button>');
  $('packageLogin').onclick=()=>{dialog.close();location.hash='equipe'};
  $('packageLocal').onclick=()=>{dialog.close();openPackageImportLocal()};return;
 }
 return openPackageImportLocal();
}
async function openPackageImportLocal(){
 const guestOnline=!bandSession&&churchUploadsAvailable;
 if(bandSession&&(bandSession.offline||bandSession.role!=='leader')){notice('Entre como líder, com internet, para importar na banda.');return}
 modal('Importar música','<p>Escolha o ZIP ou os arquivos de áudio que você baixou. Os instrumentos, o click e a voz guia que já vierem no pacote serão importados juntos.</p><label class="packageDrop">Escolher ZIP ou áudio<input id="packageZip" type="file" accept=".zip,application/zip,audio/*,.mp3,.wav,.m4a,.ogg,.flac" multiple></label><p id="packageStatus" role="status"></p><p>Uma nova música será criada. Suas músicas atuais serão preservadas.</p>');
 $('packageZip').onchange=async e=>{
  const files=[...e.target.files],file=files[0];if(!file)return;const input=e.target;input.disabled=true;$('packageStatus').textContent='Conferindo os arquivos…';
  try{
   const isZip=/\.zip$/i.test(file.name);if(files.some(f=>/\.zip$/i.test(f.name))&&files.length!==1)throw Error('Escolha um ZIP por vez, ou somente arquivos de áudio.');
   const entries=isZip?await readPackageZip(file):files.map(source=>({name:source.name,size:source.size,source,directFile:true})),audio=entries.filter(f=>/\.(mp3|wav|m4a|ogg|flac)$/i.test(f.name));if(!input.isConnected||!dialog.open)return;
   if(audio.length>128&&entries.some(e=>/\/(?:Portugese|English|Spanish|French) Guides\//i.test(e.name))){await openSampleBank(file,entries);return}
   if(!audio.length||audio.length>128)throw Error('O ZIP deve conter entre 1 e 128 faixas MP3, WAV, M4A, OGG ou FLAC.');
   if(audio.some(f=>!f.size||f.size>(guestOnline?50000000:studioAudioLimit())))throw Error('Uma faixa excede o limite deste armazenamento: '+Math.floor(studioAudioLimit()/1000000)+' MB por arquivo.');
   const info=packageMetadata(file.name,audio);let sections=[],manifestSections=false,labelMarkers=[];
   const candidate=audio.find((entry,index)=>!['click','guide'].includes(info.tracks[index].role))||audio[0],firstBlob=await importEntryBlob(candidate),tags=await readAudioTags(firstBlob);applyImportTags(info,tags);let coverBlob=tags.coverBlob;
   const manifest=entries.find(f=>/(?:^|\/)louvor\.json$/i.test(f.name));let declaredCover='';
   if(manifest){if(manifest.size>1000000)throw Error('O arquivo louvor.json é grande demais.');const json=JSON.parse(await (await importEntryBlob(manifest)).text());applyImportTags(info,json);for(const k of ['timeSignature','chart'])if(json[k]!==undefined)info[k]=json[k];declaredCover=typeof json.cover==='string'?json.cover:'';if(json.sections!==undefined){sections=json.sections;manifestSections=true;info.warnings=info.warnings.filter(t=>!t.startsWith('Partes da música'))}}
   const labels=entries.find(f=>/(?:^|\/)(?:labels|marcadores|markers|partes)\.txt$/i.test(f.name)&&f.size<=64000);
   if(!manifestSections&&labels)labelMarkers=audioLabelMarkers(await(await importEntryBlob(labels)).text());
   const picture=entries.find(f=>/\.(jpe?g|png|webp)$/i.test(f.name)&&(declaredCover?f.name===declaredCover||f.name.endsWith('/'+declaredCover):/(?:^|\/)(?:cover|capa|folder|artwork)\.(jpe?g|png|webp)$/i.test(f.name)))||entries.filter(f=>/\.(jpe?g|png|webp)$/i.test(f.name)).find((f,i,all)=>all.length===1);
   if(picture&&picture.size<=10000000)coverBlob=await importEntryBlob(picture);info.cover=await importCover(coverBlob);
   const videoLink=entries.find(f=>/(?:^|\/)(?:youtube|video)(?:\.txt|\.url)$/i.test(f.name)&&f.size<=64000);
   if(!info.youtube&&videoLink){const text=await(await importEntryBlob(videoLink)).text(),urls=text.match(/https?:\/\/[^\s<>"']+/g)||[];for(const url of urls)if(youtubeId(url)){info.youtube='https://www.youtube.com/watch?v='+youtubeId(url);break}}
   const chartFile=entries.find(f=>/(?:^|\/)(?:cifra|letra|lyrics)\.txt$/i.test(f.name)&&f.size<=680000);if(!info.chart&&!info.lyrics&&chartFile)info.chart=await(await importEntryBlob(chartFile)).text();
   if(!input.isConnected||!dialog.open)return;
   const el=form('Conferir e importar',`<p><strong>${audio.length} faixas</strong> · ${Math.round(audio.reduce((n,f)=>n+f.size,0)/1000000)} MB · ${bandSession||guestOnline?'enviar para o site e disponibilizar para todos, sem login':'salvar somente neste aparelho; entre na banda para disponibilizar online'}</p><div class="twocol">${field('Música','title',info.title,'required maxlength="250"')}${field('Artista','artist',info.artist,'maxlength="250"')}</div><div class="twocol">${picker('Tom','key',selectKeys(info.key,true))}${field('BPM','bpm',info.bpm||'','type="number" min="1" max="400" step="1"')}</div>${field('Compasso','timeSignature',info.timeSignature,'maxlength="16" placeholder="Ex.: 4/4" pattern="[0-9]{1,2}/(1|2|4|8|16|32)"')}<details><summary>Ver as ${audio.length} faixas reconhecidas</summary><ul>${info.tracks.map(t=>'<li>'+esc(t.label)+'</li>').join('')}</ul></details>${info.warnings.map(w=>'<p class="packageInfo">'+esc(w)+'</p>').join('')}<p>As faixas serão abertas no tom original. A voz guia e o click usam os próprios áudios do pacote.</p><progress id="packageProgress" value="0" max="${audio.length}" hidden></progress><p id="packageProgressText" role="status"></p>`,async values=>{
    if(packageImportBusy)return;const controller=new AbortController(),expected=bandSession,active=()=>!controller.signal.aborted&&bandSession===expected&&el.isConnected&&dialog.open,abort=()=>controller.abort();let finished=false,draftCreated=false,guestImport=null;const saved=[];
    const song={id:uid(),path:'',title:values.title.trim(),artist:values.artist.trim(),tag:'Multitrack',version:'main',target:values.key,versions:{main:{key:values.key,pre:encodeChart(typeof info.chart==='string'?info.chart:info.lyrics||'')}},studio:{sections,package:{sourceName:file.name,playback:'stream',timeSignature:values.timeSignature.trim(),tracks:audio.map((f,i)=>({id:uid(),name:f.name,role:info.tracks[i].role,bytes:f.size}))}}};if(info.youtube)song.youtube=info.youtube;if(info.cover)song.cover=info.cover;if(info.albumTitle)song.albumTitle=info.albumTitle;if(values.bpm)song.bpm=Number(values.bpm);if(song.studio.package.timeSignature)song.studio.grid={beats:Number(song.studio.package.timeSignature.split('/')[0]),offset:0};validate({...db,songs:[...db.songs,song]});
    let chapterSections=[];const original=JSON.stringify(song),setStatus=text=>{if(el.isConnected)$('packageProgressText').textContent=text};
    packageImportBusy=true;dialog.addEventListener('close',abort,{once:true});el.querySelectorAll('input,select,button').forEach(c=>c.disabled=true);$('packageProgress').hidden=false;
    try{
     const estimate=await navigator.storage?.estimate?.();if(!expected&&!guestOnline&&estimate?.quota&&estimate.quota-estimate.usage<audio.reduce((n,f)=>n+f.size,0)*1.1)throw Error('Não há espaço suficiente neste navegador. Libere espaço ou use outro aparelho.');
     if(!active())throw new DOMException('Importação cancelada.','AbortError');
     // The band upload API requires the song to exist. Only this new draft is ever touched.
     if(guestOnline){guestImport=await bandApi('/open-import/start',{method:'POST',body:{song}});Object.assign(song,guestImport.song);}
     if(expected){if(!await commit(n=>n.songs.push(structuredClone(song)),active))throw Error('Não foi possível criar a música na banda.');draftCreated=true}
     for(let i=0;i<audio.length;i++){
      if(!active())throw new DOMException('Importação cancelada.','AbortError');setStatus('Importando '+(i+1)+' de '+audio.length+' · '+info.tracks[i].label);
      const blob=audio[i]===candidate?firstBlob:await importEntryBlob(audio[i],{signal:controller.signal}),duration=await packageAudioDuration(blob,controller.signal);if(!active())throw new DOMException('Importação cancelada.','AbortError');
      if(!manifestSections&&!chapterSections.length&&/\.mp3$/i.test(audio[i].name)){
       const metadata=audio[i]===candidate?tags:await readAudioTags(blob);
       chapterSections=importedSections(metadata.chapters,duration);
      }
      const meta=song.studio.package.tracks[i],extension=audio[i].name.split('.').at(-1),result=guestOnline?await (async()=>{const response=await fetch(guestImport.tracks[i].uploadUrl,{method:'PUT',headers:{'content-type':blob.type||'application/octet-stream'},body:blob});if(!response.ok)throw Error('Falha no envio. Tente novamente.');return {id:meta.id};})():await studioSave({id:meta.id,songId:song.id,name:info.tracks[i].label+'.'+extension,blob,singer:'',vocal:'',approved:true},Boolean(expected),true);const id=typeof result==='string'?result:result.id;saved.push(id);meta.id=id;meta.duration=duration;if(el.isConnected)$('packageProgress').value=i+1;
     }
     const duration=Math.max(...song.studio.package.tracks.map(t=>t.duration));
     if(!manifestSections){const labeled=importedSections(labelMarkers,duration);song.studio.sections=labeled.length?labeled:chapterSections}
     studioSections(song.studio.sections.map(s=>[s.start,s.end,s.name,s.text||''].join(';')).join('\n'),duration);
     if(guestOnline){if(!active())throw new DOMException('Importação cancelada.','AbortError');await bandApi('/open-import/finish',{method:'POST',body:{ticket:guestImport.ticket,song}});finished=true;dialog.close();location.hash='musicas/'+song.id;render();notice('Multitrack enviada. Todos já podem ouvir pelo link principal.');return;}
     if(!await commit(n=>{if(expected){const index=n.songs.findIndex(s=>s.id===song.id);if(index<0||JSON.stringify(n.songs[index])!==original)throw Error('A música mudou durante o envio. Atualize a biblioteca.');n.songs[index]=song}else n.songs.push(song)},active))throw Error('A importação não pôde ser concluída. Confira o aviso e tente novamente.');
     finished=true;if(expected&&bandSession===expected){setStatus('Disponibilizando o link público…');try{await bandApi('/share-song',{method:'POST',body:{songId:song.id}})}catch(error){notice('Importação salva na banda. '+error.message+' Abra Compartilhar áudios para tentar novamente.')}}dialog.close();if(location.hash!=='#musicas')await new Promise(resolve=>{window.addEventListener('hashchange',resolve,{once:true});location.hash='musicas'});else render();await openSongDetails(song.id);notice(audio.length+' faixas importadas. '+(song.studio.sections.length?song.studio.sections.length+' partes disponíveis no estúdio.':'A música está pronta na sua biblioteca.'));
    }finally{
     dialog.removeEventListener('close',abort);packageImportBusy=false;
     if(!finished){
      // Do not delete another user's changes or use another account's credentials.
      if(guestImport)try{await bandApi('/open-import/cancel',{method:'POST',body:{ticket:guestImport.ticket}})}catch{}
      let mayRemove=!expected&&!guestOnline;
      if(expected&&bandSession===expected&&draftCreated)mayRemove=await commit(n=>{const current=n.songs.find(s=>s.id===song.id);if(!current)return;if(JSON.stringify(current)!==original||n.plans.some(p=>p.items.some(i=>i.songId===song.id)))throw Error('O rascunho foi alterado e foi preservado.');n.songs=n.songs.filter(s=>s.id!==song.id)},()=>bandSession===expected);
      if(mayRemove)for(const id of saved)try{if(expected)await bandApi('/media/'+id,{method:'DELETE'});else await localAudio('readwrite',s=>s.delete(id))}catch{notice('Não foi possível limpar uma faixa desta importação. Seus arquivos originais estão preservados.')}
      if(el.isConnected){el.querySelectorAll('input,select,button').forEach(c=>c.disabled=false);setStatus('A importação não foi concluída. Você pode tentar novamente.');}
     }
    }
   },'Importar música');
  }catch(error){if(input.isConnected){input.disabled=false;$('packageStatus').textContent=error.message}}
 };
}
document.addEventListener('click',e=>{if(e.target.closest('[data-import-package],#importPackage'))openPackageImport()});
