import {normalizedSongText} from './song-identity.js';
import {removeSitePageFromNavigation} from './site-navigation-server.js';

const fail=(status,message)=>Object.assign(Error(message),{status});
const pagesOf=band=>band?.sitePages||[];

function readPageFields(value){
 const {title,content,published}=value||{};
 if(typeof title!=='string'||!title.trim()||title.length>100||
    typeof content!=='string'||content.length>12000||typeof published!=='boolean'||
    (published&&!content.trim()))throw fail(400,'Informe o título e escreva o conteúdo antes de publicar.');
 return {title:title.trim(),content:content.trim(),published};
}

export async function sitePagesRequest({route,method,body,database,transaction,json,authorize}){
 const [, ,slug,...extra]=route.split('/');
 if(extra.length||(slug&&!/^[a-z0-9-]{1,100}$/.test(slug)))throw fail(404,'Página indisponível.');
 const band=database.bands.find(value=>value.id===database.churchHomeBandId);
 if(method==='GET'){
  const pages=pagesOf(slug==='manage'?authorize(database):band);
  if(!slug)return json({pages:pages.filter(page=>page.published).map(({slug,title})=>({slug,title}))});
  if(slug==='manage')return json({pages});
  const page=pages.find(page=>page.published&&page.slug===slug);
  if(!page)throw fail(404,'Esta página não está publicada.');
  return json({slug:page.slug,title:page.title,content:page.content});
 }
 authorize(database);
 if(!(method==='POST'&&!slug)&&!(['PUT','DELETE'].includes(method)&&slug&&slug!=='manage')){
  throw fail(405,'Operação indisponível.');
 }
 const data=await body(),fields=method==='DELETE'?null:readPageFields(data);
 const result=await transaction(next=>{
  const owner=authorize(next),pages=owner.sitePages||=[];
  if(method==='POST'){
   if(pages.length>=50)throw fail(409,'O site pode ter até 50 páginas adicionais.');
   const base=normalizedSongText(fields.title).replace(/[^a-z0-9 ]/g,'').trim().replace(/ +/g,'-').slice(0,75).replace(/-$/,'')||'pagina';
   let candidate=base;
   for(let suffix=2;candidate==='manage'||pages.some(page=>page.slug===candidate);suffix++)candidate=base+'-'+suffix;
   const page={...fields,slug:candidate,revision:1};
   pages.push(page);
   return page;
  }
  const position=pages.findIndex(page=>page.slug===slug);
  if(position<0)throw fail(404,'Esta página já foi removida.');
  const previous=pages[position];
  if(previous.revision!==data?.revision)throw fail(409,'A página mudou em outro aparelho. Atualize o painel antes de tentar novamente.');
  if(method==='DELETE'){
   pages.splice(position,1);
   removeSitePageFromNavigation(owner,slug,true);
   return {ok:true};
  }
  const page={...previous,...fields,revision:previous.revision+1};
  pages[position]=page;
  if(!page.published)removeSitePageFromNavigation(owner,slug);
  return page;
 });
 return json(result,method==='POST'?201:200);
}
