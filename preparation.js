let trackIndex=new Map();
const normalName=value=>String(value).normalize('NFD').replace(/\p{M}/gu,'').toLowerCase();
function matchesTeamRole(profile,role){const synonyms={voz:['voz','vocal','soprano','contralto','tenor'],violao:['violao','violonista'],guitarra:['guitarra','guitarrista'],baixo:['baixo','baixista'],teclado:['teclado','tecladista','piano'],bateria:['bateria','baterista']};const norm=normalName(role),text=normalName(profile);return (synonyms[norm]||[norm]).some(term=>text.includes(term))}
function planPreparation(p){
 const online=Boolean(bandSession),me=bandSession?.user.id;
 const marks=online?(bandSnapshot?.rehearsals||[]).filter(r=>r.planId===p.id&&p.items.some(i=>i.id===r.itemId)&&p.team.includes(r.userId)):p.items.filter(i=>p.rehearsed?.includes(i.id)).map(i=>({itemId:i.id}));
 const expected=p.items.length*(online?p.team.length:1),done=marks.length;
 return {expected,done,percent:expected?Math.round(done/expected*100):0,own:new Set(marks.filter(r=>!online||r.userId===me).map(r=>r.itemId)),marks,canMark:(!online||p.team.includes(me))&&!bandSession?.offline};
}
async function showDeviceAudio(plan,rows){
 const scope=bandSession;
 try{
  const local=scope?null:await localAudio('readonly',s=>s.getAll());
  for(const [index,row] of rows.entries()){
   if(!row.isConnected||scope!==bandSession)return;
   const song=music(plan.items[index].songId),label=document.createElement('small');
   let records;
   if(scope){
    const manifest=await offlineSongManifest(song.id);
    records=[];
    for(const record of manifest?.records||[]){
     try{if((await offlineBlob(record)).size)records.push(record)}catch{}
    }
   }else records=local.filter(r=>r.songId===song.id&&r.blob?.size);
   const playable=voiceGuideMedia(records,song).filter(r=>r.purpose!=='guide-sample'),pack=song.studio?.package?.tracks||[];
   const roles=playable.map(r=>r.purpose==='guide-render'?'guide':pack.find(t=>t.id===r.id)?.role||packageFileInfo(r.name).role);
   const partial=pack.some(t=>!playable.some(r=>r.id===t.id));
   label.textContent=playable.length?(partial?'Áudio parcial':'Áudio no aparelho')+' · '+playable.length+' faixa(s) · '+(roles.includes('click')?'com click':'sem click')+' · '+(roles.includes('guide')?'com guia':'sem guia'):'Sem áudio neste aparelho';
   if(row.isConnected&&scope===bandSession)row.querySelector('.planStudy')?.append(label);
  }
 }catch{for(const row of rows)if(row.isConnected)row.querySelector('.planStudy')?.append(' · Áudio local não verificado')}
}
function bindPlanAudioCheck(p){
 if(!p.items.length)return;
 const check=document.createElement('button');check.textContent='Conferir repertório';
 main.querySelector('.tools').append(check);
 check.onclick=async()=>{
  modal('Conferir repertório','<p role="status" id="audioCheckStatus"></p><ul id="audioCheckIssues"></ul>');
  const status=$('audioCheckStatus'),issues=$('audioCheckIssues'),scope=bandSession;
  const active=()=>dialog.open&&status.isConnected&&scope===bandSession;
  let verified=0;
  function issue(message){const li=document.createElement('li');li.textContent=message;issues.append(li)}
  try{
   const decoder=new OfflineAudioContext(1,1,8000);
   for(const [index,item] of p.items.entries()){
    if(!active())return;
    const song=music(item.songId),prefix=(index+1)+'. '+song.title;
    try{
     const records=voiceGuideMedia(scope?await offlineTracks(song.id):await studioTracks(song.id),song).filter(r=>r.purpose!=='guide-sample');
     const expected=song.studio?.package?.tracks||[];
     if(!records.length&&!expected.length)issue(prefix+' · sem áudio no aparelho.');
     for(const t of expected)if(!records.some(r=>r.id===t.id))issue(prefix+' · '+t.name+' ausente neste aparelho.');
     for(const record of records){
      if(!active())return;
      status.textContent='Conferindo '+prefix+' · '+record.name;
      try{
       const blob=scope?await offlineBlob(record):record.blob;
       if(!blob?.size)throw Error();
       const audio=await decoder.decodeAudioData(await blob.arrayBuffer());
       if(!audio.length||!audio.duration)throw Error();
       verified++;
      }catch{issue(prefix+' · '+record.name+' não abriu neste aparelho.')}
     }
    }catch{issue(prefix+' · não foi possível consultar os arquivos.')}
   }
   if(active())status.textContent=verified+' faixa(s) decodificada(s) · '+issues.children.length+' pendência(s).';
  }catch{if(active())status.textContent='Não foi possível iniciar a conferência de áudio neste navegador.'}
 };
}
function enhancePlan(p){
 bindPlanAudioCheck(p);
 if(bandSession&&!bandSession.offline){const download=document.createElement('button');download.textContent='Baixar repertório offline';bindOfflineDownload(download,p.items.map(i=>i.songId));main.querySelector('.tools').append(download)}
 const status=planPreparation(p),me=db.people.find(u=>u.id===bandSession?.user.id),leader=!bandSession||bandSession.role==='leader';
 const panel=document.createElement('section');panel.className='panel preparationPanel';
 panel.innerHTML=`<div><span class="eyebrow">PREPARAÇÃO PARA O ENCONTRO</span><h2>${bandSession?'A banda está':'Seu repertório está'} ${status.percent}% ${bandSession?'pronta':'pronto'}</h2><p>${status.done} de ${status.expected} ${bandSession?'marcações de ensaio':'música(s) ensaiada(s)'}${me?' · Você está como '+esc(me.role):''}</p></div><div class="readiness"><progress max="100" value="${status.percent}" aria-label="Preparação do repertório">${status.percent}%</progress><small>Ensaie cada música e marque “Ensaiei”.</small></div>`;
 main.querySelector('.panel')?.before(panel);
 if(leader){const button=document.createElement('button');button.innerHTML=icon('users')+'Sugerir equipe';button.onclick=()=>suggestTeamForm(p);main.querySelector('.tools').append(button)}
 if(bandSession){const refresh=document.createElement('button');refresh.textContent='Atualizar preparação';refresh.onclick=async()=>{try{await loadBand();render()}catch(e){notice(e.message)}};main.querySelector('.tools').append(refresh)}
 main.querySelectorAll('.planrow').forEach((row,index)=>{const item=p.items[index],done=status.own.has(item.id),actions=document.createElement('div');actions.className='planStudy';actions.innerHTML=link('Multitrack','estudio/'+item.songId+'/'+p.id+'/'+item.id,'button')+`<button class="rehearsedButton ${done?'completed':''}" aria-pressed="${done}" ${status.canMark?'':'disabled'}>${icon(done?'check':'play')}${done?'Ensaiei':'Marcar como ensaiada'}</button>`;row.append(actions);actions.querySelector('button').onclick=async e=>{e.currentTarget.disabled=true;try{if(bandSession){await bandApi('/rehearsals',{method:'POST',body:{planId:p.id,itemId:item.id,done:!done}});await loadBand();render()}else if(await commit(n=>{const x=n.plans.find(x=>x.id===p.id);x.rehearsed=(x.rehearsed||[]).filter(id=>id!==item.id);if(!done)x.rehearsed.push(item.id)}))render()}catch(err){notice(err.message);e.target.disabled=false}}});
 void showDeviceAudio(p,[...main.querySelectorAll('.planrow')]);
 if(bandSession)main.querySelectorAll('.person').forEach((row,index)=>{const id=p.team[index],done=status.marks.filter(r=>r.userId===id).length;row.insertAdjacentHTML('beforeend',`<span class="memberReady">${done}/${p.items.length} ensaiada(s)</span>`)});
 refreshTrackIndex();
}
function suggestPlanTeam(people,plans,availability,request){
 const used=new Set(),missing=[],assignments=[];
 for(const role of request.roles){const eligible=people.filter(p=>!used.has(p.id)&&matchesTeamRole(p.role,role)&&!availability.some(a=>a.userId===p.id&&a.date===request.date));
  const load=id=>plans.filter(p=>p.id!==request.id&&p.date.slice(0,7)===request.date.slice(0,7)&&p.team.includes(id)).length;
  eligible.sort((a,b)=>load(a.id)-load(b.id)||a.name.localeCompare(b.name,'pt-BR'));const person=eligible[0];if(person){used.add(person.id);assignments.push({id:person.id,role})}else missing.push(role);
 }
 return {assignments,missing};
}
function suggestTeamForm(p){
 form('Sugerir equipe',field('Funções necessárias, separadas por vírgula','roles','Voz, Violão, Guitarra, Baixo, Teclado, Bateria','required maxlength="500"')+'<p>As sugestões usam as funções cadastradas, a disponibilidade e quem tem menos escalas no mês. Você revisa antes de salvar.</p>',f=>{const roles=f.roles.split(',').map(s=>s.trim()).filter(Boolean).slice(0,20),result=suggestPlanTeam(db.people,db.plans,bandSnapshot?.availability||[],{...p,roles});if(!result.assignments.length)throw Error('Nenhum integrante disponível para essas funções. Confira o cadastro da equipe.');form('Revisar equipe sugerida',result.assignments.map(a=>`<label class="check"><input name="member" type="checkbox" value="${a.id}" checked><span>${esc(db.people.find(u=>u.id===a.id).name)}<small>${esc(a.role)}</small></span></label>`).join('')+(result.missing.length?`<p class="warning">Sem integrante disponível: ${esc(result.missing.join(', '))}.</p>`:'')+'<p>Salvar substitui a equipe deste encontro. O repertório permanece.</p>',(_,el)=>finish(n=>n.plans.find(x=>x.id===p.id).team=new FormData(el).getAll('member')))},'Gerar sugestão');
}
async function refreshTrackIndex(){
 const expected=bandSession;
 try{const records=bandSession?await bandApi('/media-index'):await localAudio('readonly',s=>s.getAll());if(expected!==bandSession)return;trackIndex=new Map();for(const r of records.filter(r=>r.purpose!=='guide-sample'&&(r.purpose!=='guide-render'||music(r.songId)?.studio?.guide?.renderId===r.id)))trackIndex.set(r.songId,(trackIndex.get(r.songId)||0)+(r.count||1));
  document.querySelectorAll('[data-track-song]').forEach(el=>{const count=trackIndex.get(el.dataset.trackSong)||0;el.textContent=count?songMediaLabel(count):'Sem áudio importado';el.classList.toggle('hasTracks',Boolean(count))});
 }catch{ /* The library remains usable if audio storage is unavailable. */ }
}
function enhanceSong(s){
 const details=document.createElement('section');details.className='songOverview panel';
 details.innerHTML=`<div class="songArtwork">${songArtwork(s)}</div><div class="songOverviewInfo"><span class="eyebrow">${esc(s.tag||'REPERTÓRIO DO MINISTÉRIO')}</span><h2>${esc(s.title)}</h2><p>${esc(s.artist||'Artista não informado')}</p><div class="songMetrics"><span><small>TOM</small><strong>${esc(s.target||'—')}</strong></span><span><small>BPM</small><strong>${s.bpm||'—'}</strong></span><span><small>ÁUDIO</small><strong data-track-song="${s.id}">${trackIndex.get(s.id)||0} faixa(s)</strong></span></div></div><a class="button primary" href="#estudio/${s.id}">${icon('headphones')}Ouvir multitrack</a>`;
 details.insertAdjacentHTML('beforeend',`<button data-song-details="${s.id}" class="songDetailsButton">Versões e arquivos</button>`);main.querySelector('.head').after(details);
 const score=$('score');if(score){const tabs=document.createElement('div');tabs.className='songTabs';tabs.setAttribute('role','tablist');tabs.setAttribute('aria-label','Conteúdo da música');tabs.innerHTML='<button role="tab" id="chartTab" aria-selected="true" aria-controls="score">Cifra</button><button role="tab" id="lyricTab" aria-selected="false" aria-controls="score">Letra</button>'+link('Áudio e multitrack','estudio/'+s.id,'button');score.setAttribute('role','tabpanel');score.setAttribute('aria-labelledby','chartTab');score.before(tabs);
  const select=lyrics=>{tabs.querySelectorAll('[role=tab]').forEach((b,i)=>{b.setAttribute('aria-selected',String(i===Number(lyrics)));b.tabIndex=i===Number(lyrics)?0:-1});score.setAttribute('aria-labelledby',lyrics?'lyricTab':'chartTab');if(lyrics){score.innerHTML='';const content=document.createElement('div');content.className='lyricsText';content.textContent=parse(s.versions[s.version]).map(line=>line.replace(/\x01[^\x02]*\x02/g,'').trimEnd()).join('\n').replace(/\n{3,}/g,'\n\n').trim();score.append(content)}else renderChart(s,score)};
  tabs.querySelector('#chartTab').onclick=()=>select(false);tabs.querySelector('#lyricTab').onclick=()=>select(true);tabs.addEventListener('keydown',e=>{if(e.target.getAttribute('role')!=='tab'||!['ArrowLeft','ArrowRight','Home','End'].includes(e.key))return;e.preventDefault();const lyrics=e.key==='End'||(e.key!=='Home'&&e.target.id==='chartTab');select(lyrics);tabs.querySelector(lyrics?'#lyricTab':'#chartTab').focus()});
 }
 if(typeof requestedSongTab!=='undefined'&&requestedSongTab?.id===s.id){const tab=requestedSongTab.tab;requestedSongTab=null;if(tab==='lyrics')$('lyricTab')?.click()}
 refreshTrackIndex();
}
