const paths={home:'M3 11 12 3l9 8v10h-6v-7H9v7H3z',music:'M9 17V6l12-3v12 M9 9l12-3 M9 17c0 4-7 5-7 2s7-5 7-2zm12-2c0 4-7 5-7 2s7-5 7-2z',calendar:'M3 7h18v14H3z M3 10h18 M7 3v5m10-5v5',users:'M15 20v-2c0-5-12-5-12 0v2 M12 7a3 3 0 1 1-6 0 3 3 0 0 1 6 0z M16 4c5 0 5 7 0 7m2 3c3 0 4 2 4 5',plus:'M12 5v14M5 12h14',backup:'M4 14v6h16v-6 M12 15V3m-4 4 4-4 4 4',search:'M16 16l5 5 M17 10a7 7 0 1 1-14 0 7 7 0 0 1 14 0z',play:'m8 4 13 8-13 8z',print:'M7 8V3h10v5 M7 17H3V9h18v8h-4 M7 14h10v7H7z',list:'M8 6h13M8 12h13M8 18h13 M3 6h1m-1 6h1m-1 6h1',edit:'m4 16 12-12 4 4L8 20l-5 1z',note:'M5 3h14v18H5z M8 8h8m-8 4h8m-8 4h5',clock:'M22 12a10 10 0 1 1-20 0 10 10 0 0 1 20 0z M12 6v6l4 3'};
Object.assign(paths,{page:'M6 3h8l4 4v14H6z M14 3v5h4 M9 12h6 M9 16h6',settings:'M4 7h16 M8 4v6 M4 12h16 M16 9v6 M4 17h16 M10 14v6',heart:'M20.8 4.6a5.5 5.5 0 0 0-7.8 0L12 5.7l-1.1-1.1a5.5 5.5 0 0 0-7.8 7.8L12 21l8.8-8.6a5.5 5.5 0 0 0 0-7.8z',headphones:'M3 14v-3a9 9 0 0 1 18 0v3 M3 12h4v9H3z M17 12h4v9h-4z',message:'M21 4H3v14h5l4 4v-4h9z M7 9h10M7 13h6',check:'m5 12 4 4L19 6',pause:'M7 4v16M17 4v16',rewind:'M5 4v16m15-15-11 7 11 7z',undo:'M9 5 3 11l6 6 M3 11h10a6 6 0 0 1 6 6',zoom:'M16 16l5 5 M17 10a7 7 0 1 1-14 0 7 7 0 0 1 14 0z M7 10h6m-3-3v6',cursor:'m5 3 14 9-7 2-3 7z',cut:'m8 8 12 12M8 16 20 4 M8 5a3 3 0 1 1-6 0 3 3 0 0 1 6 0 M8 19a3 3 0 1 1-6 0 3 3 0 0 1 6 0',move:'M12 3v18M3 12h18 M9 6l3-3 3 3M9 18l3 3 3-3M6 9l-3 3 3 3m12-6 3 3-3 3',trim:'M6 3v15h15M3 6h15v15',volume:'m3 9 5 0 5-5v16l-5-5H3z M17 8a6 6 0 0 1 0 8',repeat:'m17 2 4 4-4 4 M3 10V6h18 M7 22l-4-4 4-4 M21 14v4H3',magnet:'M5 3v10a7 7 0 0 0 14 0V3h-5v10a2 2 0 0 1-4 0V3z'});
function icon(k){return `<svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><path d="${paths[k]||paths.music}"/></svg>`}
document.querySelectorAll('[data-icon]').forEach(el=>el.insertAdjacentHTML('afterbegin',icon(el.dataset.icon)));
const main=$('content'),dialog=$('dialog'),body=$('dialogBody');
const labels={admin:'Administração',paginas:'Páginas',buscar:'Buscar',conta:'Conta',inicio:'Início',louvores:'Louvores',ajustes:'Ajustes',favoritos:'Meus favoritos',visao:'Visão geral',musicas:'Músicas',cultos:'Repertório',estudio:'Estúdio',equipe:'Equipe',aprender:'Aprender',livros:'E-books',imprimir:'Imprimir',ajuda:'Ajuda'};
const btn=(label,action,style='',ic='')=>`<button type="button" data-act="${esc(action)}" class="${style}">${ic?icon(ic):''}${esc(label)}</button>`;
const link=(text,url,cls='')=>`<a class="${cls}" href="#${url}">${esc(text)}</a>`;
const opt=(v,label,sel)=>`<option value="${esc(v)}"${v===sel?' selected':''}>${esc(label)}</option>`;
const selectKeys=(key,blank=false)=>[...(blank?['']:[]),...new Set([...allKeys,...(key?[key]:[])])].map(k=>opt(k,k||'Original',key)).join('');
function targetKeys(base,selected){return ['Original',...new Set([...keys,...(base?[base.replace(/m$/,'')]:[])])].map(k=>{const value=k==='Original'?'':k+(base.endsWith('m')?'m':'');return opt(value,value||'Original',selected)}).join('')}
const query=()=>location.hash.slice(1).split('/');
let search='',filter='',printSpec=null;
let toastTimer;
function notice(msg){if(dialog.open&&$('formError'))$('formError').textContent=msg;$('toast').textContent=msg;clearTimeout(toastTimer);toastTimer=setTimeout(()=>$('toast').textContent='',6500)}
function modal(title,html){$('dialogTitle').textContent=title;body.innerHTML=html;if(!dialog.open)dialog.showModal();dialog.scrollTop=0;body.querySelector('input:not([type=checkbox]),textarea,select')?.focus()}
$('closeDialog').onclick=()=>dialog.close();
dialog.addEventListener('click',e=>{if(e.target===dialog){const r=dialog.getBoundingClientRect();if(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom)dialog.close()}});
const empty=(t,desc='')=>`<div class="empty"><b>${esc(t)}</b>${desc?`<p>${esc(desc)}</p>`:''}</div>`;
const heading=(title,detail='',action='')=>`<div class="head"><div><h1>${esc(title)}</h1>${detail?`<p>${esc(detail)}</p>`:''}</div>${action}</div>`;
function badge(s){const n=[...s.title].reduce((a,c)=>a+c.codePointAt(0),0)%4;return `<span class="album c${n}" aria-hidden="true">${songArtwork(s)}</span>`}
function musicRows(songs){return songs.length?songs.map(s=>`<a class="songrow" data-song-details="${s.id}" href="#musicas/${s.id}">${badge(s)}<span class="name"><strong>${esc(s.title)}</strong><small>${esc(s.artist||'Artista não informado')}</small><small class="songRowMeta">Tom ${esc(s.target||'—')}${s.bpm?' · '+s.bpm+' BPM':''}</small><span class="trackBadge" data-track-song="${s.id}">Conferindo áudio…</span></span><span class="rowArrow" aria-hidden="true">›</span></a>`).join(''):empty('Nenhuma música encontrada','Importe uma música ou ajuste sua busca.')}
function dateBox(p){return `<span class="datebox"><small>${esc(dateText(p.date,{month:'short'}).replace('.',''))}</small><b>${esc(p.date.slice(-2))}</b></span>`}
function planRows(plans){return plans.length?plans.map(p=>`<a href="#cultos/${p.id}" class="songrow">${dateBox(p)}<span class="name"><strong>${esc(p.title)}</strong><small>${esc(p.type)} · ${esc(p.time)} · ${p.items.length} música(s)</small></span></a>`).join(''):empty('Agenda livre','Os cultos e ensaios que você criar aparecem aqui.')}
function dashboard(){
 const today=nowDate(),clock=new Date().toTimeString().slice(0,5),future=sortedPlans().filter(p=>p.date+p.time>=today+clock),p=future[0];
 const plannedSongs=p?p.items.map(forItem):[];
 const featured=plannedSongs.length?plannedSongs:db.songs;
 const sample=featured[0];
 const primary='<button class="lime" data-import-package>Importar música</button>'+(plannedSongs.length?btn('Imprimir repertório','printUpcoming','','print'):btn('Adicionar cifra','newSong','','plus'));
 const secondary=p?link('Abrir programação','cultos/'+p.id,'heroLink'):btn('Criar programação','newPlan','heroLink');
 const info=p?[dateText(p.date,{weekday:'long',day:'numeric',month:'long'}),p.time,plannedSongs.length+' música(s)'].join(' · '):'Importe um ZIP ou arquivos de áudio para ensaiar com as faixas da música.';
 main.innerHTML=heading('Repertório do ministério',dateText(today,{weekday:'long',day:'numeric',month:'long',year:'numeric'}))+
 `<section class="hero workHero"><div class="heroText"><div class="eyebrow">${icon('calendar')} ${p?'Próximo compromisso':'Preparação do culto'}</div><h2>${esc(p?p.title:'Sua música pronta para ensaiar')}</h2><p>${esc(info)}</p><div class="heroActions">${primary}${secondary}</div></div>
 ${sample?`<a class="heroSheet" href="#musicas/${esc(sample.id)}"><small>${icon('music')} Cifra da ${plannedSongs.length?'programação':'biblioteca'}</small><strong>${esc(sample.title)}</strong><span class="excerpt" aria-hidden="true"></span><span class="sheetLink">Abrir cifra ›</span></a>`:''}</section>
 <div class="panels"><section class="panel"><div class="panelhead"><h2>Músicas da biblioteca</h2>${link('Ver todas','musicas')}</div>${musicRows(db.songs.slice(0,5))}</section><section class="panel"><div class="panelhead"><h2>Agenda</h2>${link('Ver agenda','cultos')}</div>${planRows(future.slice(0,3))}</section></div>`;
 if(sample){
  const excerpt=main.querySelector('.excerpt');
  const lines=parse(sample.versions[sample.version]).filter(line=>line.trim()&&!/^\s*\[/.test(line)).slice(0,3);
  const data=sample.versions[sample.version],base=idx(data.key),key=playingKey(sample);
  for(const line of lines)excerpt.append(visual(line,base>=0&&key?idx(key)-base:0,key));
 }
 if(plannedSongs.length)main.querySelector('[data-act="printUpcoming"]').onclick=()=>printOptions(plannedSongs,p);
 const stats=document.createElement('div');stats.className='overviewStats';stats.innerHTML=[['music','Músicas na biblioteca',db.songs.length,'musicas'],['calendar','Encontros na agenda',future.length,'cultos'],['users','Integrantes da equipe',db.people.length,'equipe']].map(([ic,label,value,url])=>`<a href="#${url}"><span class="statGlyph">${icon(ic)}</span><div><small>${label}</small><strong>${value}</strong></div><span aria-hidden="true">↗</span></a>`).join('');main.querySelector('.hero').before(stats);refreshTrackIndex();

}
function library(){
 main.innerHTML=heading('Biblioteca','Suas músicas, cifras e multitracks.','<button data-sample-bank>Sons de guia e click</button>'+link('Imprimir repertório','imprimir','button'))+`<div class="panel"><div class="filters"><label class="search">${icon('search')}<input id="search" aria-label="Buscar por música, intérprete ou tom" placeholder="Buscar música, intérprete ou tom" value="${esc(search)}"></label><select id="filter" aria-label="Momento do culto">${opt('','Todos os momentos',filter)}${[...new Set(db.songs.map(s=>s.tag).filter(Boolean))].sort().map(t=>opt(t,t,filter)).join('')}</select></div><div id="results"></div></div>`;
 const actions=main.querySelector('.head');
 const importButton=node('button','Importar cifras em lote');importButton.onclick=openBatchCharts;actions.append(importButton);
 if(location.protocol!=='file:'&&db.songs.length){const publishButton=node('button','Publicar em lote');publishButton.onclick=()=>openBatchPublication();actions.append(publishButton);}
 const draw=()=>{const norm=t=>t.normalize('NFD').replace(/\p{M}/gu,'').toLowerCase();$('results').innerHTML=musicRows(db.songs.filter(s=>(!filter||s.tag===filter)&&norm(s.title+' '+s.artist+' '+s.target).includes(norm(search))).sort((a,b)=>a.title.localeCompare(b.title,'pt-BR')))};
 $('search').oninput=e=>{search=e.target.value;draw();refreshTrackIndex()};$('filter').onchange=e=>{filter=e.target.value;draw();refreshTrackIndex()};draw();refreshTrackIndex();
}
function songPage(original){
 const s=practiceSong(original),base=s.versions[s.version].key;
 const preference=personalToneKey(s.id,s.version,musicScope());

 const d=s.versions[s.version],vLabel=clubViews[s.version];
 main.innerHTML=link('Biblioteca','musicas','back')+heading(s.title,[s.artist,chartInfo(s)].filter(Boolean).join(' · '),btn('Editar música','editSong','','edit'))+
 `<div class="tools"><label>Versão local<select id="version">${Object.keys(s.versions).map(v=>opt(v,clubViews[v],s.version)).join('')}</select></label><button id="originalTone" ${base?'':'disabled'}>Original · ${esc(base||'—')}</button><label>Meu tom<select id="tone" ${d.key?'':'disabled'}>${targetKeys(d.key,s.target||d.key)}</select></label><label>Capotraste<select id="capo" ${d.key?'':'disabled'}>${Array.from({length:12},(_,n)=>opt(n,n?n+'ª casa':'Sem capo',s.capo||0)).join('')}</select></label>${!d.key?btn('Definir tom original','editSong'):''}${btn('Ensaiar','playSong','primary','play')}${btn('Imprimir','printSong','','print')}</div>
 <section class="panel" id="clubSong"></section><section class="panel" id="songNotes"></section><details class="panel guitarGuide" id="guitarGuide"></details><section class="panel chartpanel"><div class="panelhead"><h2>Cifra</h2><small>${esc(vLabel)} · ${esc(s.tag||'Repertório')}</small></div>${scoreControlsMarkup()}</section><details class="panel" open><summary>Diagramas de violão</summary><div id="chips"></div></details><div class="lower">${btn('Excluir música','delSong','danger')}</div>`;
 clubPanel(s,$('clubSong'),true);bandNotes(s,$('songNotes'));
 if(hasChart(s))bindGuitarGuide(s,$('guitarGuide'));
 else{
   $('guitarGuide').hidden=true;$('score').closest('section').hidden=true;$('chips').closest('details').hidden=true;
   main.querySelector('[data-act="printSong"]').hidden=true;
 }
 const ref=document.createElement('section');ref.className='panel helpText';
 const term=encodeURIComponent(s.title+' '+s.artist), video=youtubeId(s.youtube);
 ref.innerHTML='<h2>Referências para ensaiar</h2><div class="refLinks">'+
 [['Songsterr','https://www.songsterr.com/?pattern='],['Ultimate Guitar','https://www.ultimate-guitar.com/search.php?search_type=title&value='],['Cifra Club','https://www.cifraclub.com.br/?q=']].map(([label,url])=>`<a class="button" href="${url+term}" target="_blank" rel="noopener">${label} ↗</a>`).join('')+
 (video?'<button id="watchVideo">Abrir vídeo de referência</button>':'')+'</div>';
 main.querySelector('.lower').before(ref);
 if(video)$('watchVideo').onclick=e=>{const frame=document.createElement('iframe');frame.src='https://www.youtube-nocookie.com/embed/'+video;frame.title='Referência de '+s.title;frame.allowFullscreen=true;frame.className='songVideo';ref.append(frame);e.currentTarget.remove()};
 $('capo').onchange=async e=>{const input=e.target,value=Number(input.value);if(bandSession){if(savePersonalTone(preference+'.capo',String(value)))render();return}if(await commit(n=>n.songs.find(x=>x.id===s.id).capo=value,()=>input.isConnected))render()};
 if(hasChart(s))bindScoreControls(s);
 function selectTone(value){
  if(!savePersonalTone(preference,value))return;
  render();
 }
 $('tone').onchange=e=>selectTone(e.target.value||base);
 $('originalTone').onclick=()=>{
  const saved=readPersonalTone(preference,base);
  if(saved&&saved!==base&&!savePersonalTone(preference+'.saved',saved))return;
  selectTone(base);
 };
 const remembered=readPersonalTone(preference+'.saved',base);
 if(remembered&&remembered!==s.target&&s.target===base){
  const recall=node('button','Usar meu tom · '+remembered);$('originalTone').after(recall);recall.onclick=()=>selectTone(remembered);
 }
 $('version').onchange=async e=>{const input=e.target,v=input.value;if(s.versions[v]){if(await commit(n=>{const x=n.songs.find(x=>x.id===s.id);x.version=v;if(x.path)x.clubView=v;x.target=x.versions[v].key||''},()=>input.isConnected))render()}};
}
function agenda(){
 main.innerHTML=heading('Meus repertórios','Programe o repertório e a escala de cada encontro.',btn('Criar programação','newPlan','primary','plus'))+`<div class="panel"><div class="panelhead"><h2>Programações</h2><small>${db.plans.length} no total</small></div>${planRows(sortedPlans())}</div>`;
}
function planPage(p){
 main.innerHTML=link('Cultos e ensaios','cultos','back')+heading(p.title,`${p.type} · ${dateText(p.date,{weekday:'long',day:'numeric',month:'long',year:'numeric'})} · ${p.time}`,btn('Editar programação','editPlan','','edit'))+
 `<div class="tools">${p.items.length?btn('Iniciar ensaio','playPlan','primary','play')+btn('Imprimir cifras','printPlan','','print'):''}${btn('Imprimir roteiro','printGuide','','note')}</div>
 <section class="panel"><div class="panelhead"><h2>Ordem das músicas</h2>${btn('Adicionar música','addItem','','plus')}</div>${p.items.length?p.items.map((i,n)=>{const s=forItem(i);return `<div class="songrow planrow"><span class="position">${String(n+1).padStart(2,'0')}</span><a class="planCover" data-song-details="${s.id}" data-plan-id="${p.id}" data-item-id="${i.id}" href="#musicas/${s.id}">${badge(s)}</a><div class="name"><a data-song-details="${s.id}" data-plan-id="${p.id}" data-item-id="${i.id}" href="#musicas/${s.id}">${esc(s.title)}</a><small>${esc(i.note||s.artist)} · ${esc(clubViews[s.version])}</small><span class="trackBadge" data-track-song="${s.id}">Conferindo áudio…</span></div><span class="key">${esc(s.target||'—')}</span><div class="mini">${n?btn('↑','up/'+i.id):''}${n+1<p.items.length?btn('↓','down/'+i.id):''}${btn('Ajustar','item/'+i.id)}</div></div>`}).join(''):empty('Repertório em aberto','Adicione a primeira música para montar a sequência.')}</section>
 <div class="panels"><section class="panel"><div class="panelhead"><h2>Escala</h2>${btn('Escalar equipe','assign')}</div>${p.team.length?p.team.map(id=>{const v=db.people.find(x=>x.id===id);return `<div class="person"><b>${esc(v.name)}</b><small>${esc(bandSnapshot?.responses.find(r=>r.planId===p.id&&r.userId===id)?.role||v.role)}</small></div>`}).join(''):empty('Nenhum integrante escalado')}</section><section class="panel"><div class="panelhead"><h2>Orientações</h2></div><p class="notes">${esc(p.notes||'Nenhuma orientação registrada.')}</p></section></div><div class="lower">${btn('Excluir programação','delPlan','danger')}</div>`;
}
function team(){
 main.innerHTML=heading('Equipe','Integrantes e funções do ministério.',btn('Novo integrante','newPerson','primary','plus'))+`<div class="panel"><div class="panelhead"><h2>Integrantes</h2><small>${db.people.length} no total</small></div>${db.people.length?[...db.people].sort((a,b)=>a.name.localeCompare(b.name)).map(p=>`<div class="songrow"><span class="avatar">${esc(p.name.split(/\s+/).slice(0,2).map(n=>n[0]).join(''))}</span><div class="name"><strong>${esc(p.name)}</strong><small>${esc(p.role||'Função em aberto')}</small></div>${btn('Editar','person/'+p.id)}</div>`).join(''):empty('Monte sua equipe','Cadastre os músicos e vocalistas para incluí-los nas escalas.')}</div>`;
}
function render(){
 if(query()[0]==='equipe'){location.replace('#estudio');return;}
 globalThis.LouvorSongUI?.unmount();
 main.classList.remove('simpleStudio','showStudioOptions','streamingStudio','splitStudio','repertoirePerformance');
 if(typeof disposeStudio==='function')disposeStudio();
 if(typeof disposeCultPreparation==='function')disposeCultPreparation();
 if(typeof stopCommunity==='function')stopCommunity();
 if(typeof refreshCultSyncStatus==='function'){void refreshCultSyncStatus();void cultSync.sync();}
 stopLessonAudio();stopMusicPractice();
 stopRehearsalScroll();const [page,id,index,itemId]=query();const usesSharedLibrary=!bandSession||bandSession.role==='member'||!bandSnapshot;const active=['sequencia','setlists','setlist-song','medley','montar-medley','medley-palco'].includes(page)?'cultos':['publicada','palco'].includes(page)?'louvores':['aprender','livros'].includes(page)?'ajustes':labels[page]?page:'inicio',s=music(id),p=plan(id);
 document.body.classList.remove('stage');document.querySelectorAll('#mainNav a').forEach(a=>{const on=a.hash==='#'+active;a.classList.toggle('active',on);on?a.setAttribute('aria-current','page'):a.removeAttribute('aria-current')});
 $('crumb').textContent=labels[active]+(typeof bandSession!=='undefined'&&bandSession?' · '+bandSession.band.name:'');document.title=(s?.title||p?.title||labels[active])+' · Louvor Livre';
 if(['','inicio','visao'].includes(page))reactAppPage(page||'inicio',p);
 else if(page==='buscar'||page==='louvores')searchPage();
 else if(page==='conta')accountPage();
 else if(page==='admin'&&id==='categorias')categoryBulkPage();
 else if(page==='admin'&&id==='buscar-cifra')chordFinderPage();
 else if(page==='admin'&&id==='conciliar')reconcilePage();
 else if(page==='admin'&&id==='importar')importPastePage();
 else if(page==='escala')schedulePage();
 else if(page==='admin'&&id==='estatisticas')statsPage();
 else if(page==='admin')siteAdminPage();
 else if(page==='paginas')sitePagesPage(id);
 else if(page==='setlist-song')openSetlistSong(id,index);
 else if(page==='cultos'&&id==='pastas'&&!index)legacyReactPage(()=>playlistFoldersPage());
 else if(page==='musicas'&&(usesSharedLibrary||id&&!s))churchPage('home',id,{fallback:()=>s&&id?mountSongScreen(s):reactAppPage(page,p)});
 else if(page==='favoritos'&&(!bandSession||bandSession.role==='member'))churchPage('home',undefined,{favorites:true});
 else if(page==='cultos'&&(index==='musica'||usesSharedLibrary||id&&!p))sharedPlansPage(id,index==='musica'?itemId:undefined);
 else if(['medley','montar-medley'].includes(page))reactMedleyPage(p);
 else if(page==='medley-palco'&&p)legacyReactPage(()=>medleyPage(p));
 else if(page==='sequencia'||page==='setlists')legacyReactPage(()=>playlistFoldersPage(id));
 else if(page==='publicada')publicSongPage(id);
 else if(page==='igreja')churchPage(id,index,id==='home'&&itemId==='busca'?{back:{href:'#buscar',label:'Voltar à busca'}}:undefined);
 else if(page==='palco'&&(s||p?.items.length))stagePage(s,p,Number(index)||0);
 else if(active==='musicas'&&s)mountSongScreen(s);
 else if(['inicio','visao','louvores','musicas','favoritos','cultos','equipe','ajustes'].includes(active))reactAppPage(active,p);
 else if(active==='estudio'&&usesSharedLibrary&&!id)churchPage('home',undefined,{filter:'audio',fallback:()=>legacyReactPage(()=>studioPage(db.songs[0]))});
 else if(active==='estudio'&&(usesSharedLibrary||!s)&&id)sharedStudioPage(id,s,{planId:query()[2],itemId:query()[3]});
 else if(active==='estudio')legacyReactPage(()=>studioPage(s||db.songs[0]));
 else if(active==='imprimir')openPrintStudio();
 else if(active==='ajuda')legacyReactPage(()=>helpPage());
 else reactAppPage('inicio');
 const connection=$('connectionPill');if(connection){connection.textContent=typeof bandSession!=='undefined'&&bandSession?bandSession.band.name+(bandSession.offline?' · Offline':''):'Neste navegador';connection.classList.toggle('connected',Boolean(typeof bandSession!=='undefined'&&bandSession))}
 if(typeof bandSession!=='undefined'&&bandSession?.offline)main.insertAdjacentHTML('afterbegin','<p class="offlineBanner" role="status">Ensaio offline · cópia baixada neste aparelho. Alterações, conversas e sincronização exigem internet. </p>');
 main.insertAdjacentHTML('afterbegin',storageFault?'<section class="storageRecovery" role="alert"><h2>Não foi possível carregar seus dados</h2><p>Esta tela não representa sua biblioteca salva. Nenhuma música de exemplo foi carregada.</p><p>Abra <strong>Backup e restauração</strong> no menu. Primeiro, tente baixar o original como cópia de emergência. Depois, escolha um backup válido para restaurar. A substituição só ocorre após sua confirmação.</p></section>':'');
}
window.addEventListener('hashchange',()=>{dialog.close();render();window.scrollTo(0,0)});
const menuToggle=$('menuToggle');if(menuToggle){const closeMenu=()=>{document.body.classList.remove('menuOpen');menuToggle.setAttribute('aria-expanded','false');menuToggle.setAttribute('aria-label','Abrir navegação')};$('mainNav').addEventListener('click',e=>{if(e.target.closest('a'))closeMenu()});menuToggle.onclick=()=>{const open=document.body.classList.toggle('menuOpen');menuToggle.setAttribute('aria-expanded',String(open));menuToggle.setAttribute('aria-label',open?'Fechar navegação':'Abrir navegação')};window.addEventListener('hashchange',closeMenu);document.addEventListener('keydown',e=>{if(e.key==='Escape'&&document.body.classList.contains('menuOpen')){closeMenu();menuToggle.focus()}})}
window.addEventListener('pagehide',stopLessonAudio);
document.addEventListener('visibilitychange',()=>{if(document.hidden)stopLessonAudio()});
window.addEventListener('storage',e=>{if((typeof bandSession!=='undefined'&&bandSession)||(e.key!==storageKey&&e.key!==null)||storageFault)return;try{const raw=localStorage.getItem(storageKey);if(raw===stored)return;const next=validate(JSON.parse(raw));if(dialog.open){notice('Outra aba mudou os dados. Feche e recarregue antes de editar.');return}db=next;stored=raw;render()}catch{notice('Os dados locais mudaram. Reabra esta tela antes de salvar.')}});
