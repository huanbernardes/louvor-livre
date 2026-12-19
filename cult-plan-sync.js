const cultPlanValue=plan=>({id:plan.id,title:plan.title,date:plan.date,time:plan.time,type:plan.type,items:plan.items.map(i=>({id:i.id,songId:i.songId,title:i.title||i.songId}))});
const cultPlanSync={
 async remember(data){
  await cultSync.tx((local,stores)=>{
   if(data.songs)stores.catalog.put({id:'songs',songs:data.songs,savedAt:Date.now()});
   for(const plan of data.plan?[data.plan]:data.plans||[])stores.drafts.put({id:plan.id,plan,savedAt:Date.now()});
  });
  if(typeof offlineEnsureShell==='function'&&!this.shell){this.shell=offlineEnsureShell().catch(()=>{this.shell=null});}
 },
 async localData(){
  const [bundles,drafts,catalog,changes]=await Promise.all([cultOffline.all(),cultSync.list('drafts'),cultSync.list('catalog'),cultSync.list()]);
  const extra=typeof cultSongSync!=='undefined'?await cultSongSync.localChoices():[];
  const songs=[...new Map([...bundles.flatMap(b=>b.choices),...(catalog[0]?.songs||[]),...extra].map(s=>[s.id,s])).values()];
  const plans=new Map(bundles.map(b=>[b.id,{plan:b.plan,savedAt:b.savedAt}]));for(const draft of drafts)plans.set(draft.id,draft);
  for(const [id,view] of plans)plans.set(id,{...view,plan:this.project(view.plan,this.choicesFor(id,bundles,songs),view.plan.revision,view.plan.localEditToken)});
  for(const change of changes)if(change.kind==='plan')plans.set(change.songId,{plan:this.project(change.value,this.choicesFor(change.songId,bundles,songs),change.baseRevision,change.opId),savedAt:change.updatedAt});
  return {bundles,songs,plans:[...plans.values()],changes};
 },
 choicesFor(id,bundles,songs){
  const lookup=new Map(songs.map(s=>[s.id,structuredClone(s)])),ordered=bundles.slice().sort((a,b)=>a.savedAt-b.savedAt),own=bundles.find(b=>b.id===id);if(own)ordered.push(own);
  for(const bundle of ordered)for(const full of bundle.songs){const song=lookup.get(full.id);if(!song)continue;song.key=full.reader.target||full.reader.key||'';song.capo=full.reader.capo||0;song.title=full.reader.title;song.artist=full.reader.artist;song.audioCount=full.studio.records.length;if(song.materials?.audio)song.materials.audio={ready:song.audioCount>0,label:song.audioCount?'Multitrack · '+song.audioCount+' faixa(s)':'Sem multitrack',count:song.audioCount,missing:0};}
  return [...lookup.values()];
 },
 project(value,songs,revision,localEditToken){
  const lookup=new Map(songs.map(s=>[s.id,s]));
  return {id:value.id,title:value.title,date:value.date,time:value.time,type:value.type,revision,localEditToken,items:value.items.map(item=>{
   const song=lookup.get(item.songId)||item,materials=song.materials||{chart:{ready:false,label:'Cifra não armazenada'},key:{ready:Boolean(song.key),label:song.key?'Tom '+song.key:'Definir tom'},capo:{ready:true,label:'Sem capo'},audio:{ready:false,label:'Sem multitrack',count:0,missing:0},complete:false};
   const checked=structuredClone(materials);checked.key={ready:Boolean(song.key),label:song.key?'Tom '+song.key:'Definir tom'};checked.capo={ready:true,label:song.capo?'Capo '+song.capo+'ª casa':'Sem capo'};checked.complete=checked.chart.ready&&checked.key.ready&&checked.capo.ready&&checked.audio.ready;
   return {id:item.id,songId:item.songId,title:song.title||item.songId,artist:song.artist||'',key:song.key||'',capo:song.capo||0,audioCount:song.audioCount||0,materials:checked};
  })};
 },
 async pendingRead(route){
  if(!route.startsWith('/open-plans/'))return null;const id=route.split('/')[2],data=await this.localData(),entry=data.changes.find(c=>c.kind==='plan'&&c.songId===id);if(!entry)return null;
  const result=await cultOffline.lookup(route);return result?{...result,offline:true,local:true}:null;
 },
 async lookup(route,planId){
  const parts=route.split('/');if(parts[1]!=='open-plans'&&!(parts[1]==='church'&&parts[2]==='home'&&planId))return null;
  const local=await this.localData();
  if(parts[1]==='open-plans'){
   const selected=local.plans.find(p=>p.plan.id===parts[2]);if(parts[2]&&!selected)return null;
   const plans=local.plans.map(p=>p.plan);return {data:parts[2]?{plan:selected.plan,songs:local.songs}:{plans,songs:local.songs},savedAt:selected?.savedAt||Math.max(0,...local.plans.map(p=>p.savedAt))||Date.now()};
  }
  const selected=local.plans.find(p=>p.plan.id===planId),songId=parts[4];if(!selected?.plan.items.some(i=>i.songId===songId))return null;
  const bundle=local.bundles.find(b=>b.id===planId&&b.songs.some(s=>s.id===songId))||local.bundles.slice().sort((a,b)=>b.savedAt-a.savedAt).find(b=>b.songs.some(s=>s.id===songId));
  const song=bundle?.songs.find(s=>s.id===songId);if(!song)return null;
  return ['song','studio'].includes(parts[3])?{data:song[parts[3]==='song'?'reader':'studio'],savedAt:bundle.savedAt}:null;
 },
 async queue(plan,values,songs){
  const id=plan?.id||crypto.randomUUID(),value=cultPlanValue({...values,id});
  const result=await cultSync.tx((data,stores)=>{
   const key=id+'/plan/',prior=data.changes.find(c=>c.id===key),cached=data.drafts.find(d=>d.id===id),head=data.heads.find(h=>h.id===key);
   if(prior&&prior.opId!==plan?.localEditToken)throw Error('Este repertório foi editado em outra aba. Seus campos continuam aqui; use Salvar como novo para preservar esta versão.');
   if(!prior&&plan?.localEditToken&&head?.opId&&head.opId!==plan.localEditToken)throw Error('Outra edição foi sincronizada. Use Salvar como novo para preservar sua versão.');
   const baseRevision=prior?prior.baseRevision:plan?.localEditToken&&head?.opId===plan.localEditToken?head.revision:plan?.revision||cached?.plan.revision||null;
   const entry={id:key,songId:id,kind:'plan',title:value.title,base:prior?prior.base:plan?cultPlanValue(plan):null,baseRevision,value,opId:crypto.randomUUID(),updatedAt:Date.now(),state:'pending'};
   stores.changes.put(entry);stores.drafts.put({id,plan:this.project(value,songs,baseRevision,entry.opId),savedAt:entry.updatedAt});
   stores.catalog.put({id:'songs',songs,savedAt:Date.now()});return {id};
  });cultSync.changed();void cultSync.sync();return result;
 },
 overlay(data,change){
  const existing=data.plan||data.plans?.find(p=>p.id===change.songId),songs=[...new Map([...(data.songs||[]),...(existing?.items||[]).map(i=>({...i,id:i.songId}))].map(s=>[s.id,s])).values()];
  const plan=this.project(change.value,songs,change.baseRevision,change.opId);
  if(data.plan){if(data.plan.id===change.songId)data.plan=plan;}
  else{data.plans||=[];const index=data.plans.findIndex(p=>p.id===plan.id);if(index<0)data.plans.push(plan);else data.plans[index]=plan;}
 },
 acceptPlan(data,stores,plan){
  stores.drafts.put({id:plan.id,plan,savedAt:Date.now()});
  for(const bundle of data.plans)if(bundle.id===plan.id){bundle.plan=plan;bundle.choices=[...new Map([...bundle.choices,...(data.catalog[0]?.songs||[])].map(s=>[s.id,s])).values()].filter(s=>plan.items.some(i=>i.songId===s.id));stores.plans.put(bundle);}
 },
 accept(data,stores,sent,result){
  const current=data.changes.find(c=>c.id===sent.id),head=data.heads.find(h=>h.id===sent.id);
  if(head?.serverRevision>result.serverRevision){if(current?.opId===sent.opId)stores.changes.delete(sent.id);return;}this.acceptPlan(data,stores,result.value);
  stores.heads.put({id:sent.id,revision:result.revision,value:result.value,opId:sent.opId,serverRevision:result.serverRevision});
  if(current?.opId===sent.opId)stores.changes.delete(sent.id);
  else if(current&&current.baseRevision===sent.baseRevision)stores.changes.put({...current,base:cultPlanValue(result.value),baseRevision:result.revision});
 },
 acceptSetting(data,stores,change){
  for(const draft of data.drafts){cultOverlaySetting(['','open-plans'],{plan:draft.plan,songs:[]},change);stores.drafts.put(draft);}
  for(const catalog of data.catalog){cultOverlaySetting(['','open-plans'],{plans:[],songs:catalog.songs},change);stores.catalog.put(catalog);}
 },
 resolveIn(data,stores,current,choice){
  if(choice==='local'){if(current.state!=='conflict')throw Error('Confira o conflito antes de escolher.');stores.changes.put({...current,base:cultPlanValue(current.remote),baseRevision:current.remoteRevision,state:'pending',opId:crypto.randomUUID()});}
  else if(choice==='remote'){
   stores.archive.put({...current,id:crypto.randomUUID(),archivedAt:Date.now()});
   if(current.state==='conflict'){this.acceptPlan(data,stores,current.remote);stores.heads.put({id:current.id,value:current.remote,revision:current.remoteRevision,serverRevision:current.remoteServerRevision,opId:crypto.randomUUID()});stores.changes.delete(current.id);}
   else{stores.drafts.delete(current.songId);stores.changes.delete(current.id);}
  }else if(choice==='retry')stores.changes.put({...current,state:'pending'});
 },
 async reapply(saved){const fresh=await cultOnline('/open-plans/'+encodeURIComponent(saved.songId));return this.queue(fresh.plan,saved.value,fresh.songs);},
 async copy(saved){
  const local=await this.localData(),songs=local.songs,value={...saved.value,title:(saved.value.title+' (cópia)').slice(0,200),items:saved.value.items.map(i=>({...i,id:crypto.randomUUID()}))};
  return this.queue(null,value,songs);
 }
};
