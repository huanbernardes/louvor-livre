import React, {useEffect, useState} from 'react';
import {createRoot} from 'react-dom/client';

const destinations=[
 {page:'inicio',label:'Início',path:'M3 11 12 3l9 8v10h-6v-7H9v7H3Z'},
 {page:'louvores',label:'Louvores',path:'M9 17V6l12-3v12M9 9l12-3M9 17c0 4-7 5-7 2s7-5 7-2m12-2c0 4-7 5-7 2s7-5 7-2'},
 {page:'cultos',label:'Repertórios',path:'M8 2v4m8-4v4M3 10h18M5 4h14a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2Z'},
 {page:'estudio',label:'Multitracks',path:'M3 14v-3a9 9 0 0 1 18 0v3M3 13h4v8H3zM17 13h4v8h-4z'},
 {page:'ajustes',label:'Ajustes',path:'M4 6h16M4 12h16M4 18h16M8 3v6m8 0v6m-6 0v6'}
];
function destinationFor(page){
 if(['cultos','setlists','sequencia','medley','montar-medley','medley-palco'].includes(page))return 'cultos';
 if(['louvores','musicas','favoritos','publicada','palco','igreja'].includes(page))return 'louvores';
 if(['estudio','equipe'].includes(page))return 'estudio';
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
