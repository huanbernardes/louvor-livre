const catalogBase='/api/band/catalog';
async function catalogApi(path,options={}){
 const response=await fetch(catalogBase+path,{cache:'no-store',...options});
 if(!response.ok){const result=await response.json().catch(()=>({}));throw Error(result.error||'O repertório publicado está indisponível.');}
 return response.json();
}
function publicCatalogPanel(){
 const panel=node('section','','panel');
 const title=node('h2','Músicas publicadas');
 const list=node('div','Carregando repertório…');
 panel.append(title,list);
 main.querySelector('.head')?.after(panel);
 catalogApi('').then(songs=>{
  if(!panel.isConnected)return;
  list.replaceChildren();
  for(const song of songs){
   const anchor=node('a','','songrow');anchor.href='#publicada/'+encodeURIComponent(song.id);
   anchor.append(node('strong',song.title),node('small',song.artist));list.append(anchor);
  }
  if(songs.length>1){
   const search=document.createElement('input');search.type='search';search.placeholder='Buscar música ou artista';search.setAttribute('aria-label',search.placeholder);
   const none=node('p','Nenhuma música encontrada.');none.hidden=true;panel.append(none);list.before(search);
   const fold=text=>text.normalize('NFD').replace(/\p{M}/gu,'').toLowerCase();
   search.oninput=()=>{const query=fold(search.value.trim());let count=0;
    for(const [index,anchor] of Array.from(list.children).entries()){const s=songs[index];const match=fold(s.title+' '+s.artist).includes(query);anchor.style.display=match?'':'none';if(match)count++;}
    none.hidden=count>0;
   };
  }
  if(!songs.length)list.textContent='Ainda não há músicas publicadas.';
 }).catch(error=>list.textContent=error.message);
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
 const target=tuningControl('Tom para tocar');
 const capo=tuningControl('Capotraste');
 for(let i=0;i<=11;i++)capo.add(new Option(i?i+'ª casa':'Sem capotraste',String(i)));
 let current;
 function tune(){
  current.target=target.value||sourceKey.value;
  current.capo=Number(capo.value);
  const byline=section.querySelector('h1 + p');
  if(byline)byline.textContent=[song.artist,chartInfo(current)].filter(Boolean).join(' · ');
  renderChart(current,$('score'));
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
  setBase(primary?song.target:key);
  bindScoreControls(current);
 }
 sourceKey.onchange=()=>setBase(sourceKey.value);target.onchange=tune;capo.onchange=tune;
 versionSelect.onchange=showArrangement;showArrangement();
}
async function publicSongPage(id){
 main.innerHTML=link('Voltar ao repertório','inicio','back');
 const section=node('section','Carregando música…','panel');main.append(section);
 try{
  const song=await catalogApi('/song/'+encodeURIComponent(id));if(!section.isConnected)return;
  section.replaceChildren(node('h1',song.title),node('p',[song.artist,song.key&&'Tom '+song.key].filter(Boolean).join(' · ')));
  document.title=song.title+' · Louvor Livre';
  if(song.video||song.club){
   const urls=[[song.video&&'https://www.youtube.com/watch?v='+song.video,'Ouvir no YouTube'],[song.club,'Ver cifra no Cifra Club']];
   for(const [url,label] of urls)if(url){const a=node('a',label,'button');a.href=url;a.target='_blank';a.rel='noopener noreferrer';section.append(a);}
  }
  for(const track of song.tracks){
   const label=node('p',track.name),audio=document.createElement('audio');
   audio.controls=true;audio.preload='none';audio.src=catalogBase+'/audio/'+track.hash;
   audio.setAttribute('aria-label',track.name);audio.style.maxWidth='100%';section.append(label,audio);
  }
  if(song.chart?.trim())publicChartReader(section,song);
 }catch(error){section.textContent=error.message;}
}
function publishSongButton(song){
 const button=node('button','Publicar no site');
 button.type='button';button.onclick=()=>openPublication(song);return button;
}
function openPublication(song){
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
