import React, {useEffect, useState, useMemo} from 'react';
import Slot from './react-slot.jsx';

const iconPaths = {
 music:'M9 17V6l12-3v12M9 9l12-3M9 17c0 4-7 5-7 2s7-5 7-2Zm12-2c0 4-7 5-7 2s7-5 7-2Z',
 calendar:'M3 7h18v14H3ZM3 11h18M7 3v5m10-5v5',
 tuner:'M8 3v7a4 4 0 0 0 8 0V3M12 14v7M7 5h10',
 tempo:'m8 3-4 18h16L16 3ZM12 18V9m0 5 5-7',
 pad:'M2 8c3-5 5 5 8 0s5 5 8 0 4 0 4 0M2 15c3-5 5 5 8 0s5 5 8 0 4 0 4 0',
 microphone:'M9 4a3 3 0 0 1 6 0v8a3 3 0 0 1-6 0ZM5 10v2a7 7 0 0 0 14 0v-2M12 19v3',
 heart:'M20.8 4.6a5.5 5.5 0 0 0-7.8 0L12 5.7l-1.1-1.1a5.5 5.5 0 0 0-7.8 7.8L12 21l8.8-8.6a5.5 5.5 0 0 0 0-7.8Z',
 message:'M3 4h18v14h-8l-5 4v-4H3ZM7 9h10m-10 4h6',
 arrow:'m9 5 7 7-7 7',check:'m5 12 4 4L19 6',swap:'M3 7h16l-4-4m6 14H5l4 4M3 7l4 4m14 6-4-4',
 search:'m16 16 5 5M17 10a7 7 0 1 1-14 0 7 7 0 0 1 14 0Z',
 plus:'M12 4v16M4 12h16',layers:'m3 7 9-4 9 4-9 4Zm0 5 9 4 9-4M3 17l9 4 9-4',
 users:'M15 20v-2c0-5-12-5-12 0v2M12 7a3 3 0 1 1-6 0 3 3 0 0 1 6 0ZM16 4c5 0 5 7 0 7m2 3c3 0 4 2 4 5',
 settings:'M4 7h16M4 17h16M8 4v6m8 4v6',download:'M12 3v12m-5-5 5 5 5-5M4 15v6h16v-6',
 play:'m8 4 13 8-13 8Z',folder:'M3 5h7l2 3h9v13H3Z'
};
function Icon({name,className=''}) {
 return <svg className={className} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d={iconPaths[name]||iconPaths.music}/></svg>;
}
function AsyncAction({run,children,className='',...props}) {
 const [pending,setPending]=useState(false);
 const [error,setError]=useState('');
 return <><button type="button" {...props} className={className} disabled={pending||props.disabled}
  aria-busy={pending} onClick={async()=>{
   setPending(true);setError('');
   try {await run()} catch(error){setError(error.message)} finally {setPending(false)}
  }}>{children}</button>{error&&<span className="appError" role="alert">{error}</span>}</>;
}
function Header({title,detail,children,back}) {
 return <header className="appPageHeader">
  {back&&<a className="appBack" href={back.href}>{back.label}</a>}
  <div className="appPageHeading"><div><h1>{title}</h1>{detail&&<p>{detail}</p>}</div>{children}</div>
 </header>;
}
function Empty({title,detail,children}) {
 return <div className="appEmpty"><h3>{title}</h3>{detail&&<p>{detail}</p>}{children}</div>;
}
function AgendaRow({plan}) {
 const date=new Date(plan.date+'T12:00:00');
 return <a className="appAgendaRow" href={'#cultos/'+plan.id}>
  <span className="appDate"><strong>{date.getDate()}</strong><small>{date.toLocaleDateString('pt-BR',{month:'short'}).replace('.','')}</small></span>
  <span><strong>{plan.title}</strong><small>{plan.dateLabel}</small><small>{plan.items.length} {plan.items.length===1?'música':'músicas'}</small></span>
  <Icon name="arrow"/>
 </a>;
}
function RequestCard({item,model}) {
 if(item.kind==='swap')return <article className="appRequest appRequestSwap">
  <Icon name="swap"/><div><h3>{item.title}</h3><p>{item.role}</p><small>{item.event}</small><small>{item.date}</small>{item.note&&<p>{item.note}</p>}
  <AsyncAction run={()=>model.substitute(item)} className="appPrimary primary"><Icon name="check"/>Posso substituir</AsyncAction></div>
 </article>;
 return <article className="appRequest">
  <Icon name="calendar"/><div><p className="appMuted">Confirme sua escala</p><h3>{item.title}</h3><p>{item.date}</p><p>{item.role}</p>
   <div className="appButtonRow"><AsyncAction run={()=>model.respond(item,'confirmed')} className="appPrimary primary"><Icon name="check"/>Confirmar</AsyncAction>
    <AsyncAction run={()=>model.respond(item,'declined')}>Não posso</AsyncAction>{model.page!=='home'&&<AsyncAction run={()=>model.respond(item,'swap')}>Pedir substituição</AsyncAction>}</div>
  </div>
 </article>;
}
function Home({model}) {
 const [upcoming,setUpcoming]=useState(model.session?model.upcoming:[]);
 const [loading,setLoading]=useState(!model.session),[error,setError]=useState(''),[retry,setRetry]=useState(0);
 useEffect(()=>{if(model.session)return;let active=true;setLoading(true);setError('');model.loadUpcoming().then(plans=>{if(active)setUpcoming(plans)}).catch(error=>{if(active)setError(error.message)}).finally(()=>{if(active)setLoading(false)});return()=>{active=false}},[retry]);
 const attention=model.needs.filter(item=>item.kind==='swap'||item.status==='pending');
 const tools=[['tuner','Afinador'],['tempo','Metrônomo'],['pad','Pad'],['microphone','Achar o tom']];
 return <>
  <Header title={model.name?model.greeting+', '+model.name.split(' ')[0]:'Louvor Livre'} detail={model.today}>
   <a className="appAvatar" href="#ajustes" aria-label="Abrir ajustes">{(model.name||'L').slice(0,1).toUpperCase()}</a>
  </Header>
  <section className="appToolGrid" aria-label="Ferramentas de ensaio">
   {tools.map(([icon,label])=><button type="button" key={label} onClick={()=>model.openTool(label)}><Icon name={icon}/><span>{label}</span></button>)}
  </section>
  {attention.length>0&&<section className="appSection">
   <div className="appSectionHead"><h2>Precisa de você</h2><span>{attention.length}</span></div>
   <div className="appRequestList">{attention.map(item=><RequestCard key={item.id} item={item} model={model}/>)}</div>
  </section>}
  {model.session?.online&&model.messages.length>0&&<a className="appConversationLink" href="#equipe"><Icon name="message"/><span><strong>Conversa da banda</strong><small>Abra as mensagens do ministério</small></span><Icon name="arrow"/></a>}
  <section className="appSection">
   <div className="appSectionHead"><h2>{model.session?'Sua agenda':'Próximos encontros'}</h2><div>{model.session&&model.canEdit&&<button type="button" onClick={model.createPlan}><Icon name="plus"/>Marcar</button>}<a href="#cultos">Ver tudo</a></div></div>
   {loading?<p role="status">Carregando os repertórios da igreja…</p>:error?<div className="appLoadError" role="alert"><p>{error}</p><button type="button" onClick={()=>setRetry(n=>n+1)}>Tentar novamente</button></div>:<div className="appList">{upcoming.length?upcoming.slice(0,4).map(plan=><AgendaRow key={plan.id} plan={plan}/>):<Empty title="Sua próxima programação começa aqui" detail="Monte o repertório do próximo culto ou ensaio.">{model.canEdit&&<button type="button" className="appPrimary primary" onClick={model.createPlan}>Criar programação</button>}</Empty>}</div>}
  </section>
  <section className="appSection">
   <div className="appSectionHead"><h2>Seus louvores</h2><a href="#louvores">Ver todos</a></div>
   <div className="appQuickLinks">
    <a href="#favoritos"><Icon name="heart"/><span><strong>Favoritos</strong><small>Músicas salvas neste aparelho</small></span><Icon name="arrow"/></a>
    <a href="#cultos"><Icon name="layers"/><span><strong>Repertórios e medleys</strong><small>Prepare a sequência do culto</small></span><Icon name="arrow"/></a>
    <a href={model.session?'#musicas':'#setlists'}><Icon name="folder"/><span><strong>{model.session?'Minha biblioteca':'Minhas setlists'}</strong><small>{model.session?'Cifras e áudios importados':'Pastas e sequência das músicas'}</small></span><Icon name="arrow"/></a>
   </div>
  </section>
 </>;
}
function SongRow({song,model,onFavorite}) {
 const [error,setError]=useState('');
 const label=song.kind==='reference'?'Link externo':song.kind==='chart'?'Cifra no app':'Áudio ou referência';
 return <div className="appSongRow">
  <a href={song.href}><span className="appSongGlyph"><Icon name="music"/></span><span><strong>{song.title}</strong><small>{song.artist||'Artista não informado'}</small><small>{label}{song.target||song.key?' — '+(song.target||song.key):''}</small></span></a>
  <button type="button" className="appFavorite" aria-pressed={song.favorite} aria-label={(song.favorite?'Remover dos favoritos: ':'Favoritar: ')+song.title} onClick={()=>{
   try{onFavorite(song,model.toggleFavorite(song));setError('')}catch(error){setError(error.message)}
  }}><Icon name="heart"/></button>{error&&<span role="alert" className="appError">{error}</span>}
 </div>;
}
function Catalog({model}) {
 const local=model.page==='library';
 const favorites=model.page==='favorites';
 const [songs,setSongs]=useState(model.songs);
 const [query,setQuery]=useState(model.filter.query);
 const [kind,setKind]=useState(model.filter.kind);
 const [loading,setLoading]=useState(!local);
 const [error,setError]=useState('');
 const [retry,setRetry]=useState(0);
 const [sort,setSort]=useState('title'),[limit,setLimit]=useState(40);
 useEffect(()=>{
  if(local)return;
  let active=true;setLoading(true);setError('');
  model.loadCatalog().then(rows=>{if(active)setSongs(rows)}).catch(error=>{if(active)setError(error.message)}).finally(()=>{if(active)setLoading(false)});
  return()=>{active=false};
 },[local,retry]);
 const normalize=value=>String(value||'').normalize('NFD').replace(/\p{M}/gu,'').toLowerCase();
 const terms=normalize(query.trim()).split(/\s+/).filter(Boolean);
 const indexed=useMemo(()=>songs.map((song,index)=>({song,index,text:normalize([song.title,song.artist,song.target,song.key,song.chart,...Object.values(song.versions||{}).map(v=>v.pre?.replace(/<[^>]+>/g,' '))].join(' '))})),[songs]);
 const visible=indexed.filter(({song,text})=>(!favorites||song.favorite)&&(kind==='all'||kind===song.kind)&&terms.every(term=>text.includes(term))).sort((a,b)=>sort==='recent'?b.index-a.index:sort==='key'?(a.song.target||a.song.key||'zz').localeCompare(b.song.target||b.song.key||'zz')||a.song.title.localeCompare(b.song.title,'pt-BR'):a.song.title.localeCompare(b.song.title,'pt-BR',{numeric:true})).map(row=>row.song);
 function filter(nextQuery,nextKind){setLimit(40);setQuery(nextQuery);setKind(nextKind);model.saveFilter({query:nextQuery,kind:nextKind})}
 function favorite(song,value){setSongs(rows=>rows.map(row=>row.id===song.id&&row.scope===song.scope?{...row,favorite:value}:row))}
 return <>
  <Header title={local?'Minha biblioteca':favorites?'Favoritos':'Louvores'} detail={local?'Suas cifras e faixas de ensaio.':'Encontre a música que você quer ensaiar.'}>
   {local&&model.canEdit&&<button type="button" className="appPrimary primary" onClick={model.createSong}><Icon name="plus"/>Adicionar</button>}
  </Header>
  {local&&model.canEdit&&<button type="button" className="appPrimary primary" onClick={model.importCifralize}>Buscar e importar do Cifralize</button>}
  <nav className="appPageTabs" aria-label="Coleção de músicas"><a href="#louvores" aria-current={!local&&!favorites?'page':undefined}>Todos</a><a href="#favoritos" aria-current={favorites?'page':undefined}>Favoritos</a><a href="#musicas" aria-current={local?'page':undefined}>Biblioteca</a></nav>
  <label className="appSearch"><Icon name="search"/><input type="search" placeholder="Título, artista, tom ou trecho da letra" aria-label="Buscar música, artista ou tom" value={query} onChange={event=>filter(event.target.value,kind)}/></label>
  <div className="appFilterRow" role="group" aria-label="Filtrar conteúdo">{[['all','Todas'],['chart','Cifra no app'],['reference','Links externos']].map(([value,label])=><button key={value} type="button" aria-pressed={kind===value} onClick={()=>filter(query,value)}>{label}</button>)}</div>
  {local&&<details className="appImportOptions"><summary>Importar e organizar músicas</summary><div className="appButtonRow">
   <button type="button" onClick={model.importCharts}>Importar cifras em lote</button><button type="button" onClick={model.importPackage}>Importar áudio ou ZIP</button>
   {model.songs.length>0&&<><a className="button" href="#imprimir">Imprimir cifras</a>{model.canEdit&&<button type="button" onClick={model.publishBatch}>Publicar em lote</button>}</>}
  </div></details>}
  <label className="churchSort">Ordenar por<select aria-label="Ordenar músicas" value={sort} onChange={event=>{setSort(event.target.value);setLimit(40)}}><option value="title">Título</option><option value="recent">Mais recentes</option><option value="key">Tom</option></select></label>
  <p className="appResultCount" role="status">{loading?'Carregando catálogo…':visible.length+' '+(visible.length===1?'música':'músicas')}</p>
  {error&&<div className="appLoadError" role="alert"><p>{error}</p><button type="button" onClick={()=>setRetry(n=>n+1)}>Tentar novamente</button></div>}
  <div className="appList">{visible.slice(0,limit).map(song=><SongRow key={song.scope+'/'+song.id} song={song} model={model} onFavorite={favorite}/>)}
   {visible.length>limit&&<button type="button" onClick={()=>setLimit(value=>value+40)}>Mostrar mais {Math.min(40,visible.length-limit)} músicas</button>}
   {!loading&&!visible.length&&<Empty title={query?'Nenhuma música encontrada':favorites?'Seus favoritos aparecem aqui':'Sua coleção está pronta para receber músicas'} detail={query?'Experimente outro título, artista ou tom.':favorites?'Toque no coração de um louvor para guardá-lo.':'Adicione uma cifra ou importe seus arquivos.'}>{favorites&&<a className="button appPrimary primary" href="#louvores">Buscar louvores</a>}</Empty>}
  </div>
 </>;
}
function PlanList({model}) {
 const [query,setQuery]=useState('');
 const visible=model.plans.filter(plan=>plan.title.toLocaleLowerCase('pt-BR').includes(query.toLocaleLowerCase('pt-BR')));
 return <>
  <Header title="Repertórios" detail="Prepare as músicas de cada encontro.">{model.canEdit&&<button className="appPrimary primary" type="button" onClick={model.createPlan}><Icon name="plus"/>Novo</button>}</Header>
  {model.canEdit&&<div className="appButtonRow"><button type="button" onClick={model.createMedley}><Icon name="layers"/>Criar medley</button></div>}
  <label className="appSearch"><Icon name="search"/><input type="search" aria-label="Buscar repertório" placeholder="Buscar repertório" value={query} onChange={e=>setQuery(e.target.value)}/></label>
  <section className="appSection"><div className="appList">{visible.length?visible.map(plan=><div className="appRepertoireRow" key={plan.id}><AgendaRow plan={plan}/><a className="appMedleyLink" href={'#medley/'+plan.id}><Icon name="layers"/>{plan.medley?'Editar medley':'Montar medley'}</a></div>):<Empty title={query?'Nenhum repertório encontrado':'Monte seu primeiro repertório'} detail="Escolha as músicas, organize a ordem e compartilhe com sua banda.">{model.canEdit&&<button className="appPrimary primary" type="button" onClick={model.createPlan}>Criar repertório</button>}</Empty>}</div></section>
  <section className="appSection"><div className="appSectionHead"><h2>Setlists deste aparelho</h2><a href="#setlists">Organizar pastas</a></div><div className="appList">{model.personalPlans.filter(plan=>!plan.parentId).map(plan=><a className="appSimpleRow" href={'#sequencia/'+plan.id} key={plan.id}><span><strong>{plan.title}</strong><small>{plan.songs.length} músicas</small></span><Icon name="arrow"/></a>)}</div></section>
  <Slot mount={model.mountPlanTools}/>
 </>;
}
function Plan({model}) {
 const plan=model.plan;
 return <>
  <Header title={plan.title} detail={plan.dateLabel} back={{href:'#cultos',label:'Voltar aos repertórios'}}>
   {model.canEdit&&<button type="button" data-act="editPlan">Editar</button>}
  </Header>
  <div className="appPlanActions">
   {plan.songs.length>0&&<><a className="button appPrimary primary" href={'#palco/'+plan.id+'/0'}><Icon name="play"/>Iniciar ensaio</a><a className="button" href={'#medley/'+plan.id}><Icon name="layers"/>Montar medley</a></>}
   {model.canEdit&&<button type="button" data-act="addItem"><Icon name="plus"/>Adicionar música</button>}
  </div>
  <section className="appSection">
   <div className="appSectionHead"><h2>Ordem das músicas</h2><span>{plan.songs.length}</span></div>
   <ol className="appPlanSongs">{plan.songs.map((item,index)=><li key={item.id}>
    <span className="appOrder">{index+1}</span><div className="appPlanSongContent"><a href={item.href}><strong>{item.title}</strong></a><p>{item.note||item.artist||'Artista não informado'}</p><small>Tom {item.key||'a definir'}</small>
     <div className="appPlanSongActions"><a href={item.audioHref}>Multitrack</a><AsyncAction run={()=>model.markRehearsed(item)} aria-pressed={item.rehearsed} disabled={!plan.preparation.canMark}>{item.rehearsed?'Ensaiei':'Marcar como ensaiada'}</AsyncAction>
      {model.canEdit&&<><button type="button" data-act={'item/'+item.id}>Ajustar</button>{index>0&&<button type="button" data-act={'up/'+item.id} aria-label={'Subir '+item.title}>Subir</button>}{index<plan.songs.length-1&&<button type="button" data-act={'down/'+item.id} aria-label={'Descer '+item.title}>Descer</button>}</>}
     </div>
    </div>
   </li>)}</ol>
   {!plan.songs.length&&<Empty title="Repertório em aberto" detail="Adicione a primeira música para começar a sequência.">{model.canEdit&&<button type="button" className="appPrimary primary" data-act="addItem">Escolher música</button>}</Empty>}
  </section>
  {plan.songs.length>0&&<section className="appPreparation"><span>Preparação do repertório</span><progress value={plan.preparation.percent} max="100" aria-label="Preparação do repertório"/><p>{plan.preparation.done} de {plan.preparation.expected} marcações de ensaio</p></section>}
  <section className="appSection"><div className="appSectionHead"><h2>Escala</h2>{model.canEdit&&<button type="button" data-act="assign">Escalar equipe</button>}</div>
   <div className="appList">{plan.people.length?plan.people.map(person=><div className="appSimpleRow" key={person.id}><span><strong>{person.name}</strong><small>{person.role||'Integrante'}</small></span></div>):<Empty title="Equipe ainda não escalada"/>}</div>
   {model.needs.filter(item=>item.planId===plan.id).map(item=><RequestCard item={item} model={model} key={item.id}/>)}
  </section>
  {plan.notes&&<section className="appSection"><h2>Orientações</h2><p className="appNotes">{plan.notes}</p></section>}
  {model.session?.online&&<Conversation model={model} title="Conversa do encontro"/>}
  <details className="appMoreOptions"><summary>Impressão, arquivos e outras opções</summary><div className="appButtonRow">
   {plan.songs.length>0&&<><a className="button" href={'#medley-palco/'+plan.id}>Palco da banda</a><button type="button" data-act="printPlan">Imprimir cifras</button></>}<button type="button" data-act="printGuide">Imprimir roteiro</button>
   {model.canEdit&&<button type="button" onClick={model.suggestTeam}>Sugerir equipe</button>}
   <Slot mount={model.mountPlanTools}/>{model.canEdit&&<button type="button" className="danger" data-act="delPlan">Excluir programação</button>}
  </div></details>
 </>;
}
function Conversation({model,title='Conversa da banda'}) {
 const [message,setMessage]=useState('');
 const [sending,setSending]=useState(false);
 const [error,setError]=useState('');
 return <section className="appSection"><h2>{title}</h2><div className="appMessages">{model.messages.map(item=><article key={item.id}><strong>{item.author}</strong><p>{item.text}</p></article>)}</div>
  {!model.messages.length&&<p className="appMuted">Envie a primeira mensagem para sua banda.</p>}
  <form className="appMessageForm" onSubmit={async event=>{
   event.preventDefault();if(!message.trim()||sending)return;setSending(true);setError('');
   try{await model.sendMessage(message.trim())}catch(error){setError(error.message)}finally{setSending(false)}
  }}>
   <label>Mensagem<textarea required maxLength="5000" value={message} onChange={event=>setMessage(event.target.value)}/></label>
   <button className="appPrimary primary" type="submit" disabled={sending} aria-busy={sending}>Enviar</button><span role="alert" className="appError">{error}</span>
  </form>
 </section>;
}
function Band({model}) {
 const [date,setDate]=useState('');
 const [note,setNote]=useState('');
 return <>
  <Header title={model.bandName||'Banda e equipe'} detail={model.session?'Sua escala e as conversas do ministério.':'Reúna sua equipe e compartilhe os repertórios.'}>
   {model.canEdit&&<button type="button" className="appPrimary primary" data-act="newPerson"><Icon name="plus"/>Integrante</button>}
  </Header>
  {!model.session&&<section className="appBandAccess"><h2>Sua banda online</h2><p>Entre para confirmar escalas e combinar substituições.</p><div className="appButtonRow">{['Entrar','Usar convite','Criar banda'].map(label=><button type="button" onClick={()=>model.accessBand(label)} key={label}>{label}</button>)}</div></section>}
  {model.session?.invite&&<details className="appMoreOptions"><summary>Convidar integrantes</summary><p>Código de convite</p><code>{model.session.invite}</code></details>}
  {model.session?.leader&&model.session.online&&<section className="appBandAccess"><h2>Músicas da igreja</h2><p>Os músicos abrem as cifras pelo link, sem conta.</p><AsyncAction run={model.shareChurch}>Link das músicas sem login</AsyncAction></section>}
  {model.session&&!model.session.online&&<p className="appOffline" role="status">Você está usando o repertório offline. Conecte-se para atualizar a escala e as conversas.</p>}
  {model.needs.length>0&&<section className="appSection"><div className="appSectionHead"><h2>Minha escala</h2><AsyncAction run={model.refresh}>Atualizar</AsyncAction></div>
   {model.needs.map(item=>item.kind==='own'&&item.status!=='pending'?<article className="appResponseRow" key={item.id}><strong>{item.title}</strong><p>{item.date}</p><span>{item.status==='confirmed'?'Presença confirmada':item.status==='swap'?'Substituição solicitada':'Você avisou que não pode'}</span><div className="appButtonRow">{[['confirmed','Confirmar'],['declined','Não posso'],['swap','Pedir substituição']].filter(([status])=>status!==item.status).map(([status,label])=><AsyncAction key={status} run={()=>model.respond(item,status)}>{label}</AsyncAction>)}</div></article>:<RequestCard item={item} model={model} key={item.id}/>)}
  </section>}
  <section className="appSection"><div className="appSectionHead"><h2>Integrantes</h2><span>{model.people.length}</span></div><div className="appList">
   {model.people.map(person=><div className="appSimpleRow" key={person.id}><span className="appPersonAvatar">{person.name.slice(0,1)}</span><span><strong>{person.name}</strong><small>{person.role||'Função em aberto'}</small></span>{model.canEdit&&<button type="button" onClick={()=>model.editPerson(person)}>Editar</button>}</div>)}
   {!model.people.length&&<Empty title="Sua equipe aparece aqui" detail="Adicione os músicos e vocalistas do ministério."/>}
  </div></section>
  {model.session?.online&&<>
   <Conversation model={model}/>
   <details className="appMoreOptions"><summary>Informar indisponibilidade</summary>
    <label>Data<input type="date" required value={date} onChange={event=>setDate(event.target.value)}/></label><label>Observação<input maxLength="500" value={note} onChange={event=>setNote(event.target.value)}/></label>
    <AsyncAction run={()=>model.availability(date,note)} disabled={!date}>Salvar indisponibilidade</AsyncAction>
   </details>
  </>}
 </>;
}
function Settings({model}) {
 const [dark,setDark]=useState(model.dark);
 return <>
  <Header title="Ajustes" detail="Deixe o Louvor pronto para o seu ensaio."/>
  <section className="appSettingsList">
   <div className="appSettingRow appAppearanceRow"><span><strong>Aparência</strong><small>{dark?'Tema escuro':'Tema claro'}</small></span><div className="appThemeChoice" role="group" aria-label="Tema da aparência">{[false,true].map(value=><button key={String(value)} type="button" aria-pressed={dark===value} onClick={()=>{if(dark!==value){model.changeTheme();setDark(model.dark)}}}>{value?'Escuro':'Claro'}</button>)}</div></div>
   <div className="appSettingRow"><span><strong>Backup e restauração</strong><small>Guarde uma cópia das cifras e dos repertórios.</small></span><button type="button" onClick={model.backups}>Abrir</button></div>
   <div className="appSettingRow"><span><strong>Estúdio multitrack</strong><small>Organize suas faixas e os sons de guia.</small></span><a className="button" href="#estudio">Abrir</a></div>
   <div className="appSettingRow"><span><strong>Imprimir cifras</strong><small>Prepare as folhas do repertório.</small></span><a className="button" href="#imprimir">Abrir</a></div>
   <div className="appSettingRow"><span><strong>Ajuda</strong><small>Como importar, ensaiar e organizar sua banda.</small></span><a className="button" href="#ajuda">Abrir</a></div>
  </section>
  <Slot className="appButtonRow" mount={model.mountSettingsTools}/>
  {model.session&&<button type="button" className="appLogout" onClick={model.logout}>Sair da conta</button>}
 </>;
}
export default function AppPage({model}) {
 let content;
 if(model.page==='home')content=<Home model={model}/>;
 else if(['catalog','library','favorites'].includes(model.page))content=<Catalog model={model}/>;
 else if(model.page==='plans')content=<PlanList model={model}/>;
 else if(model.page==='plan')content=<Plan model={model}/>;
 else if(model.page==='team')content=<Band model={model}/>;
 else if(model.page==='settings')content=<Settings model={model}/>;
 else content=<Empty title="Tela indisponível"><a className="button" href="#inicio">Voltar ao início</a></Empty>;
 return <div className={'appPage appPage-'+model.page}>{content}</div>;
}
