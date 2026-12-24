import React, {useEffect, useState} from 'react';
import {createRoot} from 'react-dom/client';
import {defaultSiteNavigation,siteNavigationIcons} from './site-navigation-model.js';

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
 return <svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth={name==='more'?3:1.7} strokeLinecap="round" strokeLinejoin="round"><path d={name==='more'?'M5 12h.01m6.99 0h.01m6.99 0h.01':siteNavigationIcons[name]?.path||siteNavigationIcons.page.path}/></svg>;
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
