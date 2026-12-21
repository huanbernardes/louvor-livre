function mountReaderStage(host){
 let stopped=false,timer,scrollTimer,room=null,leading=false,last=-1,inflight=false;
 const create=node('button','Conduzir rolagem'),input=node('input'),join=node('button','Acompanhar'),leave=node('button','Desconectar'),status=node('p'),share=node('input'),label=node('label','Código ou link da sala');
 input.type='text';input.autocomplete='off';input.setAttribute('aria-label','Código ou link da sala');label.append(input);share.readOnly=true;share.setAttribute('aria-label','Link para os músicos');share.hidden=true;leave.hidden=true;host.append(node('h3','Rolagem da banda'),node('p','Um músico conduz. Os demais abrem o link para acompanhar a mesma cifra. A sala dura 24 horas e exige conexão.'),create,label,join,share,leave,status);
 const rows=()=>[...document.querySelectorAll('#score .phrase')].filter(r=>!r.querySelector('.phrase')&&r.textContent.trim());
 async function call(path,method='GET',data){const response=await fetch('/api/band/reader-stage'+path,{method,headers:{'content-type':'application/json',...(leading&&room?{'x-reader-control':room.control}:{})},body:data?JSON.stringify(data):undefined});const result=await response.json();if(!response.ok)throw Error(result.error||'Conexão indisponível.');return result}
 function disconnect(){clearTimeout(timer);clearTimeout(scrollTimer);window.removeEventListener('scroll',onScroll);room=null;leading=false;last=-1;create.disabled=false;join.disabled=false;leave.hidden=true;share.hidden=true;status.textContent='Desconectado.'}
 async function send(){
  if(stopped||!leading||!room)return;
  const list=rows();if(!list.length)return;const target=innerHeight*.4;let index=0,distance=Infinity;
  list.forEach((r,i)=>{const d=Math.abs(r.getBoundingClientRect().top-target);if(d<distance){distance=d;index=i}});
  if(last===index||inflight)return;inflight=true;const current=room;
  try{await call('/'+current.id,'PATCH',{line:index});if(room===current)last=index}catch(error){status.textContent=error.message}finally{inflight=false}
 }
 function onScroll(){clearTimeout(scrollTimer);scrollTimer=setTimeout(send,300)}
 async function poll(){
  if(stopped||!room||leading)return;const current=room;
  try{const cue=await call('/'+current.id);if(stopped||room!==current)return;
   const route=location.hash.slice(1);if(cue.route!==route){status.replaceChildren(node('span','Abra a mesma cifra do líder: '));const link=node('a','Abrir cifra','button');const url=new URL(location.href);url.searchParams.set('sala',current.id);url.hash=cue.route;link.href=url.href;link.onclick=()=>location.assign(url.href);status.append(link);}
   else if(cue.revision!==last){const list=rows();if(list.length){list[Math.min(cue.line,list.length-1)]?.scrollIntoView({block:'center'});last=cue.revision;status.textContent='Acompanhando o líder.'}}
  }catch(error){if(!stopped&&room===current){disconnect();status.textContent=error.message}return}
  if(!stopped&&room===current)timer=setTimeout(poll,900);
 }
 create.onclick=async()=>{create.disabled=true;try{const result=await call('','POST',{route:location.hash.slice(1)});if(stopped)return;disconnect();room=result;leading=true;create.disabled=true;join.disabled=true;leave.hidden=false;const url=new URL(location.href);url.searchParams.set('sala',room.id);share.value=url.href;share.hidden=false;share.onclick=()=>share.select();status.textContent='Conduzindo. Copie o link acima para a banda.';window.addEventListener('scroll',onScroll,{passive:true});void send()}catch(error){status.textContent=error.message;create.disabled=false}};
 join.onclick=async()=>{let id=input.value.trim();try{if(id.includes('://'))id=new URL(id).searchParams.get('sala')||''}catch{}if(!/^[a-f0-9]{24}$/.test(id)){status.textContent='Informe o código ou link da sala.';return}disconnect();room={id};create.disabled=true;join.disabled=true;leave.hidden=false;await poll()};
 leave.onclick=()=>{disconnect();const url=new URL(location.href);url.searchParams.delete('sala');history.replaceState(null,'',url.href)};
 const linked=new URL(location.href).searchParams.get('sala');if(linked){input.value=linked;join.click()}
 const hidden=()=>{if(!document.hidden&&room&&!leading){clearTimeout(timer);void poll()}};document.addEventListener('visibilitychange',hidden);
 return ()=>{stopped=true;disconnect();document.removeEventListener('visibilitychange',hidden)};
}
