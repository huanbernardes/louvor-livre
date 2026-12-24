const appPageFilters = new Map();

function createAppPageModel(page, selectedPlan) {
 const session = bandSession;
 const snapshot = bandSnapshot;
 const today = nowDate();
 const clock = new Date().toTimeString().slice(0, 5);
 const upcoming = sortedPlans().filter(plan => plan.date + plan.time >= today + clock).sort((a,b)=>(a.date+a.time).localeCompare(b.date+b.time));
 const mapped = {inicio:'home',visao:'home',louvores:'catalog',musicas:'library',favoritos:'favorites',cultos:selectedPlan?'plan':'plans',equipe:'team',ajustes:'settings'};
 const currentPage = mapped[page] || page;
 const scope = musicScope();
 const preparation = selectedPlan ? planPreparation(selectedPlan) : null;
 function date(plan) {
  return dateText(plan.date,{weekday:'short',day:'numeric',month:'short'}) + ' às ' + plan.time;
 }
 function classify(song) {
  if (song.kind) return song.kind;
  const data = song.versions?.[song.version];
  if (!data?.pre?.trim()) return 'media';
  return chartReferences(parse(data).join('\n')) ? 'reference' : 'chart';
 }
 function storedFavorite(song, songScope) {
  try {return localStorage.getItem(favoriteStorageKey(song,songScope)) === '1'} catch {return false}
 }
 function localSongs() {
  return db.songs.map(song => ({...song,kind:classify(song),scope,href:'#musicas/'+encodeURIComponent(song.id),favorite:storedFavorite(song,scope)}));
 }
 function planSongs() {
  return (selectedPlan?.items || []).map(item => {
   const song=forItem(item);
   return {id:item.id,songId:song.id,title:song.title,artist:song.artist,key:song.target||'',version:clubViews[song.version]||song.version,note:item.note||'',href:'#musicas/'+encodeURIComponent(song.id),rehearsed:preparation.own.has(item.id),audioHref:'#estudio/'+song.id+'/'+selectedPlan.id+'/'+item.id};
  });
 }
 async function refresh() {
  if(session && !session.offline) await loadBand();
  render();
 }
 async function response(planId,status) {
  await bandApi('/responses',{method:'POST',body:{planId,status}});
  await refresh();
 }
 const needs = [];
 if(session && !session.offline) {
  for(const plan of selectedPlan?[selectedPlan]:upcoming) {
   const replies=(snapshot?.responses||[]).filter(reply=>reply.planId===plan.id);
   if(plan.team.includes(session.user.id)) {
    const reply=replies.find(reply=>reply.userId===session.user.id);
    needs.push({id:plan.id+'-own',kind:'own',planId:plan.id,title:plan.title,date:date(plan),role:reply?.role||db.people.find(person=>person.id===session.user.id)?.role||'Integrante',status:reply?.status||'pending'});
   } else {
    for(const reply of replies.filter(reply=>reply.status==='swap'&&plan.team.includes(reply.userId))) {
     if((snapshot.availability||[]).some(value=>value.date===plan.date&&value.userId===session.user.id)) continue;
     const member=db.people.find(person=>person.id===reply.userId);
     needs.push({id:plan.id+'-'+reply.userId,kind:'swap',planId:plan.id,memberId:reply.userId,title:(member?.name||'Integrante')+' precisa de substituição',date:date(plan),event:plan.title,role:reply.role||member?.role||'Função em aberto',note:reply.note||''});
    }
   }
  }
 }
 const model = {
  page:currentPage,sourcePage:page,name:session?.user.name||'',bandName:session?.band.name||'',
  today:dateText(today,{weekday:'long',day:'numeric',month:'long'}),
  greeting:new Date().getHours()<12?'Bom dia':new Date().getHours()<18?'Boa tarde':'Boa noite',
  session:session?{online:!session.offline,leader:session.role==='leader',invite:session.band.invite}:null,
  canEdit:Boolean(session?.role==='leader'&&snapshot)||location.protocol==='file:',upcoming:upcoming.map(plan=>({...plan,dateLabel:date(plan)})),
  plans:sortedPlans().map(plan=>({...plan,dateLabel:date(plan)})),
  plan:selectedPlan?{...selectedPlan,dateLabel:date(selectedPlan),people:selectedPlan.team.map(id=>{const person=db.people.find(person=>person.id===id);const reply=(snapshot?.responses||[]).find(reply=>reply.planId===selectedPlan.id&&reply.userId===id);return person?{...person,role:reply?.role||person.role}:null}).filter(Boolean),preparation,songs:planSongs()}:null,
  mountRepertoireSections(host){mountRepertoireSections(host,'church')},
  songs:localSongs(),needs,
  people:[...db.people].sort((a,b)=>a.name.localeCompare(b.name,'pt-BR')),
  messages:(snapshot?.messages||[]).filter(message=>message.scope===(selectedPlan?.id||'band')).slice(-30),
  filter:appPageFilters.get(currentPage)||{query:'',kind:'all'},
  saveFilter(value){appPageFilters.set(currentPage,value)},
  mountOrderHandle(host,index,title){if(!model.canEdit||!selectedPlan)return;const row=host.closest('li'),list=row.parentElement,handle=songOrderHandle(list,row,index,title,async(from,to)=>{await finish(next=>{const plan=next.plans.find(p=>p.id===selectedPlan.id);if(!plan)throw Error('Repertório indisponível.');moveSongEntry(plan.items,from,to)})});host.append(handle);return()=>handle.remove()},
  async loadUpcoming(){
   if(session?.role==='leader'&&snapshot)return model.upcoming;
   const {data}=await cultRead('/open-plans');
   return data.plans.filter(plan=>plan.date+plan.time>=today+clock).sort((a,b)=>(a.date+a.time).localeCompare(b.date+b.time)).map(plan=>({...plan,dateLabel:date(plan)}));
  },
  async loadCatalog() {
   if(currentPage==='favorites'){
    const [publication,church]=await Promise.allSettled([catalogApi(''),sharedList('/church/home')]);
    if(publication.status==='rejected'&&church.status==='rejected')throw publication.reason;
    const scope='igreja-home';
    const shared=church.value?.data.songs.filter(song=>storedFavorite(song,scope)).map(song=>({
     ...song,scope,href:'#igreja/home/'+encodeURIComponent(song.id),favorite:true
    }))||[];
    const publicFavorites=(publication.value||[]).filter(song=>storedFavorite(song,'publica')).map(song=>({
     ...song,scope:'publica',href:'#publicada/'+encodeURIComponent(song.id),favorite:true
    }));
    return [...shared,...publicFavorites,...localSongs().filter(song=>song.favorite)];
   }
   const published = await catalogApi('');
   const ids = new Set(published.map(song=>song.id));
   return [
    ...published.map(song=>({...song,scope:'publica',href:'#publicada/'+encodeURIComponent(song.id),favorite:storedFavorite(song,'publica')})),
    ...localSongs().filter(song=>!ids.has(song.id))
   ];
  },
  toggleFavorite(song) {
   const key=favoriteStorageKey(song,song.scope);
   try {
    if(localStorage.getItem(key)==='1'){localStorage.removeItem(key);return false}
    localStorage.setItem(key,'1');return true;
   } catch {throw Error('Não foi possível salvar o favorito neste aparelho.')}
  },
  async respond(item,status){await response(item.planId,status)},
  async substitute(item){await bandApi('/substitutions',{method:'POST',body:{planId:item.planId,memberId:item.memberId}});await refresh()},
  async markRehearsed(item) {
   if(session) {
    await bandApi('/rehearsals',{method:'POST',body:{planId:selectedPlan.id,itemId:item.id,done:!item.rehearsed}});
    await refresh();return;
   }
   if(await commit(next=>{
    const plan=next.plans.find(plan=>plan.id===selectedPlan.id);
    plan.rehearsed=(plan.rehearsed||[]).filter(id=>id!==item.id);
    if(!item.rehearsed)plan.rehearsed.push(item.id);
   })) render();
  },
  async refresh(){await refresh()},
  openTool(name) {
   modal(name,'<div id="homePracticeTool"></div>');
   const mount=$('homePracticeTool');
   const tone=node('select');
   tone.setAttribute('aria-label','Tom do pad');
   for(const key of allKeys)tone.add(new Option(key,key));
   const label=node('label','Tom');label.append(tone);mount.append(label);
   mountPracticeTools(label,()=>({target:tone.value}),72);
   const controls=mount.querySelector('.practiceTools');
   for(const button of controls.querySelectorAll('button'))if(button.textContent===name)button.click();
   const close=()=>{stopMusicPractice();dialog.removeEventListener('close',close)};
   dialog.addEventListener('close',close);
  },
  async createPlan(){if(session){editPlan();return}try{const {data}=await cultRead('/open-plans');openSharedPlanEditor(null,data.songs)}catch(error){notice(error.message)}},
  createMedley(){
   form('Criar medley',field('Nome do medley','title','','required maxlength="150"')+
    field('Data do encontro','date',today,'type="date" required')+
    field('Horário','time','19:00','type="time" required'),async values=>{
     const id=uid(),title=requiredText(values.title,'o nome do medley');
     await finish(next=>next.plans.push({id,title,type:'Ensaio',date:values.date,time:values.time,notes:'',team:[],items:[]}),'medley/'+id);
    },'Criar medley');
  },
  createSong(){editSong()},
  importCharts(){openBatchCharts()},
  importCifralize(){openCifralizeImport()},
  importPackage(){openPackageImport()},
  publishBatch(){openBatchPublication()},
  editPerson(person){editPerson(person)},
  suggestTeam(){suggestTeamForm(selectedPlan)},
  accessBand(mode){bandAccessForm(mode)},
  shareChurch(){return openChurchLink()},
  backups(){backups()},
  get dark(){return document.documentElement.dataset.theme==='dark'},
  changeTheme(){document.getElementById('themeSwitch').click()},
  offline(){return offlineManager()},
  logout(){confirmAction('Sair da conta?','Os repertórios baixados para ensaio offline serão removidos deste aparelho.',logoutBandSession,'Sair')},
  availability(date,note) {return bandApi('/availability',{method:'POST',body:{date,note}}).then(refresh)},
  sendMessage(text) {return bandApi('/messages',{method:'POST',body:{text,scope:selectedPlan?.id||'band'}}).then(refresh)},
  mountPlanTools(element) {
   element.classList.add('tools');
   if(selectedPlan) {
    if(selectedPlan.items.length)bindPlanAudioCheck(selectedPlan);
   }
   portableServiceButton(selectedPlan);
  },
  mountSettingsTools(element) {
   const button=node('button','Sons de guia e click');
   button.dataset.sampleBank='';element.append(button);
  }
 };
 return model;
}
