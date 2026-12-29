import {normalizedSongText} from './song-identity.js';
import {removeSitePageFromNavigation,rememberNavigation,parseNavigationAppearance} from './site-navigation-server.js';
import {siteNavigationOptions} from './site-navigation-model.js';

const fail=(status,message)=>Object.assign(Error(message),{status});
const pagesOf=band=>band?.sitePages||[];
const trashOf=band=>band?.sitePageTrash||[];
const reserved=new Set(['manage','export','import','restore','trash']);

function readPageFields(value){
 const {title,content,published}=value||{};
 if(typeof title!=='string'||!title.trim()||title.length>100||
    typeof content!=='string'||content.length>12000||typeof published!=='boolean'||
    (published&&!content.trim()))throw fail(400,'Informe o título e escreva o conteúdo antes de publicar.');
 return {title:title.trim(),content:content.trim(),published};
}

function readBackupPages(value,label){
 if(!Array.isArray(value)||value.length>50)throw fail(400,'Confira as '+label+' do arquivo de backup.');
 const slugs=new Set();
 return value.map(item=>{
  const fields=readPageFields(item);
  if(typeof item?.slug!=='string'||!/^[a-z0-9-]{1,100}$/.test(item.slug)||
     reserved.has(item.slug)||slugs.has(item.slug)||
     !Number.isSafeInteger(item.revision)||item.revision<1){
   throw fail(400,'Confira as '+label+' do arquivo de backup.');
  }
  slugs.add(item.slug);
  return {...fields,slug:item.slug,revision:item.revision};
 });
}

export async function sitePagesRequest({route,method,body,database,transaction,json,authorize}){
 const [, ,slug,...extra]=route.split('/');
 if(extra.length||(slug&&!/^[a-z0-9-]{1,100}$/.test(slug)))throw fail(404,'Página indisponível.');
 const band=database.bands.find(value=>value.id===database.churchHomeBandId);
 if(method==='GET'){
  if(slug==='export'){
   const owner=authorize(database);
   return json({format:'louvor-site-backup',version:1,exportedAt:new Date().toISOString(),
    pages:pagesOf(owner),trash:trashOf(owner),
    navigation:{ids:owner.siteNavigation?.ids||null,appearance:owner.siteNavigation?.appearance||[]}});
  }
  const pages=pagesOf(slug==='manage'?authorize(database):band);
  if(!slug)return json({pages:pages.filter(page=>page.published).map(({slug,title})=>({slug,title}))});
  if(slug==='manage')return json({pages,trash:trashOf(authorize(database))});
  const page=pages.find(page=>page.published&&page.slug===slug);
  if(!page)throw fail(404,'Esta página não está publicada.');
  return json({slug:page.slug,title:page.title,content:page.content});
 }
 authorize(database);
 if(slug==='import'&&method==='POST'){
  const data=await body();
  if(data?.format!=='louvor-site-backup'||data.version!==1){
   throw fail(400,'Escolha um arquivo de backup de páginas do Louvor Livre.');
  }
  const pages=readBackupPages(data.pages,'páginas');
  const trash=readBackupPages(data.trash||[],'páginas excluídas')
   .filter(page=>!pages.some(item=>item.slug===page.slug))
   .map(page=>({...page,deletedAt:new Date().toISOString()}));
  const navigation=data.navigation||{};
  const ids=navigation.ids===null||navigation.ids===undefined?null:navigation.ids;
  if(ids!==null&&(!Array.isArray(ids)||ids.length>60||ids.some(id=>typeof id!=='string')||
     new Set(ids).size!==ids.length))throw fail(400,'Confira a barra inferior do arquivo de backup.');
  const appearance=parseNavigationAppearance(navigation.appearance||[]);
  if(ids){
   const validIds=new Set(siteNavigationOptions(pages).map(item=>item.id));
   if(ids.some(id=>!validIds.has(id)))throw fail(400,'A barra do backup aponta para uma página que não está no arquivo.');
  }
  const result=await transaction(next=>{
   const owner=authorize(next);
   rememberNavigation(owner);
   owner.sitePages=pages;
   owner.sitePageTrash=trash;
   owner.siteNavigation=ids===null?undefined
    :{ids,appearance,revision:(owner.siteNavigation?.revision||0)+1};
   return {pages:pages.length,trash:trash.length};
  });
  return json(result);
 }
 if(slug==='restore'&&method==='POST'){
  const {slug:target}=await body()||{};
  const result=await transaction(next=>{
   const owner=authorize(next),pages=owner.sitePages||[],trash=owner.sitePageTrash||[];
   const position=trash.findIndex(page=>page.slug===target);
   if(position<0)throw fail(404,'Esta página não está na lixeira.');
   if(pages.length>=50)throw fail(409,'O site pode ter até 50 páginas adicionais.');
   if(pages.some(page=>page.slug===target))throw fail(409,'Já existe uma página com este endereço.');
   const {deletedAt,...page}=trash[position];
   trash.splice(position,1);
   owner.sitePageTrash=trash;
   pages.push({...page,published:false,revision:page.revision+1});
   owner.sitePages=pages;
   return pages[pages.length-1];
  });
  return json(result);
 }
 if(slug==='trash'&&method==='DELETE'){
  const {slug:target}=await body()||{};
  const result=await transaction(next=>{
   const owner=authorize(next),trash=owner.sitePageTrash||[];
   const position=trash.findIndex(page=>page.slug===target);
   if(position<0)throw fail(404,'Esta página não está na lixeira.');
   trash.splice(position,1);
   owner.sitePageTrash=trash;
   return {ok:true};
  });
  return json(result);
 }
 if(!(method==='POST'&&!slug)&&!(['PUT','DELETE'].includes(method)&&slug&&!reserved.has(slug))){
  throw fail(405,'Operação indisponível.');
 }
 const data=await body(),fields=method==='DELETE'?null:readPageFields(data);
 const result=await transaction(next=>{
  const owner=authorize(next),pages=owner.sitePages||[];
  if(method==='POST'){
   if(pages.length>=50)throw fail(409,'O site pode ter até 50 páginas adicionais.');
   const base=normalizedSongText(fields.title).replace(/[^a-z0-9 ]/g,'').trim().replace(/ +/g,'-').slice(0,75).replace(/-$/,'')||'pagina';
   let candidate=base;
   for(let suffix=2;reserved.has(candidate)||pages.some(page=>page.slug===candidate);suffix++)candidate=base+'-'+suffix;
   const page={...fields,slug:candidate,revision:1};
   pages.push(page);
   owner.sitePages=pages;
   return page;
  }
  const position=pages.findIndex(page=>page.slug===slug);
  if(position<0)throw fail(404,'Esta página já foi removida.');
  const previous=pages[position];
  if(previous.revision!==data?.revision)throw fail(409,'A página mudou em outro aparelho. Atualize o painel antes de tentar novamente.');
  if(method==='DELETE'){
   pages.splice(position,1);
   owner.sitePages=pages;
   owner.sitePageTrash=[...trashOf(owner),{...previous,deletedAt:new Date().toISOString()}].slice(-50);
   removeSitePageFromNavigation(owner,slug,true);
   return {ok:true,trashed:true};
  }
  const page={...previous,...fields,revision:previous.revision+1};
  pages[position]=page;
  owner.sitePages=pages;
  if(!page.published)removeSitePageFromNavigation(owner,slug);
  return page;
 });
 return json(result,method==='POST'?201:200);
}
