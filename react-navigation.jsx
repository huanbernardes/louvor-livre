import React, {useEffect, useState} from 'react';
import {createRoot} from 'react-dom/client';
import {defaultSiteNavigation} from './site-navigation-model.js';

const paths={
 home:'M3 11 12 3l9 8v10h-6v-7H9v7H3Z',
 calendar:'M8 2v4m8-4v4M3 10h18M5 4h14a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2Z',
 search:'M16 16l5 5M17 10a7 7 0 1 1-14 0 7 7 0 0 1 14 0Z',
 headphones:'M3 14v-3a9 9 0 0 1 18 0v3M3 13h4v8H3zM17 13h4v8h-4z',
 account:'M12 12a4 4 0 1 0 0-8 4 4 0 0 0 0 8ZM4 22v-2a8 8 0 0 1 16 0v2',
 heart:'M12 20S3 14.5 3 8.5A4.5 4.5 0 0 1 12 7a4.5 4.5 0 0 1 9 1.5C21 14.5 12 20 12 20Z',
 page:'M6 3h8l4 4v14H6zM14 3v5h4M9 12h6M9 16h6',
 users:'M15 20v-2c0-5-12-5-12 0v2M9 12a3 3 0 1 0 0-6 3 3 0 0 0 0 6Zm9-6a3 3 0 0 1 0 6m0 3c2 0 3 1 3 3v2',
 print:'M7 8V3h10v5M7 17H3V9h18v8h-4M7 14h10v7H7z',
 settings:'M4 7h16m-12-3v6M4 12h16m-4-3v6M4 17h16m-10-3v6',
 more:'M5 12h.01m6.99 0h.01m6.99 0h.01'
};
const cacheKey='louvor.site-navigation.v1';
const currentRoute=()=>location.hash.slice(1)||'inicio';
function validNavigation(data){
 return Array.isArray(data?.items)&&data.items.every(item=>item&&typeof item.label==='string'&&
  typeof item.id==='string'&&/^(?:[a-z]+|paginas\/[a-z0-9-]+)$/.test(item.id)&&item.href==='#'+item.id);
}
function cachedNavigation(){
 try{const data=JSON.parse(localStorage.getItem(cacheKey));if(validNavigation(data))return data.items}catch{}
 return defaultSiteNavigation;
}
function destinationFor(route,items){
 const [page,slug]=route.split('/');
 if(items.some(item=>item.id===route))return route;
 if(page==='paginas'&&slug)return 'paginas';
 if(items.some(item=>item.id===page))return page;
 if(['setlists','sequencia','setlist-song','medley','montar-medley','medley-palco','palco'].includes(page))return 'cultos';
 if(['louvores','musicas','favoritos','publicada','igreja'].includes(page))return 'buscar';
 if(page==='equipe')return 'estudio';
 if(['admin','ajustes','ajuda','imprimir','aprender','livros'].includes(page))return 'conta';
 return page;
}
function NavigationIcon({name}){
 return <svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth={name==='more'?3:1.7} strokeLinecap="round" strokeLinejoin="round"><path d={paths[name]||paths.page}/></svg>;
}
function Navigation(){
 const [route,setRoute]=useState(currentRoute);
 const [items,setItems]=useState(cachedNavigation);
 const [showMore,setShowMore]=useState(false);
 useEffect(()=>{
  let generation=0;
  const update=data=>{
   if(!validNavigation(data))return;
   setItems(data.items);
   try{const value=JSON.stringify(data);if(localStorage.getItem(cacheKey)!==value)localStorage.setItem(cacheKey,value)}catch{}
  };
  const refresh=async event=>{
   const request=++generation;
   if(event?.detail){update(event.detail);return}
   if(navigator.onLine===false)return;
   try{
    const response=await fetch('/api/band/site-navigation',{cache:'no-store',credentials:'omit'});
    if(!response.ok)return;
    const data=await response.json();
    if(request===generation)update(data);
   }catch{}
  };
  const changed=()=>{setRoute(currentRoute());setShowMore(false)};
  const shared=event=>{if(event.key===cacheKey){generation++;setItems(cachedNavigation())}};
  window.addEventListener('hashchange',changed);
  window.addEventListener('storage',shared);
  window.addEventListener('online',refresh);
  window.addEventListener('focus',refresh);
  window.addEventListener('louvor-site-navigation-refresh',refresh);
  void refresh();
  return ()=>{
   generation++;
   window.removeEventListener('hashchange',changed);
   window.removeEventListener('storage',shared);
   window.removeEventListener('online',refresh);
   window.removeEventListener('focus',refresh);
   window.removeEventListener('louvor-site-navigation-refresh',refresh);
  };
 },[]);
 const current=destinationFor(route,items),more=!items.some(item=>item.id==='conta');
 return <>
  <nav className="appBottomNavigation" aria-label="Navegação do aplicativo">
   {items.map(item=><a key={item.id} className={item.id==='buscar'?'searchDestination':undefined} href={item.href}
    title={item.label} onClick={()=>setShowMore(false)} aria-current={current===item.id?'page':undefined}>
    <NavigationIcon name={item.icon}/><span>{item.label}</span>
   </a>)}
   {more&&<button type="button" className="appNavigationMore" aria-expanded={showMore} aria-controls="appNavigationMoreLinks" onClick={()=>setShowMore(value=>!value)}>
    <NavigationIcon name="more"/><span>Mais</span>
   </button>}
  </nav>
  {more&&<div className="appNavigationMoreLinks" id="appNavigationMoreLinks" hidden={!showMore} onKeyDown={event=>{
   if(event.key==='Escape'){setShowMore(false);document.querySelector('.appNavigationMore')?.focus()}
  }}>
   {!items.some(item=>item.id==='inicio')&&<a href="#inicio" onClick={()=>setShowMore(false)}>Início</a>}
   <a href="#conta" onClick={()=>setShowMore(false)}>Conta</a>
  </div>}
 </>;
}
let navigationRoot;
export function initializeNavigation(){
 const host=document.getElementById('mobileNavigation');
 if(host&&!navigationRoot){navigationRoot=createRoot(host);navigationRoot.render(<Navigation/>)}
}
