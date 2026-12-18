function batchName(value){
 return value.trim().normalize('NFD').replace(/\p{M}/gu,'').replace(/\s+/g,' ').toLowerCase();
}
function batchIdentity(song){return JSON.stringify([batchName(song.title),batchName(song.artist)]);}
function batchPrior(songs,row){const identity=batchIdentity(row),source=row.source||row.privateChartSource?.url;return songs.find(song=>batchIdentity(song)===identity||source&&song.privateChartSource?.url===source);}
function chartCsv(text){
 text=text.replace(/^\uFEFF/,'').replace(/\r\n?/g,'\n');
 const delimiter=text.split('\n',1)[0].includes(';')?';':',';
 const rows=[];let row=[],value='',quoted=false,closed=false;
 for(let i=0;i<text.length;i++){
  const c=text[i];
  if(quoted){
   if(c!=='"'){value+=c;continue;}
   if(text[i+1]==='"'){value+='"';i++;continue;}
   quoted=false;closed=true;continue;
  }
  if(c===delimiter||c==='\n'){
   row.push(value);value='';closed=false;
   if(c==='\n'){if(row.some(v=>v.trim()))rows.push(row);row=[];}
  }else if(c==='"'&&!value&&!closed){quoted=true;}
  else if(closed||c==='"'){throw Error('Aspas inválidas no CSV.');}
  else value+=c;
 }
 if(quoted)throw Error('Faltou fechar as aspas no CSV.');
 row.push(value);if(row.some(v=>v.trim()))rows.push(row);
 const headers=(rows.shift()||[]).map(batchName);
 if(!headers.includes('titulo')||!headers.includes('cifra'))throw Error('O CSV precisa das colunas titulo e cifra.');
 return rows.map((cells,index)=>{
  const get=key=>cells[headers.indexOf(key)]||'';
  return {title:get('titulo').trim(),artist:get('artista').trim(),key:get('tom').trim(),chart:get('cifra'),source:get('fonte').trim(),target:get('tom_alvo').trim()||undefined,capo:get('capotraste').trim()?Number(get('capotraste')):undefined,issue:cells.length!==headers.length?'Quantidade de colunas inválida no registro '+(index+1):''};
 });
}
function batchSong(row){
 if(row.issue)throw Error(row.issue);
 if(!row.title.trim()||!row.chart.trim())throw Error('Preencha o título e a cifra.');
 if(row.key&&!keyOK(row.key))throw Error('Tom inválido. Use, por exemplo, G, Bb ou F#m.');
 if(row.chart.length>680000)throw Error('Cifra maior que 680 mil caracteres.');
 const song={id:uid(),title:row.title.trim(),artist:row.artist.trim(),tag:'',path:'',target:row.key,version:'main',versions:{main:{key:row.key,pre:encodeChart(row.chart)}}};
 if(row.target!==undefined)song.target=row.target;
 if(row.capo!==undefined)song.capo=row.capo;
 if(row.source){
  if(!/^https:\/\/www\.cifralize\.com\.br\/[a-z0-9-]+\/[a-z0-9-]+\/?$/.test(row.source))throw Error('Fonte automática inválida. Use o endereço HTTPS da música no Cifralize.');
  song.privateChartSource={provider:'cifralize',url:row.source,scope:'church-private'};
 }
 validate({format:3,songs:[song],plans:[],people:[]});return song;
}
function openBatchCharts(){
 modal('Importar cifras em lote','<label>Arquivos TXT, HTML ou CSV<input id="batchFiles" multiple type="file" accept=".txt,.htm,.html,.csv"></label><p>Use um TXT ou HTML de cifra por música, ou uma planilha CSV com várias músicas. No CSV, use as colunas titulo, artista, tom e cifra. Mantenha as quebras de linha da cifra dentro da mesma célula.</p><button id="batchExample">Baixar modelo CSV</button><p id="batchInfo" role="status"></p>');
 $('batchExample').onclick=()=>saveBlob(new Blob(['\uFEFFtitulo;artista;tom;cifra\r\nEnsaio de exemplo;Equipe local;G;"G     D\nLinha de exemplo"\r\n'],{type:'text/csv;charset=utf-8'}),'modelo-cifras.csv');
 const input=$('batchFiles'),info=$('batchInfo');
 input.onchange=async()=>{
  const files=[...input.files];if(!files.length)return;
  input.disabled=true;info.textContent='Lendo arquivos…';
  const rows=[],issues=[];
  try{
   if(files.reduce((total,f)=>total+f.size,0)>16000000)throw Error('Divida os arquivos em lotes de até 16 MB.');
   for(const file of files){
    if(!input.isConnected||!dialog.open)return;
    try{
     if(/\.csv$/i.test(file.name)){for(const row of chartCsv(await file.text()))rows.push(row);}
     else if(/\.(?:txt|html?)$/i.test(file.name))rows.push({title:file.name.replace(/\.[^.]+$/,''),artist:'',key:'',chart:await readChartFile(file)});
     else throw Error('Formato de arquivo desconhecido.');
    }catch(error){issues.push(file.name+' — '+error.message);}
    if(rows.length>500)throw Error('Divida o repertório em lotes de até 500 cifras.');
   }
   if(!rows.length)throw Error(issues.join('\n')||'Nenhuma cifra encontrada.');
   if(input.isConnected&&dialog.open)previewBatchCharts(rows,issues);
  }catch(error){info.textContent=error.message;}finally{input.disabled=false;}
 };
}
function canCompleteReference(song,chart){
 return chart.trim()&&!chartReferences(chart)&&Boolean(chartReferences(parse(song.versions[song.version]).join('\n')));
}
function previewBatchCharts(rows,issues){
 const seen=new Set(),seenSources=new Set();
 const fields=rows.map((r,i)=>{
  const identity=batchIdentity(r),prior=batchPrior(db.songs,r);
  const complete=prior&&canCompleteReference(prior,r.chart);
  const duplicate=seen.has(identity)||r.source&&seenSources.has(r.source)||(prior&&!complete);if(!r.issue){seen.add(identity);if(r.source)seenSources.add(r.source)}
  return '<section class="batchRow"><label class="check"><input type="checkbox" data-include '+(!duplicate&&!r.issue?'checked':'')+(r.issue?' disabled':'')+'><span>'+esc(r.title||'Registro '+(i+1))+(duplicate?' · já listado':complete?' · completar cifra existente':'')+'</span></label>'+
  (r.issue?'<p>'+esc(r.issue)+'</p>':(r.source?'<p>Cifralize · uso interno da igreja</p><input type="hidden" name="source" value="'+esc(r.source)+'">':'')+'<details><summary>Conferir cifra e identificação</summary>'+field('Título','title',r.title,'maxlength="250"')+field('Artista','artist',r.artist,'maxlength="250"')+field('Tom','key',r.key,'maxlength="5"')+area('Cifra','chart',r.chart,680000,6)+'</details>')+'</section>';
 }).join('');
 form('Conferir cifras',issues.map(s=>'<p>'+esc(s)+'</p>').join('')+fields,async(_,el)=>{
  const selected=[...el.querySelectorAll('.batchRow')].filter(row=>row.querySelector('[data-include]').checked);
  if(!selected.length)throw Error('Selecione pelo menos uma cifra.');
  const songs=selected.map(section=>{
   const read=key=>section.querySelector('[name="'+key+'"]')?.value||'';
   try{return batchSong({title:read('title'),artist:read('artist'),key:read('key').trim(),chart:read('chart'),source:read('source')});}
   catch(error){section.querySelector('details').open=true;throw Error((read('title')||'Cifra')+' — '+error.message);}
  });
  const added=[];const active=saveContext();
  if(!await commit(next=>{
   added.length=0;
   for(const song of songs){const prior=batchPrior(next.songs,song);
    if(!prior){next.songs.push(song);added.push(song.id);}
    else if(canCompleteReference(prior,parse(song.versions.main).join('\n'))){
     const version=prior.versions[prior.version],refs=chartReferences(parse(version).join('\n'));
     if(!prior.path&&refs.length){const club=clubAddress(refs[0].url);prior.path=club.base;prior.clubView=club.view;prior.clubLinks=Object.fromEntries(refs.map(ref=>clubAddress(ref.url)).filter(link=>link.base===club.base).map(link=>[link.view,link.address]));}
     version.pre=song.versions.main.pre;if(song.versions.main.key)version.key=song.versions.main.key;if(song.target)prior.target=song.target;
     if(song.privateChartSource){prior.privateChartSource=structuredClone(song.privateChartSource);prior.capo=song.capo||0;}
     added.push(prior.id);
    }}
  },active)||!active())return;
  dialog.close();render();
  if(!added.length){notice('Todas as cifras selecionadas já existem na biblioteca.');return;}
  const message=added.length+' cifra(s) importada(s). '+(songs.length-added.length)+' repetida(s) ignorada(s).';
  const publishable=added.filter(id=>!music(id)?.privateChartSource);
  if(!publishable.length){notice(message+' Uso interno da igreja.');return;}
  if(location.protocol==='file:'){notice(message);return;}
  modal('Importação concluída','<p>'+esc(message)+'</p><button id="publishImported">Publicar cifras importadas</button>'+btn('Concluir','close'));
  $('publishImported').onclick=()=>openBatchPublication(publishable);
 },'Importar selecionadas');
}
function openBatchPublication(ids=[]){
 const subset=new Set(ids);
 const scope=bandSession;
 const choices=db.songs.filter(s=>!s.privateChartSource&&(!ids.length||subset.has(s.id)));
 const items=choices.map(song=>'<label class="check"><input type="checkbox" name="song" value="'+esc(song.id)+'" '+(ids.length?'checked':'')+'><span>'+esc(song.title)+(song.artist?' · '+esc(song.artist):'')+'</span></label>').join('');
 const el=form('Publicar em lote',(scope&&!scope.offline?'':field('Chave de publicação','ownerKey','','type="password" required autocomplete="off"'))+items+'<p role="status" id="batchProgress"></p>',async values=>{
  const selected=[...el.querySelectorAll('[name=song]:checked')];if(!selected.length)throw Error('Selecione as músicas para publicar.');
  const active=()=>{if(!el.isConnected||!dialog.open||bandSession!==scope)throw Error('Publicação interrompida.');};
  const auth={authorization:'Bearer '+values.ownerKey};
  const send=(path,data)=>catalogApi(path,{method:'POST',headers:{...auth,'content-type':'application/json'},body:JSON.stringify(data)});
  if(!scope||scope.offline)await send('/check',{});
  for(const [i,box] of selected.entries()){
   active();const song=music(box.value);if(!song)throw Error('A música selecionada saiu da biblioteca.');
   await publishCatalogSong(song,auth,send,label=>{$('batchProgress').textContent=(i+1)+'/'+selected.length+' · '+song.title+' · '+label;},active);
   box.checked=false;box.disabled=true;box.parentElement.append(' · Publicada');
  }
  active();dialog.close();render();notice(selected.length+' música(s) publicada(s).');
 },'Publicar selecionadas');
}
