function repertoirePerformanceSequence(plan,itemId){
 const entries=plan.items.map((item,index)=>({...item,index,route:'cultos/'+encodeURIComponent(plan.id)+'/musica/'+encodeURIComponent(item.id)})),index=entries.findIndex(item=>item.id===itemId);
 if(index<0)throw Error('Esta música saiu do repertório. Abra a sequência atualizada.');
 return {entries,index,current:entries[index],previous:entries[index-1],next:entries[index+1]};
}
async function navigateRepertoirePerformance(route,session,active){
 if(!route||!active())return false;session?.mixer.pause();
 await Promise.all([...(sharedStudio?.records||[]).map(record=>record.mixQueue),sharedStudio?.outputMix?.mixQueue].filter(Boolean));
 if(!active())return false;location.hash=route;return true;
}
function mountRepertoirePerformance(reader,repertoire){
 const sequence=repertoirePerformanceSequence(repertoire.plan,repertoire.itemId),session=studioSession,generation=studioGeneration,active=()=>generation===studioGeneration;
 const old=[...main.childNodes],root=node('section','','performanceRoot'),header=node('header','','performanceHeader'),back=node('a','← Voltar ao repertório','performanceBack');back.href='#cultos/'+repertoire.plan.id;
 const identity=node('div');identity.append(back,node('h1',repertoire.plan.title),node('p','Cifra e multitrack · '+(sequence.index+1)+' de '+sequence.entries.length));
 const select=node('select');select.setAttribute('aria-label','Música do repertório');for(const item of sequence.entries)select.add(new Option((item.index+1)+'. '+item.title,item.route,false,item.id===repertoire.itemId));header.append(identity,select);
 const layout=node('div','','performanceLayout'),chart=node('div','','performanceChart'),mix=node('aside','','performanceMixer');mix.id='performanceMixer';mix.setAttribute('aria-label','Mixagem da multitrack');mix.hidden=true;
 const mixHeader=node('div','','performanceMixerHeader'),mixTitle=node('h2','Mixagem'),close=node('button','Fechar mixagem');close.type='button';mixHeader.append(mixTitle,close);mix.append(mixHeader,...old);layout.append(chart,mix);
 const dock=node('section','','performanceDock');dock.setAttribute('aria-label','Reprodução do repertório');
 const status=node('p',reader.tracks?.length?'Carregando as faixas…':'Sem multitrack nesta música. Acompanhe a cifra e siga a ordem do repertório.','performanceStatus');status.setAttribute('role','status');
 const toolbar=node('div','','performanceToolbar'),previous=node('button','← Anterior'),next=node('button','Próxima →'),toggle=node('button','Mixagem'),retry=node('button','Recarregar faixas');for(const button of [previous,next,toggle,retry])button.type='button';
 previous.disabled=!sequence.previous;next.disabled=!sequence.next;toggle.setAttribute('aria-controls',mix.id);toggle.setAttribute('aria-expanded','false');
 const transport=mix.querySelector('.transportBar'),time=mix.querySelector('.studioTime'),mixStatus=mix.querySelector('#sharedMixStatus'),error=mix.querySelector('#studioError');
 previous.className='performancePrevious';next.className='performanceNext';toggle.className='performanceToggle';retry.className='performanceRetry';
 const play=transport?.querySelector('#studioPlay'),seek=transport?.querySelector('#studioSeek'),dismiss=node('button','×','performanceDismiss'),restore=node('button','▶ Player','performanceRestore');dismiss.type=restore.type='button';dismiss.setAttribute('aria-label','Recolher player');restore.setAttribute('aria-label','Abrir player');restore.hidden=true;previous.textContent='‹';next.textContent='›';previous.setAttribute('aria-label','Música anterior');next.setAttribute('aria-label','Próxima música');toggle.textContent='☷';toggle.setAttribute('aria-label','Abrir mixagem');
 toolbar.append(previous);if(play)toolbar.append(play);toolbar.append(next);if(time)toolbar.append(time);toolbar.append(toggle,dismiss);dock.append(toolbar);if(seek)dock.append(seek);status.classList.add('visuallyHidden');dock.append(status);if(error)dock.append(error);if(mixStatus)mix.append(mixStatus);dock.append(retry);root.append(restore);
 dismiss.onclick=()=>{dock.hidden=true;restore.hidden=false;session?.mixer.pause();window.dispatchEvent(new Event('resize'))};restore.onclick=()=>{dock.hidden=false;restore.hidden=true;window.dispatchEvent(new Event('resize'))};
 root.append(header,layout,dock);main.replaceChildren(root);main.classList.add('repertoirePerformance');
 function showMix(open){mix.hidden=!open;toggle.setAttribute('aria-expanded',String(open));toggle.setAttribute('aria-label',open?'Ocultar mixagem':'Abrir mixagem');if(open){window.dispatchEvent(new Event('resize'));close.focus();}else toggle.focus({preventScroll:true});}
 toggle.onclick=()=>showMix(mix.hidden);close.onclick=()=>showMix(false);
 mix.addEventListener('keydown',event=>{if(event.key==='Escape'){event.preventDefault();showMix(false);}});
 let navigating=false;
 async function go(route){if(navigating||!route)return;navigating=true;previous.disabled=next.disabled=select.disabled=true;status.textContent='Abrindo a música…';try{await navigateRepertoirePerformance(route,session,active);}catch(e){if(active())(error||status).textContent='Não foi possível trocar de música: '+e.message;}finally{if(active()){navigating=false;previous.disabled=!sequence.previous;next.disabled=!sequence.next;select.disabled=false;select.value=sequence.current.route;}}}
 previous.onclick=()=>go(sequence.previous?.route);next.onclick=()=>go(sequence.next?.route);select.onchange=()=>go(select.value);retry.onclick=()=>render();
 if(session)session.performanceUpdate=()=>{if(!active()||navigating)return;const text=session.loading?(mix.querySelector('#studioLoading span')?.textContent||'Carregando as faixas…'):session.incomplete?'Uma ou mais faixas não carregaram. Use Recarregar faixas para tentar novamente.':session.records.length?(session.mixer.playing?'Reproduzindo':'Pronto para tocar')+' · '+session.records.length+' faixa(s) · mixagem desta música':'Sem multitrack nesta música. Acompanhe a cifra e siga a ordem do repertório.';if(status.textContent!==text)status.textContent=text;retry.hidden=!session.incomplete;toggle.disabled=!session.records.length;if(seek)seek.disabled=!session.records.length;};
 else{status.textContent='Áudio indisponível neste navegador. A cifra e a sequência continuam disponíveis.';toggle.disabled=true;}
 retry.hidden=true;
 mountSongScreen(reader,true,{host:chart,performance:true,churchToken:'home',audioBase:'/api/band/church/home/audio/',back:{href:'#cultos/'+repertoire.plan.id,label:'Voltar ao repertório'},sharedPlan:{plan:repertoire.plan,index:sequence.index}});
}
