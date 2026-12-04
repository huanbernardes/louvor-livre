function bindStudioTools({song,session,alive,clock,drawRuler,run}){
 const mixer=session.mixer,grid=()=>{const config={bpm:music(song.id)?.bpm||120,...music(song.id)?.studio?.grid};if(config.pulses&&config.source&&!session.loading){const record=session.records.find(r=>r.id===config.source);if(!record||(record.editRevision||0)!==(config.revision||0)){delete config.pulses;config.stale=true}}return studioGrid(config)};
 function showGrid(){const g=grid();$('studioGridConfig').textContent=(g.pulses?'Grade detectada · ':g.stale?'Revisar grade · ':'')+g.bpm+' BPM · '+g.beats+' tempos';$('studioGridNote').textContent=g.pulses?g.pulses.length+' batidas revisadas · primeira em '+g.pulses[0]+' s. A grade acompanha os pulsos salvos, inclusive mudanças de andamento.':(g.stale?'A faixa usada na grade mudou ou não está disponível. Detecte novamente. Grade manual provisória':music(song.id)?.bpm?'Grade manual':'Grade provisória: informe o BPM da música')+' · primeira batida em '+g.offset+' s. Click e guia saem junto com o áudio no fone.';}
 session.refreshGrid=showGrid;bindStudioBeatDetection({song,session,alive,grid,refresh:showGrid,drawRuler,clock,run});
 $('studioGridConfig').disabled=Boolean(bandSession&&(bandSession.role!=='leader'||bandSession.offline));
 $('studioGridConfig').title=bandSession&&bandSession.role!=='leader'?'O líder ajusta a grade compartilhada.':'';
 $('studioGridConfig').onclick=()=>{
  const g=grid();form('BPM e grade do ensaio',`<p>Informe o andamento original e onde começa a primeira batida. Salvar aqui usa BPM fixo e substitui qualquer grade detectada. Para andamento variável, use Detectar click.</p><div class="twocol">`+
   field('BPM original','bpm',g.bpm,'type="number" min="1" max="400" step="1" required')+
   field('Batidas por compasso','beats',g.beats,'type="number" min="1" max="12" step="1" required')+'</div>'+
   field('Primeira batida (segundos)','offset',g.offset,'type="number" min="0" max="3600" step=".01" required'),async f=>{
    const next=studioGrid({bpm:Number(f.bpm),beats:Number(f.beats),offset:Number(f.offset)}),active=saveContext();
    if(!await commit(n=>{const target=n.songs.find(s=>s.id===song.id);if(!target)throw Error('Música não encontrada.');target.bpm=next.bpm;target.studio={...target.studio,sections:target.studio?.sections||[],grid:{beats:next.beats,offset:next.offset}}},active)||!active()||!alive())return;
    await mixer.setMetronome({...next,enabled:mixer.metronome?.enabled,volume:Number($('studioClickVolume').value)});dialog.close();showGrid();drawRuler();notice('BPM e grade salvos.');
   });
 };
 $('studioClick').onclick=()=>run(async()=>{if(session.loading||session.recording||session.busy)return;await mixer.setMetronome({...grid(),enabled:!mixer.metronome?.enabled,volume:Number($('studioClickVolume').value)});$('studioClick').setAttribute('aria-pressed',String(mixer.metronome.enabled));clock()});
 $('studioClickVolume').oninput=e=>{if(mixer.metronome){mixer.metronome.volume=Number(e.target.value);mixer.clickGain.gain.value=mixer.metronome.volume}};
 $('studioExport').onclick=()=>{
  if(session.loading||session.recording||session.busy||session.exporting)return;
  const ranges=[{id:'all',name:'Música inteira',start:0,end:mixer.duration}];
  if(mixer.loop)ranges.push({id:'loop',name:'Intervalo em repetição (uma vez)',start:mixer.loop.start,end:mixer.loop.end});
  for(const [i,s] of (music(song.id)?.studio?.sections||[]).entries())if(s.end<=mixer.duration)ranges.push({id:'part-'+i,name:s.name,start:s.start,end:s.end});
  const el=form('Exportar mix em WAV','<p>O arquivo estéreo inclui cortes, posições, volumes, pan, mudo, solo e saída geral. A exportação roda no seu aparelho e não altera os originais.</p>'+
   picker('Trecho','range',ranges.map(r=>opt(r.id,r.name,'all')).join(''))+
   picker('Tom do áudio','semitones',opt('0','Original','0')+(mixer.semitones?opt(String(mixer.semitones),'Como estou ensaiando ('+(mixer.semitones>0?'+':'')+mixer.semitones+' semitons)','0'):''))+
   picker('Velocidade','rate',opt('1','Original (1×)','1')+(mixer.rate!==1?opt(String(mixer.rate),'Como estou ensaiando ('+mixer.rate+'×)','1'):''))+
   '<label class="check"><input type="checkbox" name="protect" checked>Reduzir o volume se o mix ultrapassar o limite do WAV</label>'+
   (mixer.metronome?.enabled?'<label class="check"><input type="checkbox" name="click">Incluir click gerado no arquivo</label>':'')+
   '<p>WAV PCM de 16 bits, estéreo, 44,1 kHz. Até dez minutos por exportação. Tom e velocidade são processados separadamente. Click/guia marcados como não transpor mantêm o tom original.</p>',async f=>{
    if(session.recording||session.busy||session.exporting||!alive())throw Error('Aguarde a operação atual do estúdio.');
    const range=ranges.find(r=>r.id===f.range);if(!range)throw Error('Escolha um trecho.');
    const active=saveContext(),controller=new AbortController(),cancel=()=>controller.abort();session.exportController=controller;dialog.addEventListener('close',cancel,{once:true});session.exporting=true;clock();$('formError').textContent='Gerando o áudio… Aguarde antes de fechar esta janela.';
    try{
     // Yield once so the pending state is visible before allocating the offline graph.
     await new Promise(resolve=>setTimeout(resolve,30));if(!active()||!alive())return;
     const result=await studioRenderMix(mixer,{start:range.start,end:range.end,rate:Number(f.rate),protect:f.protect==='on',click:f.click==='on',independent:true,semitones:Number(f.semitones),signal:controller.signal,progress:percent=>{if(active()&&alive())$('formError').textContent='Preparando o áudio · '+percent+'%'}});
     if(!active()||!alive())return;
     saveBlob(result.blob,(song.title+' - '+range.name).replace(/[<>:"/\\|?*\x00-\x1f]/g,'_').slice(0,180)+'.wav');dialog.close();
     const detail=result.scale<1?' O volume foi reduzido para evitar saturação.':result.peak>1?' O mix excedeu o limite; reduza os volumes ou ative a proteção.':'';
     notice('Mix WAV exportado.'+detail);
    }finally{dialog.removeEventListener('close',cancel);session.exportController=null;session.exporting=false;if(alive())clock()}
   },'Gerar e baixar WAV');
  el.elements.range.focus();
 };
 showGrid();return grid;
}
