function field(label,name,value='',extra=''){return `<label>${label}<input name="${name}" value="${esc(value)}" ${extra}></label>`}
function area(label,name,value,max,rows=4){return `<label>${label}<textarea name="${name}" rows="${rows}" maxlength="${max}">${esc(value)}</textarea></label>`}
function picker(label,name,options){return `<label>${label}<select name="${name}">${options}</select></label>`}
function form(title,fields,onSave,submit='Salvar',extras=''){
 modal(title,`<form id="entry">${fields}<div class="formfoot">${extras}<button type="button" data-act="close">Cancelar</button><button class="primary">${esc(submit)}</button></div><p class="error" id="formError" role="alert"></p></form>`);
 const el=$('entry');el.onsubmit=async e=>{e.preventDefault();if(!el.reportValidity())return;const b=el.querySelector('button.primary');b.disabled=true;try{await onSave(Object.fromEntries(new FormData(el)),el)}catch(err){if($('formError'))$('formError').textContent=err.message;else notice(err.message)}finally{b.disabled=false}};
 return el;
}
function saveContext(){const entry=dialog.open?$('entry'):null;return ()=>!entry||(entry.isConnected&&dialog.open&&$('entry')===entry)}
async function finish(change,url,msg='Alterações salvas.'){const active=saveContext();if(!await commit(change,active))return false;if(!active())return false;dialog.close();if(url&&location.hash!=='#'+url)location.hash=url;else render();notice(msg);return true}
function requiredText(v,label){const t=v.trim();if(!t)throw Error('Preencha '+label+'.');return t}
function youtubeId(raw){
 if(!raw)return '';
 try{
   const url=new URL(raw),host=url.hostname.toLowerCase();
   if(!['http:','https:'].includes(url.protocol))return '';
   const id=host==='youtu.be'?url.pathname.slice(1):['youtube.com','www.youtube.com','m.youtube.com','music.youtube.com'].includes(host)?(url.pathname==='/watch'?url.searchParams.get('v'):url.pathname.match(/^\/(?:shorts|embed|live)\/([\w-]+)\/?$/)?.[1]):'';
   return /^[\w-]{11}$/.test(id||'')?id:'';
 }catch{return ''}
}
function editSong(s,localVersion=s?.version,mergeDraft=null){
 if(!bandSession&&(churchUploadsAvailable||typeof cultSongSync!=='undefined'&&location.protocol!=='file:'))return openChurchEditor(s?.id);
 let cover=s?.cover||'',coverBusy=false,coverSequence=0;
 const d=s?.versions[localVersion],raw=d?parse(d).join('\n').replace(/[\x01\x02]/g,''):'';
 const startingView=(localVersion&&localVersion!==s?.version?localVersion:s?.clubView)||'main',startingLink=s?.path?clubUrl(s,startingView):'';
 const el=form(s?'Editar música':'Nova música',
 field('Link da música no Cifra Club','club',startingLink,'type="url" maxlength="2000" placeholder="https://www.cifraclub.com.br/artista/musica/"')+
 picker('Associar o link à versão','clubView',Object.entries(clubViews).map(([v,label])=>opt(v,label,startingView)).join(''))+
 field('Título','title',s?.title,'required maxlength="250"')+
 `<div class="twocol">${field('Artista','artist',s?.artist,'maxlength="250"')}${field('Momento do culto','tag',s?.tag,'maxlength="100" placeholder="Ex.: Abertura"')}</div>
 <div class="twocol">${picker('Tom original','key',selectKeys(d?.key||'',true))}${field('BPM','bpm',s?.bpm||'','type="number" min="1" max="400" step="1" placeholder="Ex.: 72"')}</div>`+
 area('Letra e cifra','chart',raw,680000,9)+'<small class="chartHint">Cole os acordes na linha acima da letra, mantendo os espaços entre eles.</small>'+
 '<details><summary>Carregar cifra de um arquivo</summary><label>Arquivo TXT ou página HTML salva da música<input type="file" id="chartFile" accept=".txt,.html,.htm"></label><small>Use uma área de cifra vazia para carregar o arquivo e preparar a impressão A4.</small></details>'+
 field('Link do YouTube (opcional)','youtube',s?.youtube,'type="url" maxlength="2000" placeholder="https://…"')+
 '<details class="coverEditor"><summary>Capa da música</summary><label>Imagem JPG, PNG ou WebP<input id="coverFile" type="file" accept="image/jpeg,image/png,image/webp"></label><div id="coverPreview">'+(cover?'<img src="'+esc(cover)+'" alt="Capa atual">':'')+'</div><button id="removeCover" type="button">Remover capa</button></details>',
 async f=>{
  if(coverBusy)throw Error('Aguarde a preparação da capa.');
  const title=requiredText(f.title,'o título'),id=s?.id||uid(),v=localVersion||(f.club.trim()?f.clubView:'main'),key=f.key;
  const club=f.club.trim()?clubAddress(f.club.trim()):null;
  if(f.club.trim()&&!club)throw Error('Use o endereço de uma música no Cifra Club, com artista e título no link.');
  if(!club&&!f.chart.trim()&&!s?.studio?.package)throw Error('Cole o link do Cifra Club ou adicione uma cifra.');
  if(f.youtube&&!youtubeId(f.youtube.trim()))throw Error('Use o link de um vídeo do YouTube.');
  const duplicate=duplicateSong(db.songs,{id:s?.id,title,artist:f.artist.trim()});
  if(duplicate){el.querySelector('.churchDuplicateChoice')?.remove();const warning=node('section','','churchDuplicateChoice'),merge=node('button','Editar / mesclar com a existente');merge.type='button';warning.append(node('p','Já existe: '+duplicate.title+' · '+duplicate.artist),merge);merge.onclick=()=>editSong(duplicate,localVersion||duplicate.version,{chart:f.chart,key});el.querySelector('.formfoot').before(warning);throw Error('Música já cadastrada. Abra a existente para reunir as versões.');}
  const pre=editor.value(),selectedCopies=copyChoices();if(s)await preserveSetlistCopies(setlistSnapshot(s));let snapshot;
  const saved=await finish(n=>{
   const x=n.songs.find(a=>a.id===id)||{id,path:'',version:v,versions:{}};
   Object.assign(x,{title,artist:f.artist.trim(),tag:f.tag.trim(),bpm:f.bpm?Number(f.bpm):null,youtube:f.youtube.trim(),cover,target:(d&&s.version===v&&d.key===key?s.target:soundingSongKey(key,s?.capo||0))||'',capo:key?(s?.capo||0):0,version:v});
   if(club){
     const links=x.path===club.base?{...x.clubLinks}:{};
     if(f.club!==startingLink||startingView!==f.clubView||!s?.path)links[f.clubView]=club.address;
     x.path=club.base;x.clubView=f.clubView;x.clubLinks=links;
   }else{x.path='';delete x.clubView;delete x.clubLinks}
   x.versions[v]={...d,key,unknown:!key,pre};if(!s)n.songs.unshift(x);snapshot=setlistSnapshot(x);
  },'musicas/'+id,'Música salva na biblioteca.');if(saved&&snapshot)await updateSetlistCopies(snapshot,selectedCopies);
 });
 el.classList.add('localSongEditor');el.elements.chart.setAttribute('autocapitalize','off');el.elements.chart.setAttribute('autocorrect','off');
 const editor=chartEditor(el.elements.chart,d),copyChoices=mountSetlistCopyChoices(el,s?.id);
 if(mergeDraft){const warning=node('section','','churchDuplicateChoice'),apply=node('button','Usar nova cifra nesta versão');apply.type='button';warning.append(node('p','Confira a versão antes de mesclar. As outras versões e os áudios são preservados.'),apply);apply.onclick=()=>{el.elements.chart.value=mergeDraft.chart;el.elements.chart.dispatchEvent(new Event('input',{bubbles:true}));el.elements.key.value=mergeDraft.key;notice('Confira a cifra e salve para concluir a mesclagem.')};el.elements.chart.closest('label').before(warning);}

 $('removeCover').onclick=()=>{coverSequence++;coverBusy=false;cover='';$('coverPreview').replaceChildren();$('coverFile').value=''};
 $('coverFile').onchange=async e=>{const file=e.target.files[0],sequence=++coverSequence;if(!file)return;coverBusy=true;try{if(file.size>10*1024*1024)throw Error('Use uma imagem com até 10 MB.');const image=await createImageBitmap(file);if(!el.isConnected||sequence!==coverSequence){image.close();return}const canvas=document.createElement('canvas');canvas.width=canvas.height=256;const size=Math.min(image.width,image.height);canvas.getContext('2d').drawImage(image,(image.width-size)/2,(image.height-size)/2,size,size,0,0,256,256);image.close();const result=canvas.toDataURL('image/webp',.8);if(result.length>180000)throw Error('Esta imagem não pôde ser reduzida. Escolha outra.');cover=result;$('coverPreview').innerHTML='<img src="'+esc(cover)+'" alt="Prévia da capa">'}catch(err){if(el.isConnected&&sequence===coverSequence)$('formError').textContent=err.message||'Não foi possível abrir a imagem.'}finally{if(sequence===coverSequence)coverBusy=false}};
 const fields=el.elements;let lastTitle='',lastArtist='';
 function updateLink(){
   const club=clubAddress(fields.club.value.trim());
   fields.clubView.closest('label').hidden=!fields.club.value.trim();
   if(!club)return;
   if(!fields.title.value||fields.title.value===lastTitle){fields.title.value=club.title;lastTitle=club.title}
   if(!fields.artist.value||fields.artist.value===lastArtist){fields.artist.value=club.artist;lastArtist=club.artist}
   if(fields.club.value!==startingLink)fields.clubView.value=club.view;
 }
 fields.club.addEventListener('input',updateLink);fields.clubView.closest('label').hidden=!startingLink;
 $('chartFile').onchange=async e=>{
   const input=e.currentTarget,file=input.files[0];if(!file)return;
   try{
     if(fields.chart.value.trim())throw Error('A cifra já tem conteúdo. Esvazie o campo antes de carregar outro arquivo.');
     const text=await readChartFile(file);
     if(!text.trim()||text.length>680000)throw Error('Escolha uma cifra com texto, de até 680 mil caracteres.');
     if(!el.isConnected||fields.chart.value.trim())return;
     fields.chart.value=text;fields.chart.dispatchEvent(new Event('input'));$('formError').textContent='Arquivo carregado. Confira a cifra e salve a música.';
   }catch(err){if(el.isConnected)$('formError').textContent=err.message}finally{input.value=''}
 };
}
function editPlan(p){
 form(p?'Editar programação':'Criar programação',field('Nome do encontro','title',p?.title,'required maxlength="200" placeholder="Ex.: Culto de domingo"')+picker('Tipo','type',['Culto','Ensaio'].map(v=>opt(v,v,p?.type)).join(''))+`<div class="twocol">${field('Data','date',p?.date||nowDate(),'type="date" required')}${field('Horário','time',p?.time||'19:00','type="time" required')}</div>`+area('Orientações para a equipe','notes',p?.notes||'',5000),f=>{const id=p?.id||uid(),title=requiredText(f.title,'o nome do encontro');return finish(n=>{const x=n.plans.find(x=>x.id===id)||{id,items:[],team:[]};Object.assign(x,{...f,title});if(!p)n.plans.push(x)},'cultos/'+id)});
}
function editPerson(id){
 const p=db.people.find(x=>x.id===id);form(p?'Editar integrante':'Novo integrante',field('Nome','name',p?.name,'required maxlength="160"')+field('Função ou instrumento','role',p?.role,'maxlength="120" placeholder="Ex.: Voz e violão"'),f=>{const name=requiredText(f.name,'o nome do integrante');return finish(n=>{const x=n.people.find(x=>x.id===id);if(x)Object.assign(x,{name,role:f.role.trim()});else n.people.push({id:uid(),name,role:f.role.trim()})})},'Salvar',p?btn('Excluir','delPerson/'+id,'danger'):'');
}
function editItem(p,item){
 if(!item&&db.songs.length){modal('Adicionar música ao repertório','<section id="planSongPicker"></section><button type="button" data-act="close">Fechar</button>');const host=$('planSongPicker'),input=mountSongPicker(host,db.songs,async song=>{await finish(next=>{const plan=next.plans.find(x=>x.id===p.id);if(!plan)throw Error('Repertório indisponível.');if(plan.items.length>=200)throw Error('Use até 200 músicas por repertório.');plan.items.push({id:uid(),songId:song.id,version:song.version,key:song.target||'',note:''})},undefined,'Música adicionada ao repertório.')});input.focus();return;}
 if(!db.songs.length){modal('Adicionar ao repertório',empty('Cadastre uma música primeiro')+btn('Nova música','newSong','primary'));return}
 const s=item?music(item.songId):db.songs[0];
 const el=form(item?'Ajustar música':'Adicionar ao repertório',picker('Música','songId',db.songs.map(x=>opt(x.id,x.title+' · '+x.artist,s.id)).join(''))+picker('Versão','version','')+picker('Tom neste encontro','key','')+area('Orientação para esta música','note',item?.note||'',500,3),
 f=>finish(n=>{const items=n.plans.find(x=>x.id===p.id).items;const entry={id:item?.id||uid(),...f,key:f.key||''};if(item)items[items.findIndex(i=>i.id===item.id)]=entry;else items.push(entry)}),item?'Salvar':'Adicionar',item?btn('Retirar do repertório','removeItem/'+item.id,'danger'):'');
 const {songId,version,key}=el.elements;
 function versions(selected){const x=music(songId.value);if(!x){version.innerHTML='';key.innerHTML='';key.disabled=true;return}version.innerHTML=Object.keys(x.versions).map(v=>opt(v,clubViews[v],selected||x.version)).join('');key.innerHTML=targetKeys(x.versions[version.value].key,x.target);key.disabled=!x.versions[version.value].key}
 versions(item?.version);key.value=item?.key??s.target;
 songId.onchange=()=>versions();version.onchange=()=>{const d=music(songId.value).versions[version.value];key.innerHTML=targetKeys(d.key,d.key);key.disabled=!d.key};
 mountSongSearch(songId,db.songs,{required:true});versions(item?.version);key.value=item?.key??s.target;
}
function assign(p){
 if(!db.people.length){modal('Escalar equipe',empty('Cadastre os integrantes da equipe primeiro.')+link('Abrir equipe','equipe','button primary'));return}
 form('Escalar equipe',db.people.map(x=>`<label class="check"><input type="checkbox" name="member" value="${x.id}" ${p.team.includes(x.id)?'checked':''}><span>${esc(x.name)}<small>${esc(x.role)}</small></span></label>`).join(''),(f,el)=>finish(n=>n.plans.find(x=>x.id===p.id).team=new FormData(el).getAll('member')));
}
function confirmAction(title,description,action,label='Excluir',presentation=''){form(title,`<p class="${esc(presentation)}">${esc(description)}</p>`,action,label)}
function backups(){
 const failed=storageFault,expected=stored;
 modal('Backup e restauração',`<p>${failed?'Não foi possível carregar os dados locais. O conteúdo original foi preservado. Baixe uma cópia de emergência antes de restaurar um backup válido. Nenhum exemplo será exportado como dado recuperado.':'Os dados ficam neste navegador. O backup inclui cifras, programações, orientações e equipe.'}</p><div class="backupbox">${btn(failed?'Baixar original (emergência)':'Baixar backup','export','primary','backup')}${failed?'<p class="backupHint">1. Guarde a cópia de emergência (.txt). Ela preserva o conteúdo original para análise; não é um backup pronto para restaurar.</p>':''}<label>${failed?'2. Escolha um backup válido (.json)':'Restaurar arquivo de backup'}<input id="restore" type="file" accept=".json,application/json"></label><p class="backupHint">Escolher o arquivo abre uma confirmação. Confira o resumo antes de substituir os dados deste navegador.</p></div><p id="restoreError" role="alert"></p>`);
 const input=$('restore'),error=$('restoreError');let selection=0;
 input.onchange=async e=>{
  const current=++selection;
  try{
   const f=e.target.files[0];if(!f)return;checkBackupSize(f.size);
   const imported=validate(JSON.parse(await f.text()));
   if(current!==selection||!input.isConnected||!dialog.open)return;
   confirmAction('Restaurar backup?',`O arquivo contém ${imported.songs.length} música(s), ${imported.plans.length} programação(ões) e ${imported.people.length} integrante(s). ${failed?'Confirmar substitui o conteúdo original preservado deste navegador, mesmo que esteja inválido. Exporte o original antes de continuar.':'Restaurar substitui os dados deste navegador.'} Cancelar mantém o original.`,async()=>{
    const active=saveContext();
    if(!await restoreBackup(imported,expected,active)||!active())return;
    dialog.close();if(location.hash!=='#inicio')location.hash='inicio';else render();notice('Backup restaurado.');
   },'Confirmar substituição','backupConfirmation');
  }catch(err){if(current===selection&&error.isConnected&&dialog.open)error.textContent=err instanceof SyntaxError?'O arquivo não é um backup JSON válido.':err.message}
 };
}
function download(){
 if(storageFault&&(!storageRead||typeof stored!=='string')){notice('Não foi possível obter o conteúdo original para exportar. Nenhum dado de exemplo foi exportado.');return}
 let emergency=storageFault;
 let file=new Blob([emergency?stored:JSON.stringify(db)],{type:emergency?'text/plain;charset=utf-8':'application/json'});
 if(!emergency){
   try{checkBackupSize(file.size)}catch(err){
     emergency=true;
     file=new Blob([stored],{type:'text/plain;charset=utf-8'});
     notice(err.message+' A cópia de emergência contém o original completo em texto.');
   }
 }
 const url=URL.createObjectURL(file);
 const a=document.createElement('a');a.href=url;a.download='Louvor-'+(emergency?'original-emergencia-':'')+nowDate()+(emergency?'.txt':'.json');a.click();setTimeout(()=>URL.revokeObjectURL(url),5000);
}
function action(name){
 const [a,arg]=name.split('/'),[,id]=query(),p=plan(id),s=music(id);
 switch(a){
 case 'close':dialog.close();break;case 'newSong':editSong();break;case 'editSong':editSong(s);break;
 case 'newPlan':editPlan();break;case 'editPlan':editPlan(p);break;case 'newPerson':case 'person':editPerson(arg);break;
 case 'assign':assign(p);break;case 'addItem':editItem(p);break;case 'item':editItem(p,p.items.find(i=>i.id===arg));break;
 case 'up':case 'down':finish(n=>{const items=n.plans.find(x=>x.id===id).items,i=items.findIndex(x=>x.id===arg),j=i+(a==='up'?-1:1);if(j>=0&&j<items.length)[items[i],items[j]]=[items[j],items[i]]});break;
 case 'removeItem':finish(n=>{const x=n.plans.find(x=>x.id===id);x.items=x.items.filter(i=>i.id!==arg)});break;
 case 'delSong':confirmAction('Excluir música?',`“${s.title}” será removida da biblioteca, dos repertórios e dos medleys em que aparece.`,()=>finish(n=>{n.songs=n.songs.filter(x=>x.id!==id);n.plans.forEach(p=>{
 p.items=p.items.filter(i=>i.songId!==id);
 if(p.medley?.entries.some(entry=>entry.songId===id)){p.medley.entries=p.medley.entries.filter(entry=>entry.songId!==id);p.medley.revision++}
})},'musicas','Música excluída.'));break;
 case 'delPlan':confirmAction('Excluir programação?',`Excluir “${p.title}” e sua escala? As músicas ficam na biblioteca.`,()=>finish(n=>n.plans=n.plans.filter(x=>x.id!==id),'cultos','Programação excluída.'));break;
 case 'delPerson':confirmAction('Excluir integrante?','O integrante também será retirado das escalas.',()=>finish(n=>{n.people=n.people.filter(x=>x.id!==arg);n.plans.forEach(p=>p.team=p.team.filter(i=>i!==arg))},'equipe','Integrante excluído.'));break;
 case 'playPlan':case 'playSong':location.hash='palco/'+id+'/0';break;
 case 'printSong':printOptions([practiceSong(s)]);break;case 'printLib':printOptions(db.songs);break;case 'printPlan':printOptions(p.items.map(forItem),p);break;
 case 'printGuide':printGuide(p);break;case 'export':download();break;
 }
}
document.addEventListener('click',e=>{const b=e.target.closest('[data-act]');if(b)action(b.dataset.act)});
$('newSong').onclick=()=>editSong();$('backup').onclick=backups;
