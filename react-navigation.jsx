import React, {useEffect, useState} from 'react';
import {createRoot} from 'react-dom/client';

const destinations=[
 {page:'inicio',label:'Início',path:'M3 11 12 3l9 8v10h-6v-7H9v7H3Z'},
 {page:'setlists',label:'Setlists',path:'M3 7h7l2-3h9v17H3Z'},
 {page:'buscar',label:'Buscar',path:'M16 16l5 5M17 10a7 7 0 1 1-14 0 7 7 0 0 1 14 0Z'},
 {page:'cultos',label:'Repertórios',path:'M8 2v4m8-4v4M3 10h18M5 4h14a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2Z'},
 {page:'estudio',label:'Multitracks',path:'M3 14v-3a9 9 0 0 1 18 0v3M3 13h4v8H3zM17 13h4v8h-4z'},
 {page:'conta',label:'Conta',path:'M12 12a4 4 0 1 0 0-8 4 4 0 0 0 0 8ZM4 22v-2a8 8 0 0 1 16 0v2'}
];
function destinationFor(page){
 if(['setlists','sequencia','setlist-song'].includes(page))return 'setlists';
 if(['cultos','medley','montar-medley','medley-palco','palco'].includes(page))return 'cultos';
 if(['buscar','louvores','musicas','favoritos','publicada','igreja'].includes(page))return 'buscar';
 if(['estudio','equipe'].includes(page))return 'estudio';
 if(['conta','ajustes','ajuda','imprimir','aprender','livros'].includes(page))return 'conta';
 return 'inicio';
}
function Navigation(){
 const [page,setPage]=useState(location.hash.slice(1).split('/')[0]);
 useEffect(()=>{
  const changed=()=>setPage(location.hash.slice(1).split('/')[0]);
  addEventListener('hashchange',changed);return ()=>removeEventListener('hashchange',changed);
 },[]);
 return <nav className="appBottomNavigation" aria-label="Navegação do aplicativo">
  {destinations.map(item=><a key={item.page} className={item.page==='buscar'?'searchDestination':undefined} href={'#'+item.page} aria-current={destinationFor(page)===item.page?'page':undefined}>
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
