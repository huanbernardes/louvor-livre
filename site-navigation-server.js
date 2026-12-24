import {defaultSiteNavigation,siteNavigationOptions} from './site-navigation-model.js';

const fail=(status,message)=>Object.assign(Error(message),{status});

function publicNavigation(band){
 const config=band?.siteNavigation;
 if(!config)return {revision:0,items:defaultSiteNavigation};
 const options=new Map(siteNavigationOptions(band.sitePages||[]).map(item=>[item.id,item]));
 return {revision:config.revision,items:config.ids.flatMap(id=>options.has(id)?[options.get(id)]:[])};
}

export function removeSitePageFromNavigation(band,slug){
 const config=band.siteNavigation,id='paginas/'+slug;
 if(config?.ids.includes(id)){
  config.ids=config.ids.filter(item=>item!==id);
  config.revision++;
 }
}

export async function siteNavigationRequest({method,body,database,transaction,json,authorize}){
 if(method==='GET')return json(publicNavigation(database.bands.find(band=>band.id===database.churchHomeBandId)));
 if(method!=='PUT')throw fail(405,'Operação indisponível.');
 authorize(database);
 const {ids,revision}=await body()||{};
 if(!Array.isArray(ids)||ids.length>60||ids.some(id=>typeof id!=='string')||
    new Set(ids).size!==ids.length||!Number.isSafeInteger(revision)||revision<0)throw fail(400,'Confira as telas selecionadas.');
 const result=await transaction(next=>{
  const band=authorize(next);
  const previous=publicNavigation(band);
  if(previous.revision!==revision)throw fail(409,'A barra inferior mudou. Atualize o painel antes de salvar outra vez.');
  const validIds=new Set(siteNavigationOptions(band.sitePages||[]).map(item=>item.id));
  if(ids.some(id=>!validIds.has(id)))throw fail(409,'Uma das páginas saiu do ar. Atualize o painel e revise as telas selecionadas.');
  band.siteNavigation={ids,revision:revision+1};
  return publicNavigation(band);
 });
 return json(result);
}
