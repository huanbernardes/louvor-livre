import React, {useEffect, useState} from 'react';
import {createRoot} from 'react-dom/client';

const destinations=[
 {page:'inicio',label:'Início',path:'M3 11 12 3l9 8v10h-6v-7H9v7H3Z'},
 {page:'louvores',label:'Louvores',path:'M9 17V6l12-3v12M9 9l12-3M9 17c0 4-7 5-7 2s7-5 7-2m12-2c0 4-7 5-7 2s7-5 7-2'},
 {page:'equipe',label:'Banda',path:'M15 20v-2c0-5-12-5-12 0v2M12 7a3 3 0 1 1-6 0 3 3 0 0 1 6 0m4-3c5 0 5 7 0 7m2 3c3 0 4 2 4 5'},
 {page:'ajustes',label:'Ajustes',path:'M4 6h16M4 12h16M4 18h16M8 3v6m8 0v6m-6 0v6'}
];
function destinationFor(page){
 if(['louvores','musicas','favoritos','publicada','estudio','palco','sequencia','igreja'].includes(page))return 'louvores';
 if(page==='equipe')return 'equipe';
 if(['ajustes','ajuda','imprimir','aprender','livros'].includes(page))return 'ajustes';
 return 'inicio';
}
function Navigation(){
 const [page,setPage]=useState(location.hash.slice(1).split('/')[0]);
 useEffect(()=>{
  const changed=()=>setPage(location.hash.slice(1).split('/')[0]);
  addEventListener('hashchange',changed);return ()=>removeEventListener('hashchange',changed);
 },[]);
 return <nav className="appBottomNavigation" aria-label="Navegação do aplicativo">
  {destinations.map(item=><a key={item.page} href={page==='igreja'&&item.page==='louvores'?'#igreja/'+location.hash.split('/')[1]:'#'+item.page} aria-current={destinationFor(page)===item.page?'page':undefined}>
   <svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round"><path d={item.path}/></svg>
   <span>{item.label}</span>
  </a>)}
 </nav>;
}
let navigationRoot;
export function initializeNavigation(){
 const host=document.getElementById('mobileNavigation');
 if(host&&!navigationRoot){navigationRoot=createRoot(host);navigationRoot.render(<Navigation/>)}
}
