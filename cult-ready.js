let cultPreparationController=null;
function disposeCultPreparation(){cultPreparationController?.abort();cultPreparationController=null;}
function mountCultReady(body,plan,access={}){
 disposeCultPreparation();
 const panel=node('section','','cultReady'),heading=node('h2','Pronto para o culto'),intro=node('p','Prepare cifras e áudios neste aparelho para usar sem internet, com os tons, capos, ordem e mixagens salvos no site.');
 const status=node('p',plan.items.length?'Toque em Preparar para usar offline para conferir e carregar as faixas.':'Adicione músicas ao repertório para preparar o culto.','cultReadyStatus');status.setAttribute('role','status');
 const progress=node('progress');progress.max=plan.items.length||1;progress.value=0;progress.setAttribute('aria-label','Preparação do repertório');
 const start=node('button','Preparar para usar offline','primary'),cancel=node('button','Cancelar preparação'),clear=node('button','Remover cópias offline deste aparelho'),actions=node('div','','cultReadyActions');start.type=cancel.type=clear.type='button';cancel.hidden=true;start.disabled=!plan.items.length;
 const list=node('ol','','cultReadyList'),rows=new Map();
 for(const [index,item] of plan.items.entries()){const row=node('li'),name=node('strong',String(index+1).padStart(2,'0')+' · '+item.title),state=node('span','Aguardando preparação'),links=node('div','','cultReadyLinks'),chart=node('a','Abrir cifra','button');chart.href='#cultos/'+plan.id+'/musica/'+item.id;links.append(chart);if(item.audioCount){const studio=node('a','Abrir estúdio','button');studio.href='#estudio/'+item.songId+'/'+plan.id+'/'+item.id;links.append(studio);}row.append(name,state,links);list.append(row);rows.set(item.id,{row,state});}
 const note=node('small','A cópia fica neste navegador, com até 1 GB de áudio. Aguarde a confirmação de disponível sem internet. Prepare novamente com conexão para atualizar os ajustes. Não limpe os dados do navegador antes do culto; confira o som e as saídas L/R na mesa.');
 actions.append(start,cancel,clear);panel.append(heading,intro,status,progress,actions,list,note);body.append(panel);
 const active=()=>panel.isConnected;
 cancel.onclick=()=>cultPreparationController?.abort();
 clear.onclick=async()=>{clear.disabled=true;try{await cultOffline.clear();await cultAudioCache.clear();if(active()){panel.dataset.ready='false';for(const {row,state} of rows.values()){row.dataset.state='waiting';state.textContent='Aguardando preparação';}status.textContent='Cópias offline removidas deste aparelho. Os arquivos do site foram preservados.';progress.value=0;}}catch(error){if(active())status.textContent=error.message}finally{if(active())clear.disabled=false}};
 async function run(inspect=false){
  disposeCultPreparation();const controller=new AbortController();cultPreparationController=controller;
  start.disabled=true;clear.disabled=true;cancel.hidden=false;panel.dataset.ready='false';status.textContent=inspect?'Conferindo áudios já preparados neste aparelho…':'Preparando áudios. Aguarde a conclusão antes de abrir o estúdio.';
  const getPlan=async signal=>{if(access.offline){const cached=await cultOffline.lookup('/open-plans/'+encodeURIComponent(plan.id));if(!cached)throw Error('A cópia offline foi removida. Prepare novamente com internet.');return cached.data.plan;}const response=await fetch('/api/band/open-plans/'+encodeURIComponent(plan.id),{credentials:'omit',cache:'no-store',signal}),data=await response.json();if(!response.ok)throw Error(data.error||'Repertório indisponível.');return data.plan};
  try{
   if(!inspect&&(await cultSync.list()).some(change=>change.kind==='plan'&&change.songId===plan.id||plan.items.some(item=>item.songId===change.songId)))throw Error('Há ajustes guardados para sincronizar. Abra o botão de ajustes e resolva as pendências antes de atualizar a preparação.');
   const current=await getPlan(controller.signal);if(JSON.stringify(current)!==JSON.stringify(plan))throw Error('O repertório mudou. Atualize a página antes de preparar.');
   const result=await prepareCult(plan,{
    manifest:async(id,signal)=>{if(access.offline){const cached=await cultOffline.lookup('/church/home/studio/'+encodeURIComponent(id),plan.id);if(!cached)throw Error('Esta música não foi preparada para usar sem internet.');return cached.data;}const response=await fetch('/api/band/church/home/studio/'+encodeURIComponent(id),{credentials:'omit',cache:'no-store',signal}),data=await response.json();if(!response.ok)throw Error(data.error||'Não foi possível conferir as faixas.');return data;},
    read:record=>cultAudioCache.read(record),save:(record,blob)=>cultAudioCache.save(record,blob),download:downloadCultAudio,verify:verifyCultAudio,refreshPlan:getPlan,
    update:states=>{if(!active())return;let done=0;for(const item of plan.items){const value=states.get(item.songId),view=rows.get(item.id);view.row.dataset.state=value?.state||'waiting';view.state.textContent=value?value.label+(value.percent!==undefined&&value.percent!==null?' · '+value.percent+'%':''):'Aguardando preparação';if(['ready','live'].includes(value?.state))done++;}progress.value=done;status.textContent=done+' de '+plan.items.length+' músicas preparadas neste aparelho.';}
   },controller.signal,{inspect});
   if(!active())return;
   let offlineReady=false;
   if(result.ready){
    if(!inspect){status.textContent='Guardando cifras, tons, capos, mixagens e a página para abrir sem internet…';await cultOffline.prepare(plan,result.manifests,controller.signal);offlineReady=true;}
    else{const saved=await cultOffline.lookup('/open-plans/'+encodeURIComponent(plan.id));if(saved&&JSON.stringify(saved.data.plan)===JSON.stringify(plan)){offlineReady=true;for(const [id,manifest] of result.manifests){const cached=await cultOffline.lookup('/church/home/studio/'+encodeURIComponent(id),plan.id);if(!cached||cultManifestSignature(cached.data)!==cultManifestSignature(manifest))offlineReady=false;}}}
   }
   if(!active())return;panel.dataset.ready=String(result.ready&&offlineReady);status.textContent=result.ready&&offlineReady?'Pronto para tocar · disponível sem internet neste aparelho.':result.ready?'Áudios conferidos. Toque em Preparar para usar offline para guardar também as cifras e os ajustes.':plan.items.length?'Há músicas para preparar ou conferir. Veja os detalhes abaixo.':'Adicione músicas ao repertório para preparar o culto.';
  }catch(error){if(active()){panel.dataset.ready='false';if(controller.signal.aborted)for(const {row,state} of rows.values())if(!['ready','live'].includes(row.dataset.state)){row.dataset.state='waiting';state.textContent='Preparação cancelada · prepare novamente';}status.textContent=controller.signal.aborted?'Preparação cancelada. Os arquivos já concluídos serão reutilizados na próxima tentativa.':error.message;}}
  finally{if(active()){start.disabled=access.offline||!plan.items.length;clear.disabled=false;cancel.hidden=true;start.textContent=access.offline?'Conecte para atualizar a cópia':inspect?'Preparar para usar offline':'Atualizar preparação offline';}if(cultPreparationController===controller)cultPreparationController=null;}
 }
 start.onclick=()=>run();
 // Inspect retained files without downloading anything on page entry.
 if(plan.items.length)void run(true);
}
