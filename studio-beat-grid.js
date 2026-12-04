function validateStudioPulses(pulses){
 if(!Array.isArray(pulses)||pulses.length<2||pulses.length>24001||pulses.some((t,i)=>!Number.isFinite(t)||t<0||t>3600||(i&&t-pulses[i-1]<.1199)))throw Error('Use de 2 a 24 mil batidas em ordem, separadas por pelo menos 0,12 s, dentro de uma hora.');
 return pulses;
}
function studioPulseIndex(pulses,time){let lo=0,hi=pulses.length;while(lo<hi){const mid=(lo+hi)>>>1;if(pulses[mid]<=time+1e-7)lo=mid+1;else hi=mid}return lo-1}
function snapStudioGrid(time,grid,enabled){
 if(!enabled)return Math.max(0,time);if(!grid.pulses)return snapAudioTime(time,grid.bpm,true,grid.offset);
 const times=grid.pulses;if(time<times[0]||time>times.at(-1))return Math.max(0,time);
 const i=studioPulseIndex(times,time);return i+1<times.length&&times[i+1]-time<time-times[i]?times[i+1]:times[i];
}
function studioPulseSummary(pulses){
 validateStudioPulses(pulses);const gaps=pulses.slice(1).map((t,i)=>t-pulses[i]),sorted=[...gaps].sort((a,b)=>a-b),median=sorted[Math.floor(sorted.length/2)];
 return {bpm:Math.max(1,Math.min(400,Math.round(60/median))),minimum:Math.round(60/Math.max(...gaps)),maximum:Math.round(60/Math.min(...gaps)),count:pulses.length};
}
async function detectStudioPulses(buffer,{signal,progress=()=>{},threshold=.18}={}){
 if(!buffer?.length||buffer.duration>3600||buffer.sampleRate<8000||!Number.isFinite(threshold)||threshold<.05||threshold>.8)throw Error('Escolha uma faixa de click com até uma hora e sensibilidade válida.');
 const channels=Array.from({length:buffer.numberOfChannels},(_,ch)=>buffer.getChannelData(ch)),step=Math.max(1,Math.round(buffer.sampleRate*.001)),envelope=new Float32Array(Math.ceil(buffer.length/step));
 let peak=0;
 for(let frame=0;frame<envelope.length;frame++){
  if(signal?.aborted)throw new DOMException('Detecção cancelada.','AbortError');
  let value=0;for(const channel of channels)for(let i=frame*step;i<Math.min(channel.length,(frame+1)*step);i++){const sample=channel[i];if(!Number.isFinite(sample))throw Error('A faixa contém amostras inválidas.');value=Math.max(value,Math.abs(sample))}
  envelope[frame]=value;peak=Math.max(peak,value);
  if(frame%2000===0){progress(Math.round(frame/envelope.length*90));await new Promise(resolve=>setTimeout(resolve,0))}
 }
 if(peak<1e-5)throw Error('A faixa está silenciosa. Escolha o áudio de click.');
 const limit=peak*threshold,pulses=[];let quiet=20,active=0,last=-Infinity;
 for(let frame=0;frame<envelope.length;frame++){
  const time=frame*step/buffer.sampleRate;
  if(envelope[frame]>=limit){active++;if(quiet>=10&&time-last>=.12){pulses.push(Number(time.toFixed(4)));last=time}quiet=0}else quiet++;
 }
 if(active/envelope.length>.4||pulses.length<4)throw Error('Não encontrei pulsos isolados suficientes. Escolha a faixa de click, em vez do mix completo, ou ajuste a sensibilidade.');
 validateStudioPulses(pulses);progress(100);return pulses;
}
function bindStudioBeatDetection({song,session,alive,grid,refresh,drawRuler,clock,run}){
 $('studioDetectGrid').onclick=()=>{
  if(session.loading||session.busy||session.recording||!session.records.length)return;
  let selected=null,pulses=null,analysisController=null;
  const el=form('Detectar grade pela faixa de click','<p>Escolha uma faixa com pulsos isolados. A detecção não decide o arranjo nem identifica automaticamente o primeiro tempo do compasso. Revise antes de salvar.</p>'+
   picker('Faixa de click','track',session.records.map(r=>opt(r.id,r.name,'')).join(''))+
   picker('Limiar de detecção','threshold',opt('.1','Mais sensível (10%)','.18')+opt('.18','Padrão (18%)','.18')+opt('.35','Menos sensível (35%)','.18'))+
   '<button type="button" id="analyzeClick">Analisar faixa</button><p id="beatAnalysis" role="status"></p>'+
   field('Batidas por compasso','beats',grid().beats,'type="number" min="1" max="12" required')+
   area('Batidas em segundos (uma por linha, editáveis)','pulses','',350000,8)+
   '<p>A primeira linha será o tempo 1 do compasso 1. Inclua ou corrija tempos nesta lista. Salvar substitui a grade atual; cancelar a preserva.</p>',async f=>{
    if(session.detecting)throw Error('Aguarde a análise.');if(!selected||f.track!==selected.id)throw Error('Analise a faixa selecionada antes de salvar.');
    const times=f.pulses.trim().split(/\s+/).map(Number);validateStudioPulses(times);
    const track=session.records.find(t=>t.id===selected.id);if(!track||(track.editRevision||0)!==selected.revision)throw Error('A faixa mudou. Faça a análise novamente.');
    const beats=Number(f.beats),summary=studioPulseSummary(times),next=studioGrid({bpm:summary.bpm,beats,offset:times[0],pulses:times,source:track.id,revision:track.editRevision||0}),active=saveContext();
    if(!await commit(n=>{const target=n.songs.find(s=>s.id===song.id);if(!target)throw Error('Música não encontrada.');target.bpm=next.bpm;target.studio={...target.studio,sections:target.studio?.sections||[],grid:{beats,offset:times[0],pulses:times,source:track.id,revision:track.editRevision||0}}},active)||!active()||!alive())return;
    await session.mixer.setMetronome({...next,enabled:session.mixer.metronome?.enabled,volume:Number($('studioClickVolume').value)});dialog.close();refresh();drawRuler();notice('Grade detectada salva. Confira a primeira batida ouvindo o click.');
   },'Salvar grade revisada');
  const cancel=()=>analysisController?.abort();dialog.addEventListener('close',cancel,{once:true});
  $('analyzeClick').onclick=()=>run(async()=>{
   if(session.detecting)return;const track=session.records.find(r=>r.id===el.elements.track.value),audio=session.mixer.tracks.find(t=>t.id===track?.id);if(!audio)throw Error('Escolha uma faixa carregada.');
   const controller=new AbortController();analysisController=controller;session.detectionController=controller;session.detecting=true;const busy=session.busy;session.busy=true;clock();el.querySelector('button.primary').disabled=true;$('analyzeClick').disabled=true;
   try{
    pulses=await detectStudioPulses(audio.buffer,{signal:controller.signal,threshold:Number(el.elements.threshold.value),progress:value=>{if(el.isConnected&&alive())$('beatAnalysis').textContent='Analisando · '+value+'%'}});
    if(!el.isConnected||!dialog.open||!alive())return;selected={id:track.id,revision:track.editRevision||0};el.elements.pulses.value=pulses.join('\n');
    const info=studioPulseSummary(pulses);$('beatAnalysis').textContent=info.count+' batidas · '+info.minimum+' a '+info.maximum+' BPM entre pulsos. Revise a lista; pausas e mudanças de andamento exigem conferência.';
   }catch(error){if(el.isConnected&&dialog.open&&alive())$('beatAnalysis').textContent=error.message}
   finally{analysisController=null;session.detecting=false;session.detectionController=null;session.busy=busy;if(el.isConnected){el.querySelector('button.primary').disabled=false;$('analyzeClick').disabled=false}if(alive())clock()}
  });
 };
}
