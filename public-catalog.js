let churchUploadsAvailable=false;
const catalogBase='/api/band/catalog';
async function catalogApi(path,options={}){
 const response=await fetch(catalogBase+path,{cache:'no-store',...options});
 if(!response.ok){const result=await response.json().catch(()=>({}));throw Error(result.error||'O repertório publicado está indisponível.');}
 return response.json();
}
function chartReferences(text){
 const lines=text.trim().split(/\r?\n/).map(line=>line.trim()).filter(Boolean);
 const links=lines.map(line=>{
  const match=line.match(/^(?:(Principal|Simplificada):\s*)?(https?:\/\/\S+)$/i);
  const club=match&&clubAddress(match[2]);
  return club?{url:club.address,label:club.view==='simple'?'Cifra simplificada':'Cifra principal'}:null;
 });
 return links.length&&links.every(Boolean)?links:null;
}
function publicChartReader(section,song){
 const refs=chartReferences(song.chart);
 if(refs){
  section.append(node('p','Esta música tem referências externas. A cifra para leitura aqui ainda não foi adicionada.'));
  for(const ref of refs){
   const anchor=node('a',ref.label,'button');anchor.href=ref.url;anchor.target='_blank';anchor.rel='noopener noreferrer';section.append(anchor);
  }
  return;
 }
 section.classList.add('publicReader');
 const reader=node('div','','publicReaderBody');reader.innerHTML=scoreControlsMarkup();section.append(reader);
 const controls=reader.querySelector('.rehearsal-controls');
 if(!song.alternative&&song.versionName)controls.prepend(node('strong',song.versionName));
 const dock=node('div','','readerDock');
 dock.setAttribute('role','group');dock.setAttribute('aria-label','Rolagem automática');
 const speed=$('speed'),speedLabel=speed.closest('label');
 const value=node('output',String(rehearsalSpeed));value.setAttribute('aria-live','polite');
 const minus=node('button','−'),plus=node('button','+');
 minus.setAttribute('aria-label','Diminuir velocidade');plus.setAttribute('aria-label','Aumentar velocidade');
 function updateSpeed(step){
  rehearsalSpeed=Math.max(1,Math.min(3,rehearsalSpeed+step));
  speed.value=String(rehearsalSpeed);value.textContent=String(rehearsalSpeed);
  minus.disabled=rehearsalSpeed===1;plus.disabled=rehearsalSpeed===3;
 }
 minus.onclick=()=>updateSpeed(-1);plus.onclick=()=>updateSpeed(1);updateSpeed(0);
 speedLabel.hidden=true;
 dock.append(node('span','Rolagem'),minus,value,plus,$('scrollBtn'));
 reader.append(dock);
 const versionSelect=node('select');
 const arrangements={principal:{key:song.key||'',chart:song.chart}};
 if(song.alternative){
  arrangements.alternativa=song.alternative;
  const label=node('label','Versão');versionSelect.setAttribute('aria-label','Versão');
  const firstSimple=song.alternative.name==='Principal';
  for(const [id,name] of [['principal',firstSimple?'Simplificada':'Principal'],['alternativa',song.alternative.name]]){
   const option=node('option',name);option.value=id;versionSelect.append(option);
  }
  label.append(versionSelect);controls.prepend(label);
 }
 function tuningControl(name){
  const label=node('label',name),select=node('select');
  select.setAttribute('aria-label',name);label.append(select);controls.append(label);return select;
 }
 const sourceKey=tuningControl('Tom das formas originais');
 const target=tuningControl('Meu tom');
 const reset=node('button','Original');controls.append(reset);reset.onclick=()=>{target.value=sourceKey.value;target.onchange()};
 const capo=tuningControl('Capotraste');
 for(let i=0;i<=11;i++)capo.add(new Option(i?i+'ª casa':'Sem capotraste',String(i)));
 let current;
 const diagrams=node('div','','practiceChords'); controls.after(diagrams);
 function tune(){
  stopMusicPractice();
  current.target=target.value||sourceKey.value;
  current.capo=Number(capo.value);
  const byline=section.querySelector('h1 + p');
  if(byline)byline.textContent=[song.artist,chartInfo(current)].filter(Boolean).join(' · ');
  renderChart(current,$('score'));
  renderPracticeChords(current,diagrams);
 }
 function setBase(preferred){
  const key=sourceKey.value;
  current.versions.main.key=key;
  target.innerHTML=targetKeys(key,preferred||key);
  target.disabled=capo.disabled=!key;
  if(!key)capo.value='0';
  tune();
 }
 function showArrangement(){
  stopRehearsalScroll();
  const arrangement=arrangements[versionSelect.value]||arrangements.principal;
  const key=keyOK(arrangement.key)?arrangement.key:'';
  sourceKey.innerHTML=opt('','Selecionar tom','')+allKeys.map(k=>opt(k,k,key)).join('');
  sourceKey.value=key;sourceKey.parentElement.hidden=Boolean(key);
  const primary=arrangement===arrangements.principal;
  capo.value=String(primary?song.capo||0:0);
  current={target:key,capo:0,version:'main',versions:{main:{key,pre:encodeChart(arrangement.chart)}}};
  setBase(readPersonalTone(personalToneKey(song.id,versionSelect.value,'publica'),key)||(primary?song.target:key));
  bindScoreControls(current);
 }
 sourceKey.onchange=()=>setBase(sourceKey.value);target.onchange=()=>{savePersonalTone(personalToneKey(song.id,versionSelect.value,'publica'),target.value||sourceKey.value);tune()};capo.onchange=tune;
 versionSelect.onchange=showArrangement;showArrangement();
 const options=node('details','','readerSettings');
 options.append(node('summary','Ajustes e ferramentas de ensaio'));
 reader.prepend(options);options.append(controls,diagrams);
 mountPracticeTools(controls,()=>current,song.bpm);
}
async function publicSongPage(id){
 main.innerHTML=link('Voltar à busca','inicio','back');
 const section=node('section','Carregando música…','panel');main.append(section);
 try{
  const song=await catalogApi('/song/'+encodeURIComponent(id));if(!section.isConnected)return;
  mountSongScreen(song,true);
 }catch(error){section.textContent=error.message;}
}
async function churchPage(token,id,options={}){
 const section=node('section','','churchCollection');main.replaceChildren(section);
 section.innerHTML='<div class="churchSkeleton" role="status" aria-label="Carregando louvores"><span></span><span></span><span></span></div>';
 const base='/api/band/church/'+encodeURIComponent(token);
 try{
  let data,access;
  if(token==='home'){access=id?await cultRead('/church/home/song/'+encodeURIComponent(id),{planId:options.sharedPlan?.plan.id}):await sharedList('/church/home');data=access.data;}
  else{const response=await fetch(base+(id?'/song/'+encodeURIComponent(id):''),{cache:'no-store',credentials:'omit'});data=await response.json();if(response.status===404&&options.fallback){if(section.isConnected)options.fallback();return;}if(!response.ok)throw Error(data.error||'Não foi possível abrir o link.');}
  if(!section.isConnected)return;
  const collection=token==='home'?'#musicas':'#igreja/'+token;
  if(token==='home')churchUploadsAvailable=!access?.offline;
  if(id){
   if(access?.offline&&options.sharedPlan){const saved=await cultOffline.lookup('/open-plans/'+encodeURIComponent(options.sharedPlan.plan.id)),itemId=options.sharedPlan.plan.items[options.sharedPlan.index]?.id,index=saved?.data.plan.items.findIndex(item=>item.id===itemId&&item.songId===id)??-1;if(index<0)throw Error('Esta posição não está na cópia preparada. Abra o repertório offline novamente.');options.sharedPlan={plan:saved.data.plan,index};}
   if(!section.isConnected)return;mountSongScreen(data,true,{churchToken:token,audioBase:base+'/audio/',back:options.back||{href:collection,label:'Voltar aos louvores da igreja'},sharedPlan:options.sharedPlan,offline:access?.offline});if(access?.offline)cultOfflineBanner(main,access.savedAt);return;}
  churchUploadsAvailable=token==='home'&&data.uploads===true&&canEditShared();
  section.innerHTML='<header class="churchHero"><div class="churchHeroCopy"><span class="churchEyebrow">LOUVOR LIVRE · NOSSA IGREJA</span><h1>Um só lugar.<br>Todos os nossos louvores.</h1><p>Cifras, letras e multitracks para preparar o próximo encontro.</p><div class="churchHeroActions"></div></div><div class="churchHeroStamp" aria-hidden="true"><span>♬</span><small>JUNTOS EM HARMONIA</small></div></header><section class="churchLibrary" aria-label="Coleção de músicas"><div class="churchLibraryHeading"><div><span class="churchEyebrow">PARA ENSAIAR E TOCAR</span><h2>Nosso repertório</h2></div><p class="churchCount" role="status"></p></div><div class="churchSearch"><span aria-hidden="true">⌕</span><input type="search" placeholder="Qual música vamos tocar?" aria-label="Buscar música ou artista"></div><div class="churchFilters" role="group" aria-label="Filtrar músicas"></div><div class="churchGrid"></div></section>';
  if(options.filter==='audio'){section.querySelector('h1').textContent='O som da nossa igreja.';section.querySelector('.churchHeroCopy>p').textContent='Abra uma multitrack para ajustar o mix e preparar o próximo encontro.';section.querySelector('.churchLibraryHeading h2').textContent='Multitracks';}
  if(access?.offline)cultOfflineBanner(section,access.savedAt);
  const actions=section.querySelector('.churchHeroActions');
  if(token==='home'&&canEditShared()){const add=node('button','+ Adicionar música','primary');add.onclick=()=>openChurchEditor();actions.append(add);}
  if(churchUploadsAvailable){const upload=node('button','Enviar multitrack','churchUpload');upload.onclick=openPackageImport;actions.append(upload);}
  const search=section.querySelector('input'),count=section.querySelector('.churchCount'),list=section.querySelector('.churchGrid'),filters=section.querySelector('.churchFilters'),sorting=node('label','Ordenar por'),sort=node('select'),searchStatus=node('p','','songSearchStatus');let filter=options.favorites?'favorites':options.filter||'all',limit=40,remoteMatches=null,generation=0,timer;
  sort.setAttribute('aria-label','Ordenar músicas');for(const [value,label] of [['title','Título'],['recent','Mais recentes'],['key','Tom']])sort.add(new Option(label,value));sorting.className='churchSort';sorting.append(sort);filters.after(sorting,searchStatus);searchStatus.setAttribute('role','status');search.placeholder='Título, artista ou trecho da letra';
  const favoriteScope='igreja-'+token;
  const editAction=(button,song)=>async()=>{button.disabled=true;button.textContent='Abrindo…';try{await openChurchEditor(song.id)}finally{if(button.isConnected){button.disabled=false;button.textContent='Editar'}}};
  function draw(){
   if(!section.isConnected)return;
   const term=normalizedSongText(search.value),tokens=term.split(/\s+/).filter(Boolean),pool=remoteMatches||data.songs;
   const songs=pool.filter(s=>(remoteMatches||tokens.every(t=>normalizedSongText(s.title+' '+s.artist).includes(t)))&&(filter==='all'||filter==='audio'&&s.audioCount>0||filter==='chart'&&s.kind==='chart'||filter==='favorites'&&localStorage.getItem(favoriteStorageKey(s,favoriteScope))==='1')).sort((a,b)=>sort.value==='recent'?(b.addedOrder||0)-(a.addedOrder||0):sort.value==='key'?(a.key||'zz').localeCompare(b.key||'zz')||a.title.localeCompare(b.title,'pt-BR'):a.title.localeCompare(b.title,'pt-BR',{numeric:true}));
   const identities=new Map();for(const song of data.songs){const key=songIdentity(song);identities.set(key,(identities.get(key)||0)+1)}
   list.replaceChildren();count.textContent=songs.length+(songs.length===1?' música':' músicas');
   for(const song of songs.slice(0,limit)){
    const card=node('article','','churchSongCard'),row=node('a','','churchSongLink');row.href=collection+'/'+encodeURIComponent(song.id);const art=node('span',song.audioCount?'♫':'♩','churchSongArt');art.setAttribute('aria-hidden','true');const identity=node('span','','churchSongIdentity');identity.append(node('h3',song.title),node('p',song.artist||'Artista não informado'));row.append(art,identity);const foot=node('div','','churchSongFoot');
    if(song.audioCount&&token==='home'){const studio=node('a','Abrir estúdio','churchStudioLink');studio.href='#estudio/'+encodeURIComponent(song.id);foot.append(studio)}
    foot.append(node('span',song.audioCount?'Multitrack · '+song.audioCount+' faixas':song.kind==='chart'?'Cifra disponível':'Áudio','churchSongType'));if(song.key)foot.append(node('span',song.key,'churchKey'));
    foot.append(favoriteButton(song,favoriteScope,draw));
    if(token==='home'&&canEditShared()){const edit=node('button','Editar','churchEdit');edit.setAttribute('aria-label','Editar '+song.title);edit.onclick=editAction(edit,song);foot.append(edit);if(identities.get(songIdentity(song))>1)foot.append(node('small','Possível duplicata','churchDuplicate'))}
    card.append(row,foot);list.append(card);
   }
   if(songs.length>limit){const more=node('button','Mostrar mais '+Math.min(40,songs.length-limit)+' músicas','churchMore');more.onclick=()=>{limit+=40;draw()};list.append(more)}
   if(!songs.length){const empty=node('div','','churchEmpty');let text=term?'Nenhuma música corresponde à busca.':filter==='favorites'?'Suas favoritas aparecem aqui. Toque no coração de uma música.':filter==='audio'?'Ainda não há multitracks disponíveis. Quem administra o acervo pode enviar as faixas pelo Estúdio.':'Ainda não há músicas nesta coleção.';empty.append(node('p',text));if(!term&&filter==='favorites'){const all=node('button','Ver todos os louvores');all.onclick=()=>{filter='all';draw()};empty.append(all)}else if(!term&&canEditShared()){const add=node('button',filter==='audio'?'Enviar multitrack':'Adicionar música','primary');add.onclick=filter==='audio'?openPackageImport:()=>openChurchEditor();empty.append(add)}list.append(empty)}
   for(const button of filters.children)button.setAttribute('aria-pressed',String(button.dataset.filter===filter));
  }
  for(const [value,label] of [['all','Todas'],['chart','Cifras'],['audio','Multitracks'],['favorites','Favoritas']]){const button=node('button',label);button.dataset.filter=value;button.onclick=()=>{filter=value;limit=40;draw()};filters.append(button)}
  search.oninput=()=>{limit=40;remoteMatches=null;generation++;const current=generation;clearTimeout(timer);draw();if(!search.value.trim()){searchStatus.textContent='';return}searchStatus.textContent='Buscando também na letra…';timer=setTimeout(async()=>{try{const response=await fetch(base+'?search='+encodeURIComponent(search.value.slice(0,200)),{credentials:'omit',cache:'no-store'});if(!response.ok)throw Error();const result=await response.json();if(!section.isConnected||generation!==current)return;remoteMatches=result.songs;searchStatus.textContent='Busca por título, artista e letra.';draw()}catch{if(section.isConnected&&generation===current)searchStatus.textContent='Busca na letra indisponível agora; exibindo títulos e artistas.'}},200)};
  sort.onchange=()=>{limit=40;draw()};draw();document.title=(filter==='favorites'?'Favoritas':'Louvores da igreja')+' · Louvor Livre';
 }catch(error){if(error.status===404&&options.fallback){if(section.isConnected)options.fallback();return;}if(section.isConnected)section.replaceChildren(node('h1','Link da igreja'),node('p',error.message));}
}
async function openChurchEditor(id,options={}){
 if(!requestSharedEditor())return;
 try{
  const existing=id?(await cultRead('/open-song-sync/'+encodeURIComponent(id))).data:null;let saving=false;
  const version=options.version|| (existing?.version==='simple'?'simple':'main'),arrangement=existing?.versions[version];
  const el=form(options.title||(existing?'Editar música e cifra':'Adicionar música'),
   '<p class="churchEditorIntro">'+'A música e a cifra ficam salvas primeiro neste aparelho e sincronizam quando houver conexão. As versões não editadas e os áudios são preservados.'+'</p><div class="churchEditorGrid">'+field('Título','title',existing?.title||options.prefill?.title||'','required maxlength="250"')+field('Artista','artist',existing?.artist||options.prefill?.artist||'','maxlength="250"')+'</div>'+picker('Categoria na busca','category',opt('','Sem categoria',existing?.category||'')+opt('Louvor','Louvor',existing?.category)+opt('Adoração','Adoração',existing?.category))+'<div class="churchEditorGrid churchEditorTuning">'+picker('Versão','version',opt('main','Principal',version)+opt('simple','Simplificada',version))+picker('Tom dos acordes','key',selectKeys(arrangement?.key||options.prefill?.key||'',true))+field('Capotraste','capo',existing?.capo||0,'type="number" min="0" max="11" required')+'</div>'+area('Letra e acordes','chart',arrangement?.chart||options.prefill?.chart||'',680000,14)+'<p class="churchEditorHint">Mantenha os acordes na linha acima da letra. Os espaços e as quebras de linha serão preservados.</p>',
   async values=>{
    await save(values,false);
   },options.submit||'Salvar no Louvor',existing?'<button type="button" id="saveSongCopy">Salvar como nova</button>':'');
  async function save(values,copy){
   if(saving)return;saving=true;try{
    const catalog=await sharedList('/church/home'),duplicate=duplicateSong(catalog.data.songs,{id:copy?null:existing?.id,title:values.title,artist:values.artist},copy?null:existing?.id);
    if(duplicate){el.querySelector('.churchDuplicateChoice')?.remove();const choice=node('section','','churchDuplicateChoice'),open=node('button','Editar / mesclar com a existente');open.type='button';choice.append(node('p','Já existe: '+duplicate.title+' · '+duplicate.artist),node('small','Reúna as versões na música existente em vez de duplicar o cadastro.'),open);open.onclick=()=>openChurchEditor(duplicate.id,{mergeDraft:{...values}});el.querySelector('.formfoot').before(choice);throw Error('Música já cadastrada. Revise a existente ou diferencie o título / artista.');}
    const copyVersions=copy?{...existing.versions,[values.version]:{key:values.key,chart:values.chart}}:undefined;
    if(existing)await preserveSetlistCopies(setlistSnapshot(cultSongSync.reader(existing)));const selectedCopies=copyChoices();
    const result=await cultSongSync.queue(copy?null:existing,{...values,capo:Number(values.capo),...(copy?{copyVersions,target:existing.target}:{} )});
    if(existing&&!copy){const editor=structuredClone(existing);Object.assign(editor,{title:values.title,artist:values.artist,capo:Number(values.capo)});editor.versions[values.version]={key:values.key,chart:values.chart};await updateSetlistCopies(setlistSnapshot(cultSongSync.reader(editor)),selectedCopies);}
    if(!el.isConnected||!dialog.open)return;
    if(options.onSaved){dialog.close();await options.onSaved(result);return;}
    invalidateSharedLists();dialog.close();location.hash='musicas/'+result.id;render();notice('Música e cifra salvas no aparelho. Acompanhe a sincronização no botão de ajustes.');
   }finally{saving=false;}
  }
  const copyChoices=mountSetlistCopyChoices(el,existing?.id);
  if(existing)el.querySelector('#saveSongCopy').onclick=async()=>{if(!el.reportValidity())return;try{await save(Object.fromEntries(new FormData(el)),true)}catch(error){el.querySelector('#formError').textContent=error.message;}};
  el.classList.add('churchEditor');el.elements.chart.wrap='off';el.elements.chart.spellcheck=false;el.elements.chart.setAttribute('autocapitalize','off');el.elements.chart.setAttribute('autocorrect','off');let editingVersion=version;
  if(options.mergeDraft){const note=node('section','','churchDuplicateChoice'),apply=node('button','Usar nova cifra na versão selecionada');apply.type='button';note.append(node('p','Mesclar na música existente'),node('small','Confira a versão antes de salvar. O texto anterior fica no histórico; as demais versões e áudios são preservados.'),apply);apply.onclick=()=>{el.elements.chart.value=options.mergeDraft.chart;el.elements.key.value=options.mergeDraft.key;el.elements.capo.value=options.mergeDraft.capo;notice('Cifra preparada. Confira e salve explicitamente para concluir a mesclagem.')};el.elements.chart.closest('label').before(note);}
  const tuning=node('p','','churchEditorHint');el.elements.capo.closest('label').after(tuning);
  const updateTuning=()=>{const capo=Number(el.elements.capo.value)||0,tone=existing?.target||soundingSongKey(el.elements.key.value,capo),form=playingKey({target:tone,capo,version:'main',versions:{main:{key:el.elements.key.value}}});tuning.textContent='Ao abrir: Tom '+(tone||'—')+' · Forma '+(form||'—')+' · Capo '+(capo||'—')};el.elements.capo.addEventListener('input',updateTuning);el.elements.key.addEventListener('change',updateTuning);updateTuning();
  if(options.lockVersion)el.elements.version.closest('label').hidden=true;
  el.elements.version.onchange=()=>{
   const next=existing?.versions[el.elements.version.value];
   if(el.elements.chart.value!==(existing?.versions[editingVersion]?.chart||'')&&el.elements.chart.value.trim()){el.elements.version.value=editingVersion;notice('Salve ou reabra a edição antes de trocar de versão.');return;}
   editingVersion=el.elements.version.value;el.elements.chart.value=next?.chart||'';el.elements.key.value=next?.key||'';updateTuning();
  };
 }catch(error){notice(error.message)}
}
async function openChurchLink(){
 const result=await bandApi('/church-link',{method:'POST',body:{}}),url=location.origin+location.pathname+'#igreja/'+result.token;
 modal('Link da igreja','<p>Quem receber este link abre as músicas sem conta. Envie para os músicos da igreja.</p>'+field('Link para compartilhar','churchUrl',url,'readonly')+'<button id="copyChurchLink">Copiar link</button><a class="button" href="#igreja/'+result.token+'">Abrir músicas</a>');
 $('copyChurchLink').onclick=async()=>{try{await navigator.clipboard.writeText(url);notice('Link copiado.');}catch{notice('Selecione e copie o link no campo acima.');}};
}
function publishSongButton(song){
 const online=bandSession&&!bandSession.offline&&bandSession.role==='leader';
 const button=node('button',song.privateChartSource?(online?'Compartilhar áudios':'Uso interno da igreja'):'Publicar no site');
 button.disabled=Boolean(song.privateChartSource&&!online);
 if(online){button.textContent=song.privateChartSource?'Abrir pelo link da igreja':'Publicar no site';button.type='button';button.onclick=async()=>{button.disabled=true;try{if(song.privateChartSource){const result=await bandApi('/church-link',{method:'POST',body:{}});dialog.close();location.hash='igreja/'+result.token+'/'+song.id;return;}const result=await bandApi('/share-song',{method:'POST',body:{songId:song.id,includeChart:true}});location.hash='publicada/'+result.id;notice('Publicação disponível para qualquer pessoa com o link.');}catch(error){notice(error.message)}finally{button.disabled=false}};return button;}
 button.type='button';button.onclick=()=>openPublication(song);return button;
}
function openPublication(song){
 if(song.privateChartSource){notice('Esta cifra foi autorizada para uso interno da igreja e não pode ser publicada no catálogo aberto.');return;}
 const formEl=form('Publicar no site',field('Chave de publicação','ownerKey','','type="password" required autocomplete="off"')+
 '<p>Quem tiver o link poderá consultar a cifra e ouvir as faixas desta música. Publicar novamente atualiza a versão disponível.</p><p id="publishProgress" role="status"></p>',async fields=>{
  const auth={authorization:'Bearer '+fields.ownerKey};
  const send=(path,data)=>catalogApi(path,{method:'POST',headers:{...auth,'content-type':'application/json'},body:JSON.stringify(data)});
  const progress=formEl.querySelector('#publishProgress');
  const active=()=>{if(!dialog.open||!formEl.isConnected)throw Error('Publicação cancelada.');};
  await send('/check',{});
  await publishCatalogSong(song,auth,send,label=>progress.textContent=label,active);
  if(formEl.isConnected&&dialog.open){dialog.close();location.hash='publicada/'+song.id;notice('Música publicada no site.');}
 },'Publicar música');
}

async function publishCatalogSong(song,auth,send,status,active){
  if(song.privateChartSource)throw Error('Esta cifra foi autorizada para uso interno da igreja e não pode ser publicada no catálogo aberto.');
  if(bandSession&&!bandSession.offline){active();status('Publicando sem reenviar os áudios…');return bandApi('/share-song',{method:'POST',body:{songId:song.id,includeChart:true}});}
  const records=(await studioTracks(song.id)).filter(r=>r.purpose!=='guide-sample'&&(!r.vocal||r.approved));
  if(song.studio?.package?.tracks.some(t=>!records.some(r=>r.id===t.id)))throw Error('Há uma faixa ausente no pacote desta música.');
  const tracks=[];
  for(const [i,record] of records.entries()){
   active();status('Enviando faixa '+(i+1)+' de '+records.length+'…');
   const blob=await studioBlob(record);
   if(!blob.size||blob.size>50000000)throw Error('A faixa '+record.name+' precisa ter entre 1 byte e 50 MB.');
   const digest=await crypto.subtle.digest('SHA-256',await blob.arrayBuffer());
   const hash=Array.from(new Uint8Array(digest),b=>b.toString(16).padStart(2,'0')).join('');
   const track={hash,size:blob.size,name:record.name};const upload=await send('/prepare',track);
   if(!upload.exists){
    const url=upload.local?catalogBase+'/upload/'+hash:upload.uploadUrl;
    const result=await fetch(url,{method:'PUT',headers:{'content-type':blob.type||'application/octet-stream',...(upload.local?auth:{})},body:blob});
    if(!result.ok)throw Error('Falha no envio de '+record.name+'. Tente novamente.');
   }
   tracks.push(track);
  }
  active();status('Publicando música…');
  const version=song.versions[song.version];
  const other=song.version==='main'?'simple':song.version==='simple'?'main':null;
  const alternate=other&&song.versions[other];
  const chart=alternate&&parse(alternate).join('\n').replace(/[\x01\x02]/g,'');
  const alternative=chart?.trim()&&!chartReferences(chart)?{name:other==='simple'?'Simplificada':'Principal',key:alternate.key,chart}:undefined;
  await send('/publish',{alternative,versionName:clubViews[song.version],target:song.target,capo:song.capo,id:song.id,title:song.title,artist:song.artist,key:version.key,chart:parse(version).join('\n').replace(/[\x01\x02]/g,''),club:song.path?clubUrl(song,song.clubView||'main'):'',video:youtubeId(song.youtube),tracks});
}
