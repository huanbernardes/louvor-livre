function cultSettingTitle(change){return change.title+(change.kind==='track'?' · '+(change.trackName||change.trackId):'');}
function cultSettingLabel(change,value=change.value){
 if(change.kind==='song')return value.title+' · '+value.artist;
 if(change.kind==='plan')return value.title+' · '+dateText(value.date)+' · '+value.time+' · '+value.items.length+' músicas';
 if(change.kind==='tone')return 'Tom '+value;
 if(change.kind==='capo')return value?'Capotraste na '+value+'ª casa':'Sem capotraste';
 if(change.kind==='output')return value==='split'?'L · Retorno / R · PA':'Estéreo';
 return 'Volume '+Math.round(value.volume*100)+'% · Mudo '+(value.mute?'sim':'não')+' · Solo '+(value.solo?'sim':'não')+' · '+(value.monitorOnly?'L · Retorno':'R · PA')+' · Pan '+Math.round(value.pan*100)+'%';
}
let cultSyncDock=null,cultSyncDialogRefresh=null,cultSyncHadChanges=false;
async function refreshCultSyncStatus(){
 if(typeof bandSession!=='undefined'&&bandSession){if(cultSyncDock)cultSyncDock.hidden=true;return;}
 try{
  const changes=await cultSync.list(),archive=await cultSync.list('archive');
  if(!cultSyncDock){cultSyncDock=node('button','','cultSyncDock');cultSyncDock.type='button';cultSyncDock.onclick=openCultSyncDialog;main.before(cultSyncDock);}
  if(changes.length)cultSyncHadChanges=true;
  const conflicts=changes.filter(e=>e.state!=='pending').length;
  cultSyncDock.hidden=!changes.length&&!archive.length&&!cultSyncHadChanges;
  cultSyncDock.textContent=conflicts?conflicts+' ajuste(s) precisam de atenção':changes.length?changes.length+' ajuste(s) salvos no aparelho · '+(cultSync.running?'sincronizando…':navigator.onLine===false?'aguardando conexão':'aguardando sincronização'):'Ajustes sincronizados · ver detalhes';
  cultSyncDock.dataset.attention=String(Boolean(conflicts));cultSyncDialogRefresh?.();
 }catch{}
}
async function openCultSyncDialog(){
 modal('Ajustes salvos e sincronização','<section class="cultSyncDialog"></section>');
 const owner=dialog.querySelector('.cultSyncDialog');let limit=20,generation=0;
 dialog.addEventListener('close',()=>{if(query()[0]==='cultos'&&!query()[2])render()},{once:true});
 const active=()=>owner.isConnected&&dialog.open;
 async function draw(){
  const request=++generation;try{
   const changes=await cultSync.list(),archive=(await cultSync.list('archive')).sort((a,b)=>b.archivedAt-a.archivedAt);if(!active()||request!==generation)return;
   owner.replaceChildren(node('p','Ajustes e repertórios são guardados primeiro neste aparelho. A sincronização acontece com conexão enquanto o Louvor estiver aberto. Em caso de conflito, escolha qual ajuste usar; o seu pode ficar guardado para reaplicar depois.'));
   const status=node('p','','cultSyncMessage');status.setAttribute('role','status');
   const sync=node('button','Sincronizar agora','primary');sync.type='button';sync.onclick=()=>act(sync,()=>cultSync.sync());owner.append(sync,status);
   async function act(button,work){button.disabled=true;try{await work();if(active())await draw();}catch(error){if(active()){status.textContent=error.message;button.disabled=false;}}}
   for(const change of changes){
    const row=node('article','','cultSyncChange');row.append(node('h3',cultSettingTitle(change)));
    if(change.kind==='song')row.append(node('h4','Neste aparelho'),cultSongPreview(change.value));else if(change.kind==='plan')row.append(node('h4','Neste aparelho'),cultPlanPreview(change.value));else row.append(node('p','Neste aparelho: '+cultSettingLabel(change)));
    const actions=node('div','','cultSyncActions');
    if(change.kind==='plan'){const open=node('a','Abrir minha versão','button');open.href='#cultos/'+change.songId;open.onclick=()=>{dialog.close();if(location.hash===open.hash)render()};actions.append(open);}
    if(change.kind==='song'){const open=node('a','Abrir minha música','button');open.href='#musicas/'+change.songId;open.onclick=()=>{dialog.close();if(location.hash===open.hash)render()};actions.append(open);}
    if(change.state==='conflict'){
     if(change.kind==='song')row.append(node('h4','No site'),cultSongPreview(change.remote));else if(change.kind==='plan')row.append(node('h4','No site'),cultPlanPreview(change.remote));else row.append(node('p','No site: '+cultSettingLabel(change,change.remote)));
     row.append(node('small','Outra pessoa alterou este item. Nenhuma das duas versões foi substituída.'));
     for(const [choice,label] of [['local','Usar meu ajuste'],['remote','Usar ajuste do site e guardar o meu']]){const button=node('button',label);button.type='button';button.onclick=()=>act(button,()=>cultSync.resolve(change.id,choice,change.opId));actions.append(button);}
    }else if(change.state==='blocked'){
     row.append(node('p',change.error));for(const [choice,label] of [['retry','Tentar novamente'],['remote','Guardar sem enviar']]){const button=node('button',label);button.type='button';button.onclick=()=>act(button,()=>cultSync.resolve(change.id,choice,change.opId));actions.append(button);}
    }else row.append(node('small',change.kind==='plan'&&changes.some(c=>c.kind==='song'&&c.baseRevision===null&&change.value.items.some(i=>i.songId===c.songId))?'Aguardando o envio das músicas novas deste repertório.':'Salvo neste aparelho · aguardando confirmação do site.'));
    if(change.kind==='plan'&&change.state!=='pending'){const copy=node('button','Salvar minha versão como novo repertório');copy.onclick=()=>act(copy,async()=>{await cultPlanSync.copy(change);await cultSync.resolve(change.id,'remote',change.opId)});actions.append(copy);}
    if(change.kind==='song'&&change.state!=='pending'){const copy=node('button','Salvar minha versão como nova música');copy.onclick=()=>act(copy,async()=>{await cultSongSync.copy(change);await cultSync.resolve(change.id,'remote',change.opId)});actions.append(copy);}
    row.append(actions);owner.append(row);
   }
   if(!changes.length)owner.append(node('p','Nenhum ajuste pendente de sincronização.'));
   if(archive.length){owner.append(node('h3','Seus ajustes guardados'));for(const change of archive.slice(0,limit)){const row=node('article','','cultSyncChange'),button=node('button','Reaplicar ajuste');button.type='button';button.onclick=()=>act(button,()=>cultSync.reapply(change.id));row.append(node('strong',cultSettingTitle(change)),change.kind==='song'?cultSongPreview(change.value):change.kind==='plan'?cultPlanPreview(change.value):node('p',cultSettingLabel(change)),node('small',new Date(change.archivedAt).toLocaleString('pt-BR')),button);if(change.kind==='plan'){const copy=node('button','Criar novo repertório com esta versão');copy.onclick=()=>act(copy,()=>cultPlanSync.copy(change));row.append(copy);}if(change.kind==='song'){const copy=node('button','Criar nova música com esta versão');copy.onclick=()=>act(copy,()=>cultSongSync.copy(change));row.append(copy);}owner.append(row);}if(archive.length>limit){const more=node('button','Mostrar mais ajustes guardados');more.onclick=()=>{limit+=20;void draw()};owner.append(more);}}
  }catch(error){if(active())owner.replaceChildren(node('p',error.message));}
 }
 cultSyncDialogRefresh=()=>{if(active())void draw();else cultSyncDialogRefresh=null;};await draw();
}
function cultPlanPreview(value){const box=node('div','','cultPlanPreview'),list=node('ol');box.append(node('p',value.title+' · '+dateText(value.date)+' · '+value.time+' · '+value.type));for(const item of value.items)list.append(node('li',item.title||item.songId));box.append(list);return box;}
function cultSongPreview(value){const box=node('div','','cultSongPreview');box.append(node('p',value.title+' · '+value.artist));for(const [id,v] of Object.entries(value.versions)){const details=node('details'),summary=node('summary',(id==='simple'?'Simplificada':id==='main'?'Principal':id)+' · '+(v.key||'Tom a definir'));details.append(summary,node('pre',v.chart));box.append(details);}return box;}
window.addEventListener('louvor-sync-changed',refreshCultSyncStatus);
window.addEventListener('online',()=>void cultSync.sync());
window.addEventListener('focus',()=>void cultSync.sync());
document.addEventListener('visibilitychange',()=>{if(!document.hidden)void cultSync.sync()});
setInterval(()=>{if(!document.hidden)void cultSync.sync()},15000);
