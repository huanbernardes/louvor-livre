const studioColors=['#48b5a0','#7395ec','#bc8be4','#e0b458','#df89a5','#66b5d3'];
let continueStageRoute='', preparedEntry=null, mobileStage=false, mixLocked=false;
function trackColor(name){
 const label=name.normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase().replace(/_/g,' ');
 const families=[
  [/\b(click|metronom[eo])\b/,'#ffd166'],
  [/\b(guia|guide)\b/,'#ff8fba'],
  [/\b(baixo|bass)\b/,'#49d0af'],
  [/\b(bgvs?|backing|coral)\b/,'#ba9aff'],
  [/\b(drums?|bateria|bumbo|kick|snare|caixa|chimbal|hat|toms?|pratos|cymbals)\b/,'#ff985f'],
  [/\b(teclados?|keys|piano|pad|synth)\b/,'#76aeff'],
  [/\b(guitarras?|guitars?|violao|base|rhythm)\b/,'#a9d668'],
  [/\b(voz|vocals?|vocalista)\b/,'#69daeb']
 ];
 const family=families.find(([pattern])=>pattern.test(label));
 if(family)return family[1];
 let hash=0;for(const char of label)hash=(Math.imul(hash,31)+char.charCodeAt(0))>>>0;
 return studioColors[hash%studioColors.length];
}
async function studioPage(song){
 const generation=studioGeneration;
 if(!song){main.innerHTML=heading('Seu estúdio começa com uma música','Importe um pacote ZIP para começar a ensaiar.')+'<button class="primary" data-import-package>Importar música</button>'+btn('Adicionar cifra','newSong');return}
 const streaming=song.studio?.package?.playback==='stream';
 const sharedRepertoire=sharedStudio?.repertoire;
 const returnPlan=sharedRepertoire?null:plan(query()[2]);
 const itemIndex=returnPlan?.items.findIndex(i=>query()[3]?i.id===query()[3]:i.songId===song.id)??-1;
 const nextItem=itemIndex>=0?returnPlan.items[itemIndex+1]:null;
 const nextRoute=nextItem?'estudio/'+nextItem.songId+'/'+returnPlan.id+'/'+nextItem.id:'';

 main.innerHTML=link(returnPlan||sharedRepertoire?'Voltar ao repertório':'Voltar à biblioteca',sharedRepertoire?'cultos/'+sharedRepertoire.plan.id:returnPlan?'cultos/'+returnPlan.id:'musicas','back')+
 '<header class="studioHero"><span class="studioEyebrow">ESTÚDIO MULTITRACK</span>'+heading(song.title,[song.artist,'Tom '+(song.target||'—'),song.bpm?song.bpm+' BPM':'',song.studio?.package?.timeSignature||''].filter(Boolean).join(' · '),`<button data-song-details="${song.id}">Detalhes da música</button>` )+'</header>'+
 `<div class="studioTop"><button class="primary" data-import-package>Importar música</button><button id="stageView" aria-pressed="false">Foco na reprodução</button><button id="mixLock" aria-pressed="false">Bloquear mixagem</button><button id="studioOptions" aria-expanded="false">Mais opções</button><label class="studioSong">NO ESTÚDIO<select id="studioSong">${(sharedStudio?.songs||db.songs).map(s=>opt(s.id,s.title,song.id)).join('')}</select></label><label class="uploadButton">${icon('plus')} ${bandSession?'Enviar faixas e compartilhar':'Importar faixas neste aparelho'}<input id="audioFiles" type="file" accept="audio/*,.mp3,.wav,.ogg,.m4a,.flac" multiple></label><button data-sample-bank>Sons de guia e click</button></div>
 <p id="sharedMixStatus" class="studioMixStatus" role="status" hidden></p><section class="audioWorkspace panel"><div class="studioSummary"><div class="studioTime"><output id="studioClock" aria-live="off">0:00</output><small id="studioDuration">TEMPO · 0:00</small></div><div class="studioCurrent"><span class="eyebrow">PARTE ATUAL</span><strong id="currentPart">Pronto para ensaiar</strong></div><span id="nextPart" class="stageUpcoming"></span><span id="trackCount" class="trackCount">0 faixas</span></div>
 <div class="studioOutput"><label>Saída de áudio <select id="studioOutput"><option value="stereo">Estéreo · ensaio</option><option value="split">L · Retorno / R · PA</option></select></label><p id="studioRouting" role="status"></p><details class="outputCheck"><summary>Testar saídas</summary><p>Com a música pausada, toque em um canal para ouvir um sinal curto.</p><button id="checkBoth">Testar L/R</button> <button id="checkLeft">L · Esquerda</button> <button id="checkRight">R · Direita</button><output id="channelStatus" role="status"></output></details></div>
 <div class="timelineControls zoomControls"><button id="compactView" aria-pressed="false">Visão compacta</button><button id="zoomOut" aria-label="Diminuir zoom">−</button><output id="zoomLabel">100%</output><button id="zoomIn" aria-label="Aumentar zoom">+</button></div><div class="studioPitchTools"><label>Tom do áudio<select id="studioPitch">${Array.from({length:13},(_,i)=>i-6).map(n=>opt(n,n===0?'Original':(n>0?'+':'')+n+' semitons',0)).join('')}</select></label><button id="studioOriginal">Tom e velocidade originais</button><output id="studioPitchState" aria-live="polite"></output><span id="studioPitchProgress" role="status" hidden></span><button id="cancelPitch" hidden>Cancelar processamento</button></div><div class="stageTransport"><button id="prepareStage" hidden>Preparar palco sincronizado</button><label id="jumpModeLabel" hidden>Ir para a parte <select id="jumpMode"><option value="now">Agora</option><option value="bar">No próximo compasso</option></select></label><button id="sectionRepeat" hidden>Repetir esta parte</button><output id="stageStatus" role="status"></output></div><div id="studioParts" class="studioParts"></div><p class="studioNote" id="guideRecognition" hidden></p>
 <div id="studioLoading" class="studioLoading"><span>Preparando o estúdio…</span><progress id="studioLoadProgress" max="1" value="0" aria-label="Carregamento das faixas"></progress></div>
 <div class="timelineScroll" id="timelineScroll" tabindex="0" aria-label="Linha do tempo das faixas"><div class="timelineBoard" id="timelineBoard"><div class="timelineHeader"><div class="trackHeader">FAIXAS <span>Volume · Mudo · Solo</span></div><div id="timelineRuler" class="timelineLane timelineRuler"></div></div><div id="studioTracks"></div></div></div>
 <div class="studioEmpty" id="studioEmpty" hidden><span>${icon('headphones')}</span><h2>O som da sua banda, faixa por faixa.</h2><p>Importe os arquivos prontos para começar.</p><button data-import-package>Importar música</button></div>
 <div class="studioLyrics" id="studioLyric"></div>
 <div class="transportBar"><div class="transportPlayback"><button id="studioStart" aria-label="Voltar ao início">${icon('rewind')}</button><button id="studioBack" aria-label="Voltar cinco segundos">−5s</button><button class="primary playControl" id="studioPlay" disabled aria-label="Tocar">${icon('play')}</button><button id="studioForward" aria-label="Avançar cinco segundos">+5s</button><button id="studioLoop" aria-pressed="false" aria-label="Repetir parte">${icon('repeat')}</button></div><input id="studioSeek" type="range" min="0" max="1" step=".01" value="0" aria-label="Posição da música"><label>Velocidade<select id="studioRate">${[.5,.75,1,1.25,1.5].map(n=>opt(n,n+'×',1)).join('')}</select></label><label class="masterControl">Saída<input id="studioMaster" type="range" min="0" max="1" step=".01" value=".85" aria-label="Volume geral"></label></div></section>
 <p id="studioError" class="error" role="status"></p><p class="studioNote">A guia e o click que vierem no pacote tocam junto com os instrumentos. Partes disponíveis no arquivo aparecem automaticamente acima das faixas.</p>
 <div class="studioFileActions"><button id="studioDownload">Baixar faixas</button></div>`;
 if(sharedStudio){main.querySelector('.uploadButton').style.display='none';$('audioFiles').disabled=true;main.querySelector('[data-sample-bank]').style.display='none';main.querySelector('[data-song-details]').onclick=()=>location.hash='musicas/'+song.id;}
 $('studioSong').onchange=e=>location.hash='estudio/'+e.target.value;
 if(bandSession&&!bandSession.offline){const download=document.createElement('button');download.id='downloadOfflineSong';download.textContent='Baixar para ensaio offline';$('studioSong').closest('.studioTop').append(download);bindOfflineDownload(download,[song.id]);}
 const error=e=>{if(generation===studioGeneration&&$('studioError'))$('studioError').textContent=e.message||String(e)};
 const run=async fn=>{try{return await fn()}catch(e){error(e)}};
 const incoming=preparedEntry?.route===query().join('/')&&preparedEntry.scope===bandSession?preparedEntry:null;
 if(preparedEntry&&!incoming)void preparedEntry.mixer.close();
 preparedEntry=null;
 let mixer;try{mixer=incoming?.mixer||(streaming?new StudioMediaMixer(new AudioContext()):new StudioMixer(new AudioContext()));mixer.master.gain.value=.85}catch{error(Error('Web Audio não está disponível neste navegador.'));return}
 mixer.onerror=error;main.querySelector('.audioWorkspace').insertBefore(main.querySelector('.transportBar'),$('timelineScroll'));
 main.classList.add('simpleStudio');$('studioOptions').onclick=()=>{const open=main.classList.toggle('showStudioOptions');$('studioOptions').setAttribute('aria-expanded',String(open));$('studioOptions').textContent=open?'Menos opções':'Mais opções';drawRuler();clock()};
 if(streaming){main.classList.add('streamingStudio');main.querySelector('.studioNote').textContent='Pacote no tom original. Ajuste os volumes, Mudo e Solo. A reprodução leve é para ensaio; saltos e repetições podem ter uma pequena pausa.';}
 const session={mixer,records:[],section:null,recording:false,zoom:24,busy:false,loading:true,exporting:false};studioSession=session;
 const alive=()=>generation===studioGeneration;
 if(sharedStudio&&!sharedStudio.offline){const history=node('button','Histórico da mixagem');history.type='button';history.onclick=()=>run(async()=>{mixer.pause();history.disabled=true;try{await Promise.all([...sharedStudio.records.map(r=>r.mixQueue),sharedStudio.outputMix.mixQueue].filter(Boolean));if(alive())await openSharedHistory('mixes',song.id)}finally{if(alive())history.disabled=false}});main.querySelector('.studioTop').append(history);}
 const output=$('studioOutput'),routing=$('studioRouting');
 let pendingMix=0,mixError='';
 async function saveMix(state,changes){
  if(sharedStudio?.offline){const status=$('sharedMixStatus');status.hidden=false;status.textContent='Ajuste temporário neste uso offline. A cópia preparada mantém a mixagem salva.';return;}
  const status=$('sharedMixStatus');status.hidden=false;if(!pendingMix)mixError='';pendingMix++;status.textContent='Salvando mixagem para todos…';
  try{await persistSharedMix(song.id,state,changes)}catch(e){mixError='Mixagem não salva: '+e.message}
  finally{pendingMix--;if(alive()&&!pendingMix)status.textContent=mixError||'Mixagem salva para todos no Louvor.'}
 }
 function describeOutput(){
  const privateTracks=session.records.filter(r=>mixer.tracks.find(t=>t.id===r.id)?.monitorOnly).map(r=>r.name);
  routing.textContent=mixer.splitOutput?'L → Retorno: '+(privateTracks.length?privateTracks.join(', '):'nenhuma faixa selecionada')+'. R → PA: instrumentos e vozes. As faixas atribuídas ao retorno ficam fora do PA. Para usar pan no fone, selecione Estéreo.':'Os dois canais reproduzem a mistura de ensaio.';
  main.classList.toggle('splitStudio',Boolean(mixer.splitOutput));
 }
 let stopTone=null,testSequence=0;
 function stopChannelTest(){
  testSequence++;stopTone?.();stopTone=null;
  if(alive())$('channelStatus').textContent='';
 }
 for(const [id,side] of [['checkLeft',-1],['checkRight',1]]){
  $(id).onclick=()=>run(async()=>{
   stopChannelTest();const sequence=testSequence;
   if(mixer.playing||session.busy)return;
   await mixer.context.resume();
   if(!alive()||sequence!==testSequence||mixer.playing||session.busy)return;
   const channel=side<0?'esquerdo':'direito';
   $('channelStatus').textContent='Tocando no canal '+channel;
   stopTone=mixer.testChannel(side,()=>{
    if(!alive()||sequence!==testSequence)return;
    stopTone=null;$('channelStatus').textContent='Fim do sinal no canal '+channel;
   });
  });
 }
 function changeOutput(){
  stopChannelTest();
  mixer.pause();
  try{mixer.setSplitOutput(output.value==='split');try{localStorage.setItem('louvor.studio.saida',output.value)}catch{}}
  catch(err){output.value=mixer.splitOutput?'split':'stereo';error(err)}
  $('checkLeft').textContent=mixer.splitOutput?'L · Retorno':'L · Esquerda';
  $('checkRight').textContent=mixer.splitOutput?'R · PA':'R · Direita';
  describeOutput();
 }
 if(sharedStudio)output.value=song.studio?.mixOutput||'stereo';else try{if(localStorage.getItem('louvor.studio.saida')==='split')output.value='split'}catch{}
 changeOutput();output.onchange=()=>{changeOutput();if(sharedStudio)void saveMix(sharedStudio.outputMix,{output:output.value})};
 $('checkBoth').onclick=()=>run(async()=>{
  stopChannelTest();const seq=testSequence;
  if(mixer.playing||session.busy){notice('Pause a música para testar as saídas.');return}
  await mixer.context.resume();
  function signal(side){
   if(!alive()||seq!==testSequence||mixer.playing)return;
   $('channelStatus').textContent=side<0?'Esquerda · L':'Direita · R';
   stopTone=mixer.testChannel(side,()=>{if(!alive()||seq!==testSequence)return;if(side<0)signal(1);else{stopTone=null;$('channelStatus').textContent='Teste L/R concluído'}});
  }
  signal(-1);
 });
 function setStageView(){
  main.querySelector('.audioWorkspace').classList.toggle('liveStage',mobileStage);
  $('stageView').setAttribute('aria-pressed',String(mobileStage));
  $('stageView').textContent=mobileStage?'Mostrar edição':'Foco na reprodução';
 }
 $('stageView').onclick=()=>{mobileStage=!mobileStage;setStageView();drawRuler();clock()};
 setStageView();
 function updateMixLock(){
  $('mixLock').setAttribute('aria-pressed',String(mixLocked));
  $('mixLock').textContent=mixLocked?'Desbloquear mixagem':'Bloquear mixagem';
  main.querySelectorAll('#studioMaster,#studioOutput,.trackMove,.trackMute,.trackSolo,.trackVolume,.trackPan input,.trackRoute select').forEach(control=>control.disabled=mixLocked);
 }
 $('mixLock').onclick=()=>{mixLocked=!mixLocked;updateMixLock();clock()};
 updateMixLock();
 let standby=null,handedOff=false;
 const preloadAbort=new AbortController();
 async function preloadNext(){
  if(!nextItem||!alive())return;
  const next=studioMusic(nextItem.songId),label=$('nextEntry'),light=next.studio?.package?.playback==='stream';
  const prefix=label.textContent+' · ';
  label.textContent=prefix+'Carregando faixas';
  try{
   const records=await studioTracks(next.id);
   if(!alive())return;
   if(!records.some(r=>r.purpose!=='guide-sample')||next.studio?.package?.tracks.some(t=>!records.some(r=>r.id===t.id)))throw Error();
   standby=light?new StudioMediaMixer(new AudioContext()):new StudioMixer(new AudioContext());
   for(const record of records){
    if(record.purpose==='guide-sample')continue;
    record.loadedBlob=await studioBlob(record);
    if(!alive())return;
    if(light){const track=await standby.addMedia(record.id,record.loadedBlob,{signal:preloadAbort.signal});track.audio.preload='auto'}
    else{const buffer=await standby.context.decodeAudioData(await record.loadedBlob.arrayBuffer());if(!alive())return;standby.add(record.id,buffer)}
   }
   if(!alive())return;
   if(light){
    await standby.prepareClock(records,alive,(index,total)=>{label.textContent=prefix+'Preparando palco · '+index+'/'+total});
    if(!alive())return;
    if(standby.blocked)await Promise.all(standby.tracks.map(t=>stageWindow(standby.context,t,0)));
   }
   if(!alive())return;
   session.nextEntry={route:nextRoute,scope:bandSession,mixer:standby,records};
   label.textContent=prefix+'Pronta para tocar';
  }catch{if(alive()){if(standby)void standby.close();standby=null;label.textContent=prefix+'Confira as faixas'}}
 }
 let recognized=[];const speechController=new AbortController();
 const sections=()=>studioMusic(song.id)?.studio?.sections?.length?studioMusic(song.id).studio.sections:recognized;
 if(sharedRepertoire){
  const sequence=sharedStudioSequence(sharedRepertoire.plan,sharedRepertoire.itemId),panel=node('nav','','sharedStudioSequence');panel.setAttribute('aria-label','Multitracks do repertório');
  const identity=node('div');identity.append(node('small','REPERTÓRIO'),node('strong',sharedRepertoire.plan.title));
  identity.append(node('span',sequence.current?'Multitrack '+(sequence.entries.indexOf(sequence.current)+1)+' de '+sequence.entries.length:'Esta música está sem áudio disponível.'));
  panel.append(identity);let navigating=false;
  async function navigate(route){
   if(!route||navigating||!alive())return;navigating=true;mixer.pause();
   panel.querySelectorAll('button,select').forEach(control=>control.disabled=true);
   try{
    await Promise.all([...sharedStudio.records.map(record=>record.mixQueue),sharedStudio.outputMix.mixQueue].filter(Boolean));
    if(alive())location.hash=route;
   }catch(e){error(Error('Não foi possível salvar a mixagem antes de trocar: '+e.message));}
   finally{if(alive()){navigating=false;previous.disabled=!sequence.previous;next.disabled=!sequence.next;select.disabled=false;}}
  }
  const select=node('select');select.setAttribute('aria-label','Multitrack do repertório');
  if(!sequence.current)select.add(new Option('Selecione uma multitrack',''));
  for(const item of sequence.entries)select.add(new Option((item.position+1)+'. '+item.title,item.route,false,item.id===sharedRepertoire.itemId));
  select.onchange=()=>navigate(select.value);panel.append(select);
  const previous=node('button','Anterior'),next=node('button','Próxima multitrack');previous.disabled=!sequence.previous;next.disabled=!sequence.next;
  previous.onclick=()=>navigate(sequence.previous?.route);next.onclick=()=>navigate(sequence.next?.route);panel.append(previous,next);
  if(sequence.next)panel.append(node('small','A seguir: '+sequence.next.title,'sharedStudioUpcoming'));
  $('studioSong').closest('label').remove();main.querySelector('.studioTop').after(panel);
 }
 if(itemIndex>=0){
  $('studioSong').closest('label').remove();
  const panel=document.createElement('div');panel.className='stageSetlist';
  const label=document.createElement('label'),select=document.createElement('select');
  label.append('Repertório · '+(itemIndex+1)+' de '+returnPlan.items.length,select);
  for(const [i,item] of returnPlan.items.entries()){
   const route='estudio/'+item.songId+'/'+returnPlan.id+'/'+item.id;
   select.add(new Option((i+1)+'. '+(studioMusic(item.songId)?.title||'Música'),route,false,i===itemIndex));
  }
  const navigate=route=>{
   if(!alive()||!route)return;
   continueStageRoute=mixer.synchronized?route:'';
   if(route===nextRoute&&session.nextEntry){preparedEntry=session.nextEntry;handedOff=true}
   mixer.pause();location.hash=route;
  };
  select.onchange=()=>navigate(select.value);
  panel.append(label);
  for(const [index,text] of [[itemIndex-1,'Anterior'],[itemIndex+1,'Próxima']]){
   const button=document.createElement('button');button.textContent=text;
   button.disabled=!select.options[index];button.onclick=()=>navigate(select.options[index]?.value);
   panel.append(button);
  }
  panel.insertAdjacentHTML('beforeend',link('Abrir biblioteca','musicas','button'));
  $('studioParts').after(panel);
  if(nextItem){const next=studioMusic(nextItem.songId),label=document.createElement('small');label.id='nextEntry';label.textContent='A seguir · '+next.title+' · Tom '+(nextItem.key||next.target||'—');panel.append(label)}
 }
 function barLength(){
  const meter=song.studio?.package?.timeSignature,parts=meter?.split('/').map(Number);
  return song.bpm&&parts?.length===2?60/song.bpm*parts[0]*4/parts[1]:0;
 }
 const stageReady=()=>!streaming||mixer.synchronized;
 let preview=null;
 function stopPreview(){
  if(!preview)return;
  const saved=preview;preview=null;mixer.pause();mixer.loop=saved.loop;mixer.offset=saved.offset;
  mixer.onend=saved.onend;saved.button.textContent='Ouvir entrada';
 }
 function offerEntryPreview(note,parts){
  const list=document.createElement('select'),button=document.createElement('button');
  list.setAttribute('aria-label','Parte para conferir');
  parts.forEach((part,i)=>list.add(new Option(part.name+' · '+studioTime(part.start),i)));
  button.textContent='Ouvir entrada';
  button.onclick=()=>run(async()=>{
   if(preview){stopPreview();clock();return}
   if(mixer.playing||session.loading||session.busy){notice('Pause a música para conferir uma entrada.');return}
   const part=parts[Number(list.value)];
   const saved={offset:mixer.position(),loop:mixer.loop,onend:mixer.onend,end:Math.min(mixer.duration,part.start+3),button};
   preview=saved;button.textContent='Parar prévia';mixer.loop=null;mixer.onend=stopPreview;
   try{await mixer.seek(Math.max(0,part.start-3));if(preview===saved&&alive())await mixer.play()}
   catch(e){stopPreview();throw e}
  });
  list.onchange=stopPreview;note.append(' ',list,' ',button);
 }
 main.addEventListener('pointerdown',cancelPreview);
 main.addEventListener('keydown',cancelPreview);
 function cancelPreview(e){if(preview&&!e.target.closest('#guideRecognition'))stopPreview()}
 function stageControls(){
  $('prepareStage').hidden=!streaming||mixer.synchronized;
  $('prepareStage').disabled=session.loading||session.busy||session.incomplete||!mixer.tracks.length;
  $('jumpModeLabel').hidden=!sections().length||!barLength()||!stageReady();
  $('sectionRepeat').hidden=!sections().length||!stageReady();
 }
 $('prepareStage').onclick=()=>run(async()=>{
  if(!streaming||mixer.synchronized||session.busy||session.loading)return;session.busy=true;clock();stageControls();
  try{
   await mixer.prepareClock(session.records,alive,(i,n)=>{$('stageStatus').textContent='Preparando áudio '+i+' de '+n});
   if(!alive())return;$('studioRate').value='1';$('studioRate').disabled=true;
   main.querySelector('.studioNote').textContent='Palco sincronizado · velocidade original · '+mixer.tracks[0].buffer.sampleRate/1000+' kHz.';
   $('stageStatus').textContent='Palco pronto';
  }finally{session.busy=false;if(alive()){stageControls();clock();if(!mixer.synchronized)$('stageStatus').textContent=''}}
 });
 $('sectionRepeat').onclick=()=>run(async()=>{
  if(session.loading||session.busy||mixer.pendingJump)return;
  const pos=mixer.position(),part=sections().find(s=>pos>=s.start&&pos<s.end);
  if(!part)return;
  if(mixer.playing){
   if(mixer.loop)mixer.queueSection({start:mixer.loop.end,name:'Seguir'},1,0,false,mixer.loop.end);
   else mixer.queueSection(part,1,0,true,part.end);
  }else await mixer.setLoop(mixer.loop?null:part);
  clock();
 });

 const grid=()=>studioGrid({bpm:studioMusic(song.id)?.bpm||120,...studioMusic(song.id)?.studio?.grid});
 bindStudioPitch({session,alive,clock,run});
 session.refreshGuide=()=>refreshSavedStudioGuide(song,session);
 function showParts(){
  session.refreshGuide?.();stageControls();
  $('studioParts').innerHTML=sections().map((s,i)=>`<button data-part="${i}" aria-pressed="false" style="--part-color:${studioColors[i%6]}"><i></i>${esc(s.name)} <small>${studioTime(s.start)}</small></button>`).join('');
  $('studioParts').querySelectorAll('button').forEach(b=>b.onclick=()=>run(async()=>{if(session.loading||session.busy)return;session.section=sections()[Number(b.dataset.part)];
   if(mixer.playing&&stageReady()&&barLength()&&$('jumpMode').value==='bar'){
    const g=grid(),limit=mixer.position()+.035*mixer.rate;
    const measured=g.pulses?.find((time,i)=>!(i%g.beats)&&time>=limit);
    mixer.queueSection(session.section,barLength(),g.offset,Boolean(mixer.loop),measured);clock();return;
   }
   if(mixer.loop)await mixer.setLoop(session.section);else await mixer.seek(session.section.start);clock();followPosition(mixer.displayPosition())}));
  drawRuler();
 }
 function drawRuler(){
  if(!alive())return;session.refreshGuide?.();session.refreshGrid?.();const duration=mixer.duration||10,strip=session.compact?Math.min(128,Math.floor($('timelineScroll').clientWidth*.32)):matchMedia('(max-width:700px)').matches?185:250,available=Math.max(1,$('timelineScroll').clientWidth-strip),width=session.compact?available:Math.max(duration*session.zoom,available,500),board=$('timelineBoard');session.strip=strip;session.width=width;board.style.setProperty('--compact-strip',strip+'px');board.style.setProperty('--timeline-width',width+'px');board.style.setProperty('--beat-width',(60/grid().bpm)*width/duration+'px');session.scale=width/duration;board.style.setProperty('--grid-offset',grid().offset*session.scale+'px');
  const g=grid(),bar=60/g.bpm*g.beats,count=Math.max(0,Math.ceil((duration-g.offset)/bar)),hop=Math.max(1,Math.ceil(45/(bar*session.scale)),Math.ceil(count/1000));
  const bars=g.pulses?g.pulses.map((time,index)=>index%g.beats===0?`<span class="rulerBeat" style="left:${time*session.scale}px">${Math.floor(index/g.beats)+1}</span>`:'').filter((_,i)=>i%Math.max(1,Math.ceil(g.pulses.length/1000))===0).join(''):Array.from({length:Math.ceil(count/hop)},(_,i)=>{const index=i*hop;return `<span class="rulerBeat" style="left:${(g.offset+index*bar)*session.scale}px">${index+1}</span>`}).join('');
  board.dataset.detected=String(Boolean(g.pulses));session.beatMarkers=g.pulses?g.pulses.filter((t,i)=>i%Math.max(1,Math.ceil(g.pulses.length/800))===0).map(t=>`<i class="detectedBeat" style="left:${t*session.scale}px"></i>`).join(''):'';
  const step=[1,2,5,10,15,30,60,120,300,600,1800,3600].find(seconds=>seconds*session.scale>=48)||3600;
  $('timelineRuler').innerHTML=Array.from({length:Math.floor(duration/step)+1},(_,i)=>`<span class="rulerTick" style="left:${i*step*session.scale}px">${studioTime(i*step)}</span>`).join('')+sections().map((s,i)=>`<button class="rulerPart" data-ruler-part="${i}" style="left:${s.start*session.scale}px;width:${(s.end-s.start)*session.scale}px;--part-color:${studioColors[i%6]}">${esc(s.name)}</button>`).join('')+bars+(session.beatMarkers||'')+'<i class="playhead"></i>';
  $('timelineRuler').querySelectorAll('[data-ruler-part]').forEach(b=>b.onclick=e=>{e.stopPropagation();$('studioParts').querySelectorAll('button')[Number(b.dataset.rulerPart)].click()});
  $('timelineRuler').onclick=e=>{if(e.target.closest('button'))return;const time=Math.max(0,(e.clientX-e.currentTarget.getBoundingClientRect().left)/session.scale);run(()=>mixer.seek(time))};
  $('zoomLabel').textContent=Math.round(session.zoom/24*100)+'%';$('zoomIn').disabled=session.zoom>=192;$('zoomOut').disabled=session.zoom<=3;
  for(const record of session.records)drawWave(record);
 }
 function followPosition(position){
  const scroll=$('timelineScroll');
  if(session.compact)return;
  const x=position*session.scale,visible=scroll.clientWidth-session.strip;
  if(visible>0&&(x<scroll.scrollLeft||x>=scroll.scrollLeft+visible-2))scroll.scrollLeft=Math.max(0,x-visible*.15);
 }
 function clock(){
  if(!alive())return;const position=mixer.displayPosition(),section=sections().find(s=>position>=s.start&&position<s.end);
  if(mobileStage){const upcoming=sections().find(s=>s.start>position);$('nextPart').textContent=upcoming?'Próxima parte · '+upcoming.name:'Sem próxima parte'}
  if(preview&&position>=preview.end)stopPreview();
  const loopLabel=mixer.loop?'Parar repetição':section?'Repetir '+section.name:'Repetir música';
  $('studioLoop').setAttribute('aria-label',loopLabel);$('studioLoop').title=loopLabel;
  if(mixer.playing)followPosition(position);
  $('sectionRepeat').textContent=mixer.loop?'Seguir após esta parte':section?'Repetir '+section.name:'Repetir esta parte';
  $('sectionRepeat').disabled=session.loading||session.busy||Boolean(mixer.pendingJump)||!section;
  if(!session.busy)$('stageStatus').textContent=mixer.pendingJump?'A seguir: '+mixer.pendingJump.name:'';

  $('studioClock').textContent=studioTime(position);$('studioDuration').textContent='TEMPO · '+studioTime(mixer.duration);$('currentPart').textContent=section?.name||(mixer.playing?'Reproduzindo':'Pronto para ensaiar');$('studioSeek').value=position;$('studioSeek').max=Math.max(.01,mixer.duration);$('timelineBoard').style.setProperty('--playhead',(position*(session.scale||1))+'px');
  $('studioLyric').textContent=section?.text||'';$('studioLyric').hidden=!section?.text;$('studioParts').querySelectorAll('button').forEach((b,i)=>b.setAttribute('aria-pressed',String(sections()[i]===section)));
  for(const id of ['studioStart','studioBack','studioForward','studioLoop','studioSeek','studioRate','studioPitch','studioOriginal','audioFiles','studioDownload'])$(id).disabled=session.busy||session.loading||(id==='audioFiles'&&Boolean(bandSession?.offline));
  if(mixer.synchronized)$('studioRate').disabled=true;
  if(streaming)for(const id of ['studioPitch','studioOriginal'])$(id).disabled=true;
  main.querySelectorAll('.trackRemove').forEach(b=>b.disabled=mixLocked||session.loading||session.busy||session.recording||session.exporting);
  for(const id of ['checkBoth','checkLeft','checkRight'])$(id).disabled=mixer.playing||session.busy;
  const play=$('studioPlay');play.innerHTML=icon(mixer.playing?'pause':'play');play.setAttribute('aria-label',mixer.playing?'Pausar':'Tocar');play.disabled=!mixer.tracks.length||session.recording||session.busy||session.loading||Boolean(sharedStudio?.offline&&session.incomplete);$('studioLoop').setAttribute('aria-pressed',String(Boolean(mixer.loop)));$('trackCount').textContent=session.records.length+' faixa(s)';
 }
 function drawWave(record){
  if(streaming){
   const row=$('track-'+record.id),track=mixer.tracks.find(t=>t.id===record.id);if(!row||!track)return;
   const lane=row.querySelector('.waveLane'),width=Math.max(2,track.original.duration*session.scale);
   lane.innerHTML=`<div class="audioClip" style="left:0;width:${width}px"><small>${esc(record.name)}</small><canvas height="70" role="img" aria-label="Forma de onda de ${esc(record.name)}"></canvas></div><i class="playhead"></i>`;
   const canvas=lane.querySelector('canvas'),peaks=track.previewPeaks;
   if(peaks){
    canvas.width=peaks.length;const ctx=canvas.getContext('2d');ctx.fillStyle=row.style.getPropertyValue('--wave-color');
    for(let x=0;x<peaks.length;x++){const height=Math.max(.5,peaks[x]*34);ctx.fillRect(x,35-height,1,height*2)}
   }else{lane.querySelector('small').append(track.previewFailed?' · Prévia indisponível':' · Preparando onda…')}
   lane.onclick=e=>run(()=>mixer.seek(Math.max(0,(e.clientX-lane.getBoundingClientRect().left)/session.scale)));return;
  }
  const row=document.getElementById('track-'+record.id),track=mixer.tracks.find(t=>t.id===record.id);if(!row||!track)return;const lane=row.querySelector('.waveLane'),edits=record.edits||originalAudioEdits(track.original.duration),color=row.style.getPropertyValue('--wave-color');
  lane.innerHTML=edits.clips.map(c=>`<div class="audioClip" data-clip="${c.id}" style="left:${c.start*session.scale}px;width:${Math.max(2,c.duration*session.scale)}px;--wave-color:${color}"><small>${esc(record.name)}</small><canvas height="70" role="img" aria-label="Onda do trecho de ${esc(record.name)}"></canvas></div>`).join('')+(session.beatMarkers||'')+'<div class="rangeSelection" hidden></div><i class="playhead"></i>';
  lane.querySelectorAll('canvas').forEach((canvas,index)=>{const clip=edits.clips[index],width=Math.min(4000,Math.max(2,Math.round(clip.duration*session.scale)));canvas.width=width;const ctx=canvas.getContext('2d'),data=track.original.getChannelData(0),from=clip.offset*track.original.sampleRate,length=clip.duration*track.original.sampleRate;ctx.fillStyle=color;for(let x=0;x<width;x++){const a=Math.floor(from+x*length/width),b=Math.min(data.length,Math.floor(from+(x+1)*length/width));let peak=0;for(let i=a;i<b;i+=Math.max(1,Math.floor((b-a)/24)))peak=Math.max(peak,Math.abs(data[i]));const height=Math.max(1,Math.min(32,peak*clip.gain*32));ctx.fillRect(x,35-height,1,height*2)}});
  lane.onpointerdown=e=>{if(e.button!==0||session.busy)return;run(()=>mixer.seek(Math.max(0,(e.clientX-lane.getBoundingClientRect().left)/session.scale)))};
 }
 const orderKey='louvor.trackOrder.'+(bandSession?.band.id||'local')+'.'+song.id;
 function moveTrack(row,target){
  if(!target||row===target||session.loading)return;
  const list=$('studioTracks'),rows=[...list.children];
  const animate=!matchMedia('(prefers-reduced-motion: reduce)').matches;
  const tops=animate?rows.map(item=>item.getBoundingClientRect().top):[];
  for(const item of rows)item.getAnimations().forEach(animation=>animation.cancel());
  list.insertBefore(row,rows.indexOf(row)<rows.indexOf(target)?target.nextSibling:target);
  if(animate){
   const shifts=rows.map((item,i)=>tops[i]-item.getBoundingClientRect().top);
   rows.forEach((item,i)=>{
    if(shifts[i])item.animate([{transform:'translateY('+shifts[i]+'px)'},{transform:'translateY(0)'}],{duration:220,easing:'cubic-bezier(.2,.75,.25,1)'});
   });
  }
  const ids=[...list.children].map((item,index)=>{
   item.querySelector('.trackOrdinal').textContent=String(index+1).padStart(2,'0');
   return item.dataset.trackId;
  });
  try{localStorage.setItem(orderKey,JSON.stringify(ids))}catch{}
 }
 function bindTrackMove(row,record){
  row.dataset.trackId=record.id;
  const handle=row.querySelector('.trackMove');
  let target=null;
  function mark(next){target?.classList.remove('moveTarget');target=next;target?.classList.add('moveTarget')}
  function destination(e){return document.elementFromPoint(e.clientX,e.clientY)?.closest('#studioTracks .timelineTrack')}
  handle.onpointerdown=e=>{
   if(e.button!==0||session.loading)return;
   handle.setPointerCapture(e.pointerId);row.classList.add('trackDragging');
  };
  handle.onpointermove=e=>{
   if(!handle.hasPointerCapture(e.pointerId))return;
   if(e.clientY<65)window.scrollBy(0,-24);
   if(e.clientY>innerHeight-75)window.scrollBy(0,24);
   const next=destination(e);mark(next===row?null:next);
  };
  handle.onpointerup=e=>{
   if(!handle.hasPointerCapture(e.pointerId))return;
   const next=destination(e);mark(null);row.classList.remove('trackDragging');moveTrack(row,next);
  };
  handle.onlostpointercapture=()=>{mark(null);row.classList.remove('trackDragging')};
  handle.onkeydown=e=>{
   if(!['ArrowUp','ArrowDown','Home','End'].includes(e.key))return;
   e.preventDefault();const list=row.parentElement;
   moveTrack(row,{ArrowUp:row.previousElementSibling,ArrowDown:row.nextElementSibling,Home:list.firstElementChild,End:list.lastElementChild}[e.key]);handle.focus();
  };
 }
 function addTrackRow(record){
  const row=document.createElement('div');row.className='timelineTrack';row.id='track-'+record.id;const track=mixer.tracks.find(t=>t.id===record.id),removable=studioMayRemove(record,bandSession);
  row.style.setProperty('--wave-color',trackColor(record.name));
  row.innerHTML=`<div class="trackStrip"><div class="trackName"><button class="trackMove" title="Arrastar faixa · ↑ ↓ para mover" aria-label="Mover ${esc(record.name)}. Use as setas para cima ou para baixo."><span aria-hidden="true">⠿</span><span class="trackOrdinal">${String(session.records.length).padStart(2,'0')}</span></button><strong title="${esc(record.name)}">${esc(record.name.replace(/\.(mp3|wav|m4a|ogg|flac)$/i,''))}</strong><details class="trackMenu"><summary aria-label="Opções da faixa ${esc(record.name)}">⋯</summary><div><button class="trackDownload">Baixar original</button></div></details>${removable?`<button class="trackRemove danger" aria-label="Remover faixa ${esc(record.name)}">Remover</button>`:''}</div>${record.vocal?`<small class="voiceLabel">${esc(record.vocal)} · ${esc(record.singer)} · ${record.approved?'Liberada':'Pendente'}</small>`:''}<div class="trackFader"><button class="trackMute" aria-label="Mudo: ${esc(record.name)}" aria-pressed="false">M</button><button class="trackSolo" aria-label="Solo: ${esc(record.name)}" aria-pressed="false">S</button><input class="trackVolume" type="range" min="0" max="1.5" step=".01" value=".8" aria-label="Volume: ${esc(record.name)}"><output>80%</output></div><label class="trackPan"><span class="panFace" aria-hidden="true"></span><span class="panEnds" aria-hidden="true">L　R</span><input type="range" min="-1" max="1" step=".01" value="0" aria-label="Pan de ${esc(record.name)}, esquerda ou direita"><output>Centro</output></label></div><div class="timelineLane waveLane" tabindex="0" role="group" aria-label="Posição na faixa ${esc(record.name)}"></div>`;
  $('studioTracks').append(row);bindTrackMove(row,record);const prefKey='louvor.mix.'+(bandSession?.band.id||'local')+'.'+song.id+'.'+record.id;let pref=record.shared?record.sharedMix||{}:record.portableMix||{};if(!record.shared)try{pref=JSON.parse(localStorage.getItem(prefKey))||pref}catch{}
  function remember(){if(record.shared){void saveMix(record,{trackId:record.id,mix:{volume:track.volume,pan:track.pan.pan.value,mute:track.mute,solo:track.solo,monitorOnly:track.monitorOnly}});return;}try{localStorage.setItem(prefKey,JSON.stringify({volume:track.volume,pan:track.pan.pan.value,mute:track.mute,solo:track.solo,pitchLocked:track.pitchLocked,monitorOnly:track.monitorOnly}))}catch{}}
  const packaged=song.studio?.package?.tracks?.find(t=>t.id===record.id);
  const detectedRole=packageFileInfo(packaged?.name||record.name).role;
  track.monitorOnly=typeof pref.monitorOnly==='boolean'?pref.monitorOnly:record.purpose==='guide-render'||[packaged?.role,detectedRole].some(role=>role==='guide'||role==='click');
  const destination=document.createElement('small');destination.className='trackDestination';destination.textContent=track.monitorOnly?'L · Retorno':'R · PA';
  row.querySelector('.trackName').after(destination);
  const routeLabel=document.createElement('label');routeLabel.className='trackRoute';routeLabel.textContent='Canal L/R';const route=document.createElement('select');route.setAttribute('aria-label','Destino de '+record.name);route.innerHTML=opt('pa','R · PA',track.monitorOnly?'cue':'pa')+opt('cue','L · Retorno',track.monitorOnly?'cue':'pa');routeLabel.append(route);row.querySelector('.trackName').after(routeLabel);route.onchange=()=>{track.monitorOnly=route.value==='cue';destination.textContent=track.monitorOnly?'L · Retorno':'R · PA';mixer.routeTrack(track);describeOutput();remember()};
  mixer.routeTrack(track);describeOutput();
  track.volume=Number.isFinite(pref.volume)?Math.max(0,Math.min(1.5,pref.volume)):.8;track.pan.pan.value=Number.isFinite(pref.pan)?Math.max(-1,Math.min(1,pref.pan)):0;track.mute=Boolean(pref.mute);track.solo=Boolean(pref.solo);track.pitchLocked=track.monitorOnly||Boolean(pref.pitchLocked);row.querySelector('.trackVolume').value=track.volume;drawVolume();
  function drawVolume(){
   const volume=row.querySelector('.trackVolume'),value=Math.round(track.volume*100)+'%';
   volume.style.setProperty('--level',track.volume/1.5*100+'%');
   volume.setAttribute('aria-valuetext',value);row.querySelector('.trackFader output').textContent=value;
  }
  const panControl=row.querySelector('.trackPan'),panInput=panControl.querySelector('input');
  function drawPan(){
   const value=track.pan.pan.value,percent=Math.round(Math.abs(value)*100);
   panInput.value=value;panControl.style.setProperty('--angle',value*135+'deg');
   panControl.querySelector('output').textContent=percent?(value<0?'L ':'R ')+percent+'%':'Centro';
   panInput.setAttribute('aria-valuetext',percent?percent+'% à '+(value<0?'esquerda':'direita'):'Centro');
  }
  drawPan();
  row.querySelector('.trackVolume').oninput=e=>{track.volume=Number(e.target.value);drawVolume();mixer.mix()};row.querySelector('.trackVolume').onchange=remember;panInput.oninput=()=>{track.pan.pan.value=Number(panInput.value);drawPan()};panInput.onchange=remember;
  for(const [selector,key] of [['.trackMute','mute'],['.trackSolo','solo']]){const button=row.querySelector(selector);button.setAttribute('aria-pressed',String(track[key]));button.onclick=()=>{track[key]=!track[key];button.setAttribute('aria-pressed',String(track[key]));mixer.mix();remember()}}
  row.querySelector('.trackDownload').onclick=()=>saveBlob(record.loadedBlob,record.name);
  if(removable)row.querySelector('.trackRemove').onclick=()=>{if(session.busy||session.loading||session.recording||session.exporting)return;const expected=bandSession;mixer.pause();clock();confirmAction('Remover faixa?',record.name+' será removida desta música. As outras faixas e o arquivo original no seu computador serão preservados.',async()=>{if(!alive())throw Error('O estúdio mudou. Reabra a faixa antes de remover.');session.busy=true;clock();try{await studioDeleteTrack(record,expected);dialog.close();render();notice('Faixa removida.')}finally{session.busy=false;if(alive())clock()}},'Remover')};
 }
 async function prepareStreamWaves(){
  // Keep only a small peak envelope per track. Decode one preview at a time.
  for(const record of session.records){
   if(!alive())return;
   const track=mixer.tracks.find(t=>t.id===record.id);
   try{
    const decoder=new OfflineAudioContext(1,1,8000);
    const buffer=await decoder.decodeAudioData(await record.loadedBlob.arrayBuffer());
    if(!alive())return;
    const peaks=new Float32Array(Math.min(4096,buffer.length));
    for(let ch=0;ch<buffer.numberOfChannels;ch++){
     const samples=buffer.getChannelData(ch);
     for(let x=0;x<peaks.length;x++){
      const end=Math.floor((x+1)*samples.length/peaks.length);let peak=peaks[x];
      for(let i=Math.floor(x*samples.length/peaks.length);i<end;i++)peak=Math.max(peak,Math.abs(samples[i]));
      peaks[x]=peak;
     }
    }
    track.previewPeaks=peaks;
   }catch{track.previewFailed=true}
   if(!alive())return;drawWave(record);
   await new Promise(resolve=>setTimeout(resolve,0));
  }
 }
 async function readGuideSections(){
  if(sections().length||!barLength())return;
  const guide=session.records.find(r=>(r.purpose==='guide-render'&&!mixer.tracks.find(t=>t.id===r.id)?.unavailable)||(song.studio?.package?.tracks?.find(t=>t.id===r.id)?.role||packageFileInfo(r.name).role)==='guide');
  if(!guide)return;
  const note=$('guideRecognition');note.hidden=false;note.textContent='Conferindo as chamadas da guia no aparelho…';
  const cacheKey=['louvor.guia.v1',bandSession?.band.id||'local',song.id,guide.id,guide.loadedBlob.size,barLength(),grid().offset,mixer.duration].join('.');
  function apply(parts){
   if(!alive()||!parts.length)return false;
   recognized=parts;showParts();
   note.textContent='Partes estimadas pela guia · entrada no primeiro compasso após a chamada.';
   offerEntryPreview(note,parts);
   try{localStorage.setItem(cacheKey,JSON.stringify(parts))}catch{}
   return true;
  }
  try{
   const saved=JSON.parse(localStorage.getItem(cacheKey)||'[]');
   if(Array.isArray(saved)&&apply(importedSections(saved,mixer.duration)))return;
  }catch{}
  try{if(apply(await recognizeGuide(guide.loadedBlob,barLength(),grid().offset,mixer.duration,alive)))return}catch{}
  if(!alive())return;
  note.textContent='Guia sem marcadores. O reconhecimento de voz em português baixa um modelo e processa o áudio neste aparelho. ';
  const button=document.createElement('button');button.textContent='Reconhecer partes';note.append(button);
  button.onclick=async()=>{
   button.disabled=true;
   try{
    const parts=await transcribeGuide(guide.loadedBlob,barLength(),grid().offset,mixer.duration,speechController.signal,text=>{if(alive())note.firstChild.textContent=text+' '});
    if(alive()&&!apply(parts))note.firstChild.textContent='Nenhuma chamada de parte identificada com segurança. ';
   }catch{if(alive())note.firstChild.textContent='Não foi possível reconhecer a guia. Confira a conexão para carregar o modelo. '}
   finally{button.disabled=false}
  };
 }
 async function load(){
  const records=incoming?.records||await studioTracks(song.id);if(streaming){const order=new Map(song.studio.package.tracks.map((t,i)=>[t.id,i]));records.sort((a,b)=>(order.get(a.id)??999)-(order.get(b.id)??999))}try{
   records.sort((a,b)=>(a.portableRank??Infinity)-(b.portableRank??Infinity));const ids=JSON.parse(localStorage.getItem(orderKey));
   if(Array.isArray(ids)){const ranks=new Map(ids.map((id,i)=>[id,i]));records.sort((a,b)=>(ranks.get(a.id)??Infinity)-(ranks.get(b.id)??Infinity))}
  }catch{}
  if(!alive())return;session.records=[];session.mediaRecords=records;session.guideAssets=[];const failures=[];$('studioLoadProgress').max=Math.max(1,records.length);
  for(let i=0;i<records.length;i++){const record=records[i];if(record.purpose==='guide-sample')continue;$('studioLoading').querySelector('span').textContent='Preparando áudio '+(i+1)+' de '+records.length+'…';try{const blob=record.loadedBlob||await studioBlob(record);if(!alive())return;const buffer=incoming?mixer.tracks.find(t=>t.id===record.id).buffer:streaming?(await mixer.addMedia(record.id,blob)).buffer:await mixer.context.decodeAudioData(await blob.arrayBuffer());if(!alive())return;if(record.edits)validateAudioEdits(record.edits,buffer.duration);record.loadedBlob=blob;if(!streaming&&!incoming)mixer.add(record.id,buffer);session.records.push(record);if(record.edits&&!streaming)mixer.setEdits(record.id,record.edits);addTrackRow(record);if(mixLocked)updateMixLock()}catch(err){failures.push(record.name+': '+err.message)}if(!alive())return;$('studioLoadProgress').value=i+1}
  if(!alive())return;session.loading=false;session.incomplete=Boolean(failures.length);if(failures.length)error(Error((sharedStudio?.offline?'Cópia offline incompleta. Prepare novamente com internet: ':'Algumas faixas não foram carregadas e ficarão fora do mix: ')+failures.join('; ')));mixer.mix();$('studioLoading').hidden=true;$('studioEmpty').hidden=Boolean(session.records.length);$('timelineScroll').hidden=!session.records.length;showParts();clock();if(streaming)void prepareStreamWaves();void readGuideSections();void preloadNext();
  if(continueStageRoute===query().join('/')){continueStageRoute='';if(streaming&&!mixer.synchronized)$('prepareStage').click()}
 }
 $('studioPlay').onclick=()=>run(async()=>{if(sharedStudio?.offline&&session.incomplete)throw Error('Prepare novamente com internet para recuperar todas as faixas.');stopChannelTest();if(mixer.playing)mixer.pause();else await mixer.play();clock()});$('studioStart').onclick=()=>run(()=>mixer.seek(0));$('studioBack').onclick=()=>run(()=>mixer.seek(mixer.displayPosition()-5));$('studioForward').onclick=()=>run(()=>mixer.seek(mixer.displayPosition()+5));$('studioSeek').oninput=e=>run(()=>mixer.seek(Number(e.target.value)));$('studioMaster').oninput=e=>mixer.master.gain.value=Number(e.target.value);
 $('studioLoop').onclick=()=>run(async()=>{
  const current=sections().find(part=>mixer.position()>=part.start&&mixer.position()<part.end);
  if(mixer.loop)await mixer.setLoop(null);
  else await mixer.setLoop(current||{start:0,end:mixer.duration});
  clock();
 });
 $('compactView').onclick=()=>{
  session.compact=!session.compact;
  main.querySelector('.audioWorkspace').classList.toggle('compactTimeline',session.compact);
  $('compactView').setAttribute('aria-pressed',String(session.compact));
  $('timelineScroll').scrollLeft=0;drawRuler();clock();
 };
 $('zoomIn').onclick=()=>{session.zoom=Math.min(192,session.zoom*2);drawRuler()};$('zoomOut').onclick=()=>{session.zoom=Math.max(3,session.zoom/2);drawRuler()};
 $('audioFiles').onchange=async e=>{
  if(session.busy||session.loading||session.recording)return;const input=e.target,files=[...input.files];if(!files.length)return;
  session.busy=true;mixer.pause();clock();let added=0,failure='';
  try{for(const file of files){
   if(file.size>studioAudioLimit())throw Error('Cada faixa pode ter até '+Math.floor(studioAudioLimit()/1000000)+' MB neste armazenamento.');
   const buffer=streaming?{duration:await packageAudioDuration(file)}:await mixer.context.decodeAudioData(await file.arrayBuffer());if(buffer.duration>3600)throw Error('Use faixas com até uma hora.');if(!alive())return;
   await studioSave({id:uid(),songId:song.id,name:file.name,blob:file,singer:'',vocal:'',approved:true});added++;
  }}catch(err){failure=err.message||'Não foi possível importar o áudio.'}
  finally{session.busy=false;if(alive()){if(added){render();notice(added+' faixa(s) importada(s).'+(failure?' '+failure:''))}else{input.value='';clock();if(failure)error(Error(failure))}}}
 };
 $('studioDownload').onclick=()=>{for(const record of session.records)saveBlob(record.loadedBlob,record.name)};
 const keyboard=e=>{if(!alive()||dialog.open||e.target.closest('input,textarea,select,button,summary,a')||e.ctrlKey||e.metaKey||e.altKey)return;if(e.code==='Space'){e.preventDefault();$('studioPlay').click()}else if(e.key==='ArrowLeft'){e.preventDefault();$('studioBack').click()}else if(e.key==='ArrowRight'){e.preventDefault();$('studioForward').click()}};
 document.addEventListener('keydown',keyboard);window.addEventListener('resize',drawRuler);session.cleanup=()=>{preloadAbort.abort();if(standby&&!handedOff)void standby.close();main.removeEventListener('pointerdown',cancelPreview);main.removeEventListener('keydown',cancelPreview);stopPreview();stopChannelTest();speechController.abort();document.removeEventListener('keydown',keyboard);window.removeEventListener('resize',drawRuler)};session.timer=setInterval(clock,100);showParts();await run(load);
}
