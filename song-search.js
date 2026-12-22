function songSearchText(value){return String(value||'').normalize('NFD').replace(/\p{M}/gu,'').toLocaleLowerCase('pt-BR').replace(/[^\p{L}\p{N}]+/gu,' ').trim()}
function songSearchIndex(songs){return songs.map(song=>({song,text:songSearchText(song.title+' '+(song.artist||''))})).sort((a,b)=>a.song.title.localeCompare(b.song.title,'pt-BR',{numeric:true}))}
function songSearchMatches(index,query){const terms=songSearchText(query).split(/\s+/).filter(Boolean);return index.filter(row=>terms.every(term=>row.text.includes(term))).map(row=>row.song)}
function mountSongPicker(host,songs,onAdd){
 const index=songSearchIndex(songs),label=node('label','Adicionar música'),input=node('input'),results=node('div','','songPickerResults'),status=node('p','','songSearchStatus');
 host.classList.add('songPicker');input.type='search';input.placeholder='Digite o título ou artista';input.autocomplete='off';input.setAttribute('aria-label','Pesquisar música por título ou artista');label.append(input);status.setAttribute('role','status');host.append(label,status,results);
 function draw(){const matches=songSearchMatches(index,input.value),visible=matches.slice(0,20);results.replaceChildren();status.textContent=matches.length?matches.length+' músicas encontradas'+(matches.length>20?' · refine a busca.':'.'):'Nenhuma música encontrada no acervo.';for(const song of visible){const row=node('div','','songPickerResult'),identity=node('span'),add=node('button','+ Adicionar');add.type='button';add.setAttribute('aria-label','Adicionar '+song.title+' ao repertório');identity.append(node('strong',song.title),node('small',song.artist||'Artista não informado'));row.append(identity,add);results.append(row);add.onclick=async()=>{add.disabled=true;try{await onAdd(song);status.textContent=song.title+' adicionada ao repertório.'}catch(error){status.textContent=error.message}finally{add.disabled=false}}}}
 input.oninput=draw;draw();return input;
}
function mountSongSearch(select,songs,{button,required=false}={}){
 const index=songSearchIndex(songs),label=node('label','Pesquisar música'),input=node('input'),status=node('p','','songSearchStatus');let selected=select.value;
 label.className='songSearchLabel';input.type='search';input.placeholder='Digite o título ou artista';input.setAttribute('aria-label','Pesquisar música por título ou artista');input.autocomplete='off';label.append(input);select.closest('label').before(label);select.closest('label').after(status);status.setAttribute('role','status');select.required=required;
 function draw(){
  const matches=songSearchMatches(index,input.value),visible=matches.slice(0,200),retained=matches.find(song=>song.id===selected);if(retained&&!visible.includes(retained))visible.push(retained);
  select.replaceChildren();for(const song of visible){const option=node('option',song.title+(song.artist?' · '+song.artist:''));option.value=song.id;select.append(option)}
  if(!visible.length){const option=node('option','Nenhuma música encontrada');option.value='';select.append(option)}
  select.value=retained?selected:visible[0]?.id||'';if(button)button.disabled=!visible.length;
  status.textContent=!matches.length?'Nenhuma música encontrada. Tente outro título ou artista.':matches.length+(matches.length===1?' música encontrada':' músicas encontradas')+(matches.length>200?' · exibindo até 200; refine a busca.':'');
  select.dispatchEvent(new Event('change',{bubbles:true}));
 }
 input.oninput=draw;select.addEventListener('change',()=>{if(select.value)selected=select.value});draw();return input;
}
