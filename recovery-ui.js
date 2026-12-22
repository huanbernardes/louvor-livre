async function openSharedHistory(kind,id){
 if(!requestSharedEditor())return;
 const labels={songs:'cifras',plans:'repertórios',mixes:'mixagens'},base='/open-history/'+kind+'/'+encodeURIComponent(id);
 modal('Histórico de '+labels[kind],'<section class="historyPanel"><p role="status">Carregando histórico…</p></section>');
 const owner=dialog.querySelector('.historyPanel'),active=()=>owner.isConnected&&dialog.open;
 try{
  const data=await bandApi(base,{cache:'no-store'});if(!active())return;owner.replaceChildren();
  owner.append(node('p','Escolha uma versão e confira o conteúdo antes de restaurar. A versão atual será guardada para permitir voltar atrás.','historyIntro'));
  const refresh=node('button','Atualizar histórico');refresh.type='button';refresh.onclick=()=>openSharedHistory(kind,id);owner.append(refresh);
  const current=node('details','','historyCurrent'),summary=node('summary','Versão atual');current.append(summary,historyPreview(data.current,kind));owner.append(current);
  if(!data.versions.length){owner.append(node('p','Ainda não há versões anteriores disponíveis. As próximas alterações salvas aparecerão aqui.','historyEmpty'));return;}
  const label=node('label','Versão anterior'),select=node('select');select.setAttribute('aria-label','Versão do histórico');select.add(new Option('Escolha uma versão',''));
  for(const version of data.versions){const time=new Date(version.savedAt).toLocaleString('pt-BR');select.add(new Option(time+' · '+version.label,version.id));}
  label.append(select);owner.append(label);
  const preview=node('div','','historySelected'),status=node('p','','historyStatus');status.setAttribute('role','status');owner.append(preview,status);
  const restore=node('button','Restaurar esta versão','primary');restore.type='button';restore.disabled=true;
  const actions=node('div','','historyActions'),close=node('button','Fechar');close.type='button';close.onclick=()=>dialog.close();actions.append(restore,close);owner.append(actions);
  let selected='',generation=0;
  select.onchange=async()=>{
   const request=++generation,versionId=select.value;selected='';restore.disabled=true;preview.replaceChildren();status.textContent=versionId?'Carregando versão…':'';if(!versionId)return;
   try{const result=await bandApi(base+'/'+encodeURIComponent(versionId),{cache:'no-store'});if(!active()||request!==generation)return;preview.append(node('h3','Versão escolhida'),historyPreview(result.version.snapshot,kind));selected=versionId;status.textContent='Confira a versão acima. A restauração será aplicada para todos no Louvor.';restore.disabled=false;}
   catch(error){if(active()&&request===generation)status.textContent=error.message;}
  };
  restore.onclick=async()=>{
   if(!selected)return;restore.disabled=true;select.disabled=true;refresh.disabled=true;status.textContent='Restaurando versão…';
   try{await bandApi(base+'/restore',{method:'POST',body:{versionId:selected,revision:data.revision}});if(!active())return;dialog.close();render();notice('Versão restaurada para todos no Louvor. A versão anterior ficou no histórico.');}
   catch(error){if(active())status.textContent=error.message;}
   finally{if(active()){restore.disabled=false;select.disabled=false;refresh.disabled=false;}}
  };
 }catch(error){if(active())owner.replaceChildren(node('p',error.message));}
}
function historyPreview(snapshot,kind){
 const panel=node('div','','historyPreview');
 if(kind==='songs'){
  panel.append(node('strong',snapshot.title),node('p',[snapshot.artist,'Tom '+(snapshot.target||'a definir'),snapshot.capo?'Capo '+snapshot.capo+'ª casa':'Sem capo'].filter(Boolean).join(' · ')));
  for(const [id,v] of Object.entries(snapshot.versions)){const version=node('details'),summary=node('summary',(clubViews[id]||id)+' · Tom dos acordes '+(v.key||'a definir')),chart=node('pre',v.chart||'Sem cifra nesta versão.');version.append(summary,chart);panel.append(version);}
  panel.append(node('small','A restauração recupera estes textos, tom e capo. Áudios, anotações e versões adicionais são preservados.'));
 }else if(kind==='plans'){
  panel.append(node('strong',snapshot.title),node('p',[dateText(snapshot.date),snapshot.time,snapshot.type].join(' · ')));const list=node('ol');for(const item of snapshot.items)list.append(node('li',item.title));panel.append(list,node('small','A sequência e os dados do encontro serão restaurados. Os tons e capos atuais das músicas são mantidos.'));
 }else{
  panel.append(node('strong',snapshot.output==='split'?'L · Retorno / R · PA':'Estéreo · ensaio'));const tracks=node('ul','','historyTracks');
  for(const track of snapshot.tracks){const mix=track.mix,row=node('li');row.append(node('strong',track.name),node('p','Volume '+Math.round(mix.volume*100)+'% · Mudo '+(mix.mute?'sim':'não')+' · Solo '+(mix.solo?'sim':'não')),node('small',(mix.monitorOnly?'L · Retorno':'R · PA')+' · Pan '+(mix.pan===0?'centro':Math.round(Math.abs(mix.pan)*100)+'% '+(mix.pan<0?'L':'R'))));tracks.append(row);}
  panel.append(tracks,node('small','Faixas adicionadas depois desta versão mantêm seus ajustes atuais. Os arquivos de áudio são preservados.'));
 }
 return panel;
}
