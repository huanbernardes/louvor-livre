import {defaultSiteNavigation,siteNavigationOptions,siteNavigationIcons,siteNavigationLabelMax} from './site-navigation-model.js';

const fail=(status,message)=>Object.assign(Error(message),{status});

function publicNavigation(band){
 const config=band?.siteNavigation;
 if(!config)return {revision:0,items:defaultSiteNavigation};
 const options=new Map(siteNavigationOptions(band.sitePages||[]).map(item=>[item.id,item]));
 const appearance=new Map((config.appearance||[]).map(entry=>[entry.id,entry]));
 const items=config.ids.flatMap(id=>{
  const item=options.get(id),custom=appearance.get(id);
  return item?[{...item,label:custom?.label||item.label,icon:custom?.icon||item.icon}]:[];
 });
 return {revision:config.revision,items};
}

export function removeSitePageFromNavigation(band,slug,forget=false){
 const config=band.siteNavigation,id='paginas/'+slug;
 if(!config)return;
 const linked=config.ids.includes(id);
 const customized=forget&&config.appearance?.some(item=>item.id===id);
 if(linked)config.ids=config.ids.filter(item=>item!==id);
 if(customized)config.appearance=config.appearance.filter(item=>item.id!==id);
 if(linked||customized)config.revision++;
}

export function rememberNavigation(band){
 const config=band.siteNavigation;
 const snapshot=config
  ?{ids:[...config.ids],appearance:structuredClone(config.appearance||[])}
  :{ids:defaultSiteNavigation.map(item=>item.id),appearance:[]};
 band.siteNavigationHistory=[...(band.siteNavigationHistory||[]),{...snapshot,savedAt:new Date().toISOString()}].slice(-10);
}

export function parseNavigationAppearance(appearance){
 if(!Array.isArray(appearance)||appearance.length>60||appearance.some(item=>
  !item||typeof item.id!=='string'||typeof item.label!=='string'||item.label.length>siteNavigationLabelMax||
  /[\u0000-\u001f\u007f]/.test(item.label)||typeof item.icon!=='string'||
  (item.icon!==''&&!Object.hasOwn(siteNavigationIcons,item.icon)))||
  new Set(appearance.map(item=>item.id)).size!==appearance.length){
  throw fail(400,'Confira os nomes e ícones escolhidos para a barra.');
 }
 return appearance.map(({id,label,icon})=>({id,label:label.trim(),icon})).filter(item=>item.label||item.icon);
}

export async function siteNavigationRequest({route,method,body,database,transaction,json,authorize}){
 if(route==='/site-navigation/manage'&&method==='GET'){
  const band=authorize(database);
  return json({...publicNavigation(band),appearance:band.siteNavigation?.appearance||[],
   canUndo:Boolean(band.siteNavigationHistory?.length)});
 }
 if(route==='/site-navigation/undo'){
  if(method!=='POST')throw fail(405,'Operação indisponível.');
  authorize(database);
  const result=await transaction(next=>{
   const band=authorize(next),history=band.siteNavigationHistory||[];
   const previous=history[history.length-1];
   if(!previous)throw fail(409,'Não há alteração da barra para desfazer.');
   band.siteNavigationHistory=history.slice(0,-1);
   band.siteNavigation={ids:previous.ids,appearance:previous.appearance||[],
    revision:(band.siteNavigation?.revision||0)+1};
   return publicNavigation(band);
  });
  return json(result);
 }
 if(route!=='/site-navigation')throw fail(405,'Operação indisponível.');
 if(method==='GET')return json(publicNavigation(database.bands.find(band=>band.id===database.churchHomeBandId)));
 if(method!=='PUT')throw fail(405,'Operação indisponível.');
 authorize(database);
 const {ids,revision,appearance}=await body()||{};
 if(!Array.isArray(ids)||ids.length>60||ids.some(id=>typeof id!=='string')||
    new Set(ids).size!==ids.length||!Number.isSafeInteger(revision)||revision<0)throw fail(400,'Confira as telas selecionadas.');
 const customized=appearance===undefined?undefined:parseNavigationAppearance(appearance);
 const result=await transaction(next=>{
  const band=authorize(next);
  const previous=publicNavigation(band);
  if(previous.revision!==revision)throw fail(409,'A barra inferior mudou. Atualize o painel antes de salvar outra vez.');
  const pages=band.sitePages||[];
  const validIds=new Set(siteNavigationOptions(pages).map(item=>item.id));
  if(ids.some(id=>!validIds.has(id)))throw fail(409,'Uma das páginas saiu do ar. Atualize o painel e revise as telas selecionadas.');
  const knownIds=new Set([...validIds,...pages.map(page=>'paginas/'+page.slug)]);
  if(customized?.some(item=>!knownIds.has(item.id)))throw fail(409,'Uma página foi excluída. Atualize o painel antes de salvar.');
  rememberNavigation(band);
  band.siteNavigation={ids,revision:revision+1,appearance:customized??band.siteNavigation?.appearance??[]};
  return publicNavigation(band);
 });
 return json(result);
}
