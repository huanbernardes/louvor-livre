async function addCifralizeChart(row,active=()=>true){
 const imported=batchSong(row);let result='skipped';
 const ok=await commit(next=>{
  const prior=batchPrior(next.songs,imported);
  result='skipped';
  if(!prior){next.songs.push(imported);result='added'}
  else if(canCompleteReference(prior,row.chart)||!hasChart(prior)){
   Object.assign(prior.versions[prior.version],structuredClone(imported.versions.main));
   prior.target=imported.target;prior.capo=imported.capo||0;
   prior.privateChartSource=structuredClone(imported.privateChartSource);result='completed';
  }
 },active);
 if(!ok)throw Error('Não foi possível salvar esta cifra. Seu acervo foi preservado.');
 return result;
}

function openCifralizeImport(){
 if(location.protocol==='file:'){notice('Abra o Louvor pelo servidor para buscar e importar músicas.');return}
 if(bandSession&&bandSession.role!=='leader'){notice('Somente o responsável pode importar para a banda.');return}
 modal('Buscar e importar cifras','<form id="cifralizeSearch"><label>Música ou artista<input name="query" type="search" minlength="2" maxlength="250" required placeholder="Ex.: Deserto ou Maria Marçal"></label><button class="primary">Buscar no Cifralize</button></form><p>As cifras entram na biblioteca privada da igreja. Cifras completas já salvas são preservadas.</p><button id="cifralizeList">Importar minha lista de 200 músicas</button><button id="cifralizeStop" hidden>Parar importação</button><p id="cifralizeProgress" role="status" aria-live="polite"></p><div id="cifralizeResults"></div>');
 const search=$('cifralizeSearch'),list=$('cifralizeList'),stop=$('cifralizeStop'),progress=$('cifralizeProgress'),results=$('cifralizeResults');
 const session=bandSession,controller=new AbortController();let busy=false,stopped=false;
 const active=()=>search.isConnected&&dialog.open&&bandSession===session&&!stopped;
 const call=(route,options={})=>bandApi('/cifralize/'+route,{...options,signal:controller.signal});
 function controls(value){busy=value;search.querySelector('button').disabled=value;list.disabled=value;stop.hidden=!value;search.elements.query.disabled=value;for(const button of results.querySelectorAll('button'))button.disabled=value}
 dialog.addEventListener('close',()=>{stopped=true;controller.abort();render()},{once:true});
 stop.onclick=()=>{stopped=true;controller.abort();stop.disabled=true;progress.textContent='Importação parada. As músicas já salvas foram mantidas.'};
 function error(error){if(active())progress.textContent=error.message}
 search.onsubmit=async event=>{
  event.preventDefault();if(busy||!search.reportValidity())return;controls(true);results.replaceChildren();progress.textContent='Buscando músicas…';
  try{
   const data=await call('search?q='+encodeURIComponent(search.elements.query.value.trim()));if(!active())return;
   progress.textContent=data.songs.length?'Escolha a música e confira o artista.':'Nenhuma música encontrada.';
   for(const song of data.songs){
    const section=node('section','','panel');section.append(node('strong',song.title),node('p',song.artist+(song.key?' · '+song.key:'')));
    const button=node('button','Importar '+song.title+' · '+song.artist);section.append(button);results.append(section);
    button.onclick=async()=>{
     if(busy||!active())return;controls(true);progress.textContent='Obtendo letra e acordes de '+song.title+'…';
     try{const row=await call('chart',{method:'POST',body:{url:song.url}});if(!active())return;const status=await addCifralizeChart(row,active);if(active()){progress.textContent=status==='skipped'?'Esta música já tem uma cifra completa na biblioteca.':'Cifra importada: '+row.title;button.dataset.imported='true'}}catch(cause){error(cause)}finally{if(active())controls(false)}
    };
   }
  }catch(cause){error(cause)}finally{if(active())controls(false)}
 };
 list.onclick=async()=>{
  if(busy||!active())return;controls(true);results.replaceChildren();progress.textContent='Carregando sua lista…';let saved=0,skipped=0,pending=0;
  try{
   const data=await call('repertoire');
   for(const [index,song] of data.songs.entries()){
    if(!active())break;
    progress.textContent=(index+1)+'/'+data.songs.length+' · '+song.title+' · '+saved+' importadas, '+skipped+' já salvas, '+pending+' pendentes';
    const prior=db.songs.find(item=>batchIdentity(item)===batchIdentity(song));
    if(prior&&hasChart(prior)&&!chartReferences(parse(prior.versions[prior.version]).join('\n'))){skipped++;continue}
    try{
     const row=await call('resolve',{method:'POST',body:song});if(!active())break;
     const status=await addCifralizeChart(row,active);if(status==='skipped')skipped++;else saved++;
    }catch(cause){
     if(!active())break;pending++;results.append(node('p',song.title+' — '+cause.message));
     if(/recusou a consulta \((?:403|429)\)/.test(cause.message)){progress.textContent='A fonte pediu uma pausa. '+saved+' importadas; continue depois para retomar sem duplicar.';return}
    }
    await new Promise(resolve=>setTimeout(resolve,400));
   }
   if(active())progress.textContent='Concluído: '+saved+' importadas, '+skipped+' já salvas e '+pending+' pendentes. Você pode repetir para tentar as pendências.';
  }catch(cause){error(cause)}finally{if(active())controls(false)}
 };
}
