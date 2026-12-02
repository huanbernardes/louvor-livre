const clubOrigin='https://www.cifraclub.com.br';
const clubViews={main:'Principal',guitar:'Guitarra',bass:'Baixo',simple:'Simplificada'};
function clubAddress(input){
  let url;
  try{url=new URL(input)}catch{return null}
  if(!['http:','https:'].includes(url.protocol)||!['www.cifraclub.com.br','cifraclub.com.br','www.cifraclub.com','cifraclub.com'].includes(url.hostname)||url.port||url.username||url.password)return null;
  const parts=url.pathname.split('/').filter(Boolean);
  if(parts.length<2||parts.length>4||!parts.slice(0,2).every(p=>/^[\w-]+$/.test(p))||parts.slice(2).some(p=>!/^([\w-]+)(\.html)?$/.test(p)))return null;
  const [artist,title,...sub]=parts,base='/'+artist+'/'+title+'/';
  const suffix=sub.join('/');
  const address=clubOrigin+base+suffix+(suffix&&!suffix.endsWith('.html')?'/':'');
  const pretty=slug=>slug.split(/[-_]+/).filter(Boolean).map((word,i)=>i&&['de','do','da','dos','das','e'].includes(word)?word:word[0].toLocaleUpperCase('pt-BR')+word.slice(1)).join(' ');
  return {base,address,artist:pretty(artist),title:pretty(title),view:sub[0]==='tabs-baixo'?'bass':suffix==='simplificada.html'?'simple':/guitarra|guitarpro|tabspro/.test(suffix)?'guitar':'main'};
}
function clubUrl(song,view){
  return song.clubLinks?.[view] || clubOrigin+song.path+({main:'',simple:'simplificada.html',guitar:'',bass:'tabs-baixo/'}[view]);
}
function hasChart(song){return Boolean(song.versions[song.version]?.pre.trim())}
function clubPanel(song,mount,followVersion=false){
  if(!song.path){mount.remove();return}
  let current=(followVersion?song.clubView:song.version)||'main';
  mount.innerHTML='<div class="panelhead"><h2>Cifra Club</h2></div><div class="clubBody"><div class="clubChoices" role="group" aria-label="Versão no Cifra Club"></div><p class="clubHint"></p><a class="button clubExternal" target="_blank" rel="noopener noreferrer">Abrir no Cifra Club ↗</a><button type="button" class="saveClubChart">Adicionar cifra local desta versão</button><details class="clubPreview"><summary>Ver a página aqui</summary><p>Se a página não aparecer, use “Abrir no Cifra Club”.</p></details></div>';
  const options=mount.querySelector('.clubChoices'),preview=mount.querySelector('.clubPreview'),hint=mount.querySelector('.clubHint'),outside=mount.querySelector('.clubExternal');
  function draw(){
    const url=clubUrl(song,current);
    for(const button of options.children)button.setAttribute('aria-pressed',String(button.value===current));
    outside.href=url;
    const save=mount.querySelector('.saveClubChart');
    save.textContent=song.versions[current]?.pre.trim()?'Editar cifra local · '+clubViews[current]:'Adicionar cifra local · '+clubViews[current];
    save.onclick=()=>editSong(music(song.id),current);
    hint.textContent=current==='guitar'&&!song.clubLinks?.guitar?'Violão e guitarra usam a cifra principal. Em Editar música, você pode vincular uma versão própria de guitarra.':current==='bass'||current==='simple'?'A disponibilidade desta versão depende da música no Cifra Club.':'Página da música no Cifra Club.';
    let frame=preview.querySelector('iframe');
    if(!preview.open){frame?.remove();return}
    if(!frame){frame=document.createElement('iframe');frame.className='clubFrame';frame.referrerPolicy='strict-origin-when-cross-origin';preview.append(frame)}
    frame.title=song.title+' · '+clubViews[current]+' no Cifra Club';
    if(frame.getAttribute('src')!==url)frame.src=url;
  }
  for(const [key,label] of Object.entries(clubViews)){
    const button=node('button',label);button.type='button';button.value=key;
    button.onclick=async()=>{
      if(current===key&&(!followVersion||song.version===key))return;
      if(!followVersion){current=key;draw();return}
      if(!await commit(n=>{
        const item=n.songs.find(s=>s.id===song.id);
        item.clubView=key;
        if(item.version!==key){
          const previous=item.versions[item.version];
          item.versions[key]??={key:'',pre:''};
          const next=item.versions[key];
          if(next.key!==previous.key)item.target=next.key;
          item.version=key;
        }
      },()=>mount.isConnected))return;
      const wasOpen=preview.open;render();const panel=main.querySelector('.clubPreview');if(panel&&wasOpen)panel.open=true;
    };
    options.append(button);
  }
  preview.addEventListener('toggle',draw);preview.open=!hasChart(song);draw();
}
// Só lê o arquivo escolhido no aparelho. O HTML fica em um template inerte.
async function readChartFile(file){
  if(file.size>16*1024*1024)throw Error('Escolha um arquivo de até 16 MB.');
  const text=await file.text();
  if(/\.txt$/i.test(file.name))return text.replace(/\r\n?/g,'\n');
  const template=document.createElement('template');template.innerHTML=text;
  const pre=template.content.querySelector('.cifra_cnt pre, article pre, pre');
  if(!pre)throw Error('Não encontrei o bloco de cifra nesse HTML. Selecione a página da música salva ou um arquivo TXT.');
  const clean=pre.cloneNode(true);
  clean.querySelectorAll('script,style,template').forEach(n=>n.remove());
  clean.querySelectorAll('br').forEach(n=>n.replaceWith('\n'));
  return clean.textContent.replace(/\u00a0/g,' ').replace(/\r\n?/g,'\n');
}
