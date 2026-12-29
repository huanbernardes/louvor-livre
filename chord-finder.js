// Busca de cifra nova por nome ou link do YouTube: confere se a música já está
// no acervo, identifica título/artista pelo vídeo e abre as buscas de referência
// e o cadastro já preenchido. A cifra em si continua sendo conferida e colada
// pela equipe, sem copiar banco de dados de outro site.
function cleanVideoTitle(raw){
 return String(raw||'')
  .replace(/\s*[\[(][^\])]*(oficial|official|ao vivo|live|lyric|letra|clipe|video|áudio|audio)[^\])]*[\])]/gi,'')
  .replace(/\s*[-|]\s*(oficial|official video|ao vivo|live).*$/i,'')
  .trim();
}
function splitArtistTitle(raw){
 const title=cleanVideoTitle(raw);
 const match=/^(.+?)\s+[-–—]\s+(.+)$/.exec(title);
 if(match)return {artist:match[1].trim(),title:match[2].trim()};
 return {artist:'',title};
}
async function chordFinderPage(){
 const page=node('section','','accountPage chordFinder');
 const back=node('a','Voltar à Administração','back');back.href='#admin';
 const input=node('input');input.type='text';input.maxLength=300;
 input.placeholder='Nome da música, artista ou link do YouTube';
 input.setAttribute('aria-label','Nome da música ou link do YouTube');
 const search=node('button','Buscar','primary');search.type='button';
 const status=node('p','Digite o nome da música ou cole o link do vídeo. A gente confere se ela já está no acervo e prepara o cadastro.');
 status.setAttribute('role','status');
 const results=node('div','','chordFinderResults');
 const formRow=node('div','','chordFinderForm');
 formRow.append(input,search);
 page.append(back,node('h1','Buscar cifra nova'),formRow,status,results);
 main.replaceChildren(page);
 if(!canEditShared()){status.textContent='Entre com a conta que administra o acervo para cadastrar músicas.';search.disabled=true;return}
 const run=async()=>{
  const query=input.value.trim();
  if(!query){status.textContent='Digite o nome da música ou cole o link do YouTube.';return}
  search.disabled=true;results.replaceChildren();status.textContent='Buscando…';
  try{
   let artist='',title=query,youtube='';
   if(youtubeId(query)){
    youtube=query;
    const response=await fetch('https://www.youtube.com/oembed?format=json&url='+encodeURIComponent(query));
    if(!response.ok)throw Error('Não consegui ler esse vídeo. Confira o link ou busque pelo nome.');
    const data=await response.json();
    ({artist,title}=splitArtistTitle(data.title));
    if(!artist&&data.author_name)artist=data.author_name.replace(/\s*-\s*Topic$/,'');
   }else if(query.includes(' - ')){
    ({artist,title}=splitArtistTitle(query));
   }
   const catalog=await sharedList('/church/home');
   const songs=catalog.data.songs||[];
   const term=normalizedSongText(title);
   const found=songs.filter(song=>normalizedSongText(song.title).includes(term)||term.includes(normalizedSongText(song.title)));
   status.textContent=found.length
    ?'Já existe no acervo: confira antes de cadastrar de novo.'
    :'Não está no acervo ainda. Abra uma referência, confira a cifra e cadastre já preenchido.';
   for(const song of found.slice(0,5)){
    const row=node('div','','panel chordFinderRow');
    const link=node('a',song.title+(song.artist?' · '+song.artist:''),'button');
    link.href='#musicas/'+song.id;
    row.append(node('span','Já cadastrada'),link);
    results.append(row);
   }
   const queryText=encodeURIComponent((artist?artist+' ':'')+title);
   const actions=node('div','','siteAdminTools');
   for(const [label,url] of [
    ['Buscar no Cifra Club','https://www.cifraclub.com.br/?q='+queryText],
    ['Buscar no Songsterr','https://www.songsterr.com/?pattern='+queryText],
    ['Buscar no YouTube','https://www.youtube.com/results?search_query='+queryText]
   ]){
    const link=node('a',label,'button');link.href=url;link.target='_blank';link.rel='noopener noreferrer';
    actions.append(link);
   }
   const create=node('button','Cadastrar “'+title+'”','primary');create.type='button';
   create.onclick=()=>openChurchEditor(null,{prefill:{title,artist}});
   actions.append(create);
   results.append(actions);
   if(youtube)results.append(node('p','Vídeo identificado: '+title+(artist?' · '+artist:'')+'. Cole o link do YouTube também na ficha da música depois de salvar.'));
  }catch(error){status.textContent=error.message}
  finally{search.disabled=false}
 };
 search.onclick=run;
 input.onkeydown=event=>{if(event.key==='Enter')run()};
}
