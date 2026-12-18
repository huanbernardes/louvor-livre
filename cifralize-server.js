import {parse} from 'parse5';
import repertoire from './cifralize-repertoire.json' with {type:'json'};

const origin='https://www.cifralize.com.br';
const hosts=new Set(['www.cifralize.com.br','cifralize.com.br']);
const fail=(status,message)=>Object.assign(Error(message),{status});
const normalize=value=>String(value||'').normalize('NFD').replace(/\p{M}/gu,'').toLowerCase().replace(/[^a-z0-9]+/g,' ').trim();
function artistIdentity(value){const aliases={'fhop music':'florianopolis house of prayer fhop music','preto no branco com gabriela rocha':'preto no branco'};const key=normalize(String(value).split(/\s*\(vers[aã]o\b/i)[0]);return aliases[key]||key}
const validKey=value=>/^[A-G][#b]?m?$/.test(value||'');
const attr=(node,key)=>node.attrs?.find(a=>a.name===key)?.value||'';
const hasClass=(node,name)=>attr(node,'class').split(/\s+/).includes(name);
const children=node=>node.childNodes||[];
function find(node,predicate){if(predicate(node))return node;for(const child of children(node)){const found=find(child,predicate);if(found)return found}}
function all(node,predicate){return [...(predicate(node)?[node]:[]),...children(node).flatMap(child=>all(child,predicate))]}
function text(node,separate=false){if(['script','style','template'].includes(node.tagName))return '';if(node.nodeName==='#text')return node.value;if(node.tagName==='br')return '\n';const value=children(node).map(child=>text(child,separate)).join('');return separate&&['p','div','h1','h2','li','section'].includes(node.tagName)?'\n'+value+'\n':value}
function sourceUrl(value,chart=false){
 let url;try{url=new URL(value,origin)}catch{throw fail(400,'Endereço do Cifralize inválido.')}
 if(url.protocol!=='https:'||!hosts.has(url.hostname)||url.port||url.username||url.password||url.hash||
    chart&&(!/^\/[a-z0-9-]+\/[a-z0-9-]+\/?$/.test(url.pathname)||url.search))throw fail(400,'Use o endereço de uma música do Cifralize.');
 return url;
}

export function parseCifralizeChart(html,address){
 const url=sourceUrl(address,true),document=parse(html),blocks=all(document,n=>hasClass(n,'chords-display'));
 if(blocks.length!==1)throw fail(422,'A fonte não trouxe um único bloco de cifra completo.');
 const block=blocks[0],chart=text(block).replace(/\r\n?/g,'\n').replace(/\u00a0/g,' ').replace(/\u200b/g,'').replace(/^\n+|\n+$/g,'');
 const chords=all(block,n=>hasClass(n,'chord')).length;
 if(chords<2||chart.length<30||chart.length>680000||!/[A-Za-zÀ-ÿ]{4}.*[A-Za-zÀ-ÿ]{3}/.test(chart))throw fail(422,'A fonte não trouxe letra e acordes completos.');
 const body=text(document,true),title=text(find(document,n=>n.tagName==='h1')||{}).trim();
 const artistPath='/'+url.pathname.split('/').filter(Boolean)[0];
 const artist=text(find(document,n=>n.tagName==='a'&&attr(n,'href').replace(/\/$/,'')===artistPath)||{}).trim();
 const sounding=body.match(/\bTom:\s*([A-G][#b]?m?)(?![\w#])/i)?.[1];
 const capoText=body.match(/capotraste\s*:?\s*(\d+)/i),capo=capoText?Number(capoText[1]):0;
 const forms=body.match(/com\s+forma\s+de\s+([A-G][#b]?m?)(?![\w#])/i)?.[1];
 if(!title||title.length>250||!artist||artist.length>250||!validKey(sounding)||capo>11||capo&&!validKey(forms))throw fail(422,'Confira o título, artista, tom e capotraste da fonte antes de importar.');
 return {title,artist,key:forms||sounding,target:sounding,capo,chart,source:origin+url.pathname.replace(/\/$/,''),chords};
}

export function createCifralizeImporter({fetcher=fetch}={}){
 async function request(path,type){
  let url=sourceUrl(path);const signal=AbortSignal.timeout(15000);
  for(let redirects=0;redirects<=3;redirects++){
   let response;try{response=await fetcher(url,{headers:{'user-agent':'LouvorSourceResearch/1.0',accept:type},redirect:'manual',signal})}catch{throw fail(502,'A fonte não respondeu. Tente novamente em instantes.')}
   if([301,302,303,307,308].includes(response.status)){const location=response.headers.get('location');await response.body?.cancel();if(!location)break;url=sourceUrl(new URL(location,url).href);continue}
   if(!response.ok){await response.body?.cancel();throw fail(response.status===429?429:502,'A fonte recusou a consulta ('+response.status+'). Tente novamente depois.')}
   if(!(response.headers.get('content-type')||'').includes(type)){await response.body?.cancel();throw fail(502,'A fonte devolveu um formato inesperado.')}
   let bytes=0;const chunks=[],reader=response.body.getReader();try{while(true){const {done,value}=await reader.read();if(done)break;bytes+=value.length;if(bytes>2000000)throw fail(502,'Resposta da fonte maior que o limite permitido.');chunks.push(value)}}finally{await reader.cancel().catch(()=>{})}
   const data=Buffer.concat(chunks).toString('utf8');return type==='application/json'?JSON.parse(data):data;
  }
  throw fail(502,'Não foi possível seguir o endereço da fonte.');
 }
 async function search(query){
  if(typeof query!=='string'||query.trim().length<2||query.length>250)throw fail(400,'Digite pelo menos dois caracteres do título ou artista.');
  const result=await request('/search?'+new URLSearchParams({q:query.trim(),format:'json'}),'application/json');
  if(!Array.isArray(result.songs))throw fail(502,'A busca da fonte veio incompleta.');
  const songs=new Map();for(const item of result.songs){try{const url=sourceUrl(item.url,true);if(typeof item.title!=='string'||typeof item.artist_name!=='string'||item.title.length>250||item.artist_name.length>250)continue;songs.set(url.pathname,{title:item.title,artist:item.artist_name,key:validKey(item.key)?item.key:'',url:origin+url.pathname})}catch{}}
  return [...songs.values()];
 }
 async function chart(url){const address=sourceUrl(url,true);return parseCifralizeChart(await request(address.href,'text/html'),address.href)}
 async function resolve(row){
  if(typeof row?.title!=='string'||typeof row?.artist!=='string'||row.title.length>250||row.artist.length>250)throw fail(400,'Título e artista inválidos.');
  const aliases={'acalma meu coracao':'acalma o meu coracao'};
  const title=aliases[normalize(row.title)]||normalize(row.title),artist=artistIdentity(row.artist);
  let matches=(await search(row.title)).filter(song=>normalize(song.title)===title&&artistIdentity(song.artist)===artist);
  if(!matches.length)matches=(await search((row.title+' '+row.artist.split('(')[0]).trim().slice(0,250))).filter(song=>normalize(song.title)===title&&artistIdentity(song.artist)===artist);
  if(matches.length!==1)throw fail(422,'Título e artista sem correspondência única no Cifralize.');
  const result=await chart(matches[0].url);
  if(normalize(result.title)!==title||artistIdentity(result.artist)!==artist)throw fail(422,'A página encontrada não corresponde à música solicitada.');
  return {...result,title:row.title,artist:row.artist};
 }
 return {search,chart,resolve,repertoire:()=>repertoire.map(row=>({...row}))};
}

export async function cifralizeRequest({route,request,importer}){
 const url=new URL(request.url),json=(data,status=200)=>Response.json(data,{status,headers:{'cache-control':'private, no-store','x-content-type-options':'nosniff'}});
 if(request.method==='GET'&&route==='/cifralize/search')return json({songs:await importer.search(url.searchParams.get('q'))});
 if(request.method==='GET'&&route==='/cifralize/repertoire')return json({songs:importer.repertoire()});
 if(request.method==='POST'&&['/cifralize/chart','/cifralize/resolve'].includes(route)){
  const raw=await request.text();if(Buffer.byteLength(raw)>2000)throw fail(413,'Pedido grande demais.');let data;try{data=JSON.parse(raw)}catch{throw fail(400,'Pedido inválido.')}
  return json(await (route.endsWith('/resolve')?importer.resolve(data):importer.chart(data.url)));
 }
 return json({error:'Recurso de importação não encontrado.'},404);
}
