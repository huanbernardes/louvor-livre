import {randomBytes,randomUUID,createHash,scrypt as scryptCallback,timingSafeEqual} from 'node:crypto';
import {promisify} from 'node:util';
import {mkdir,readFile,writeFile,rename,unlink} from 'node:fs/promises';
import {catalogRequest} from './catalog-server.js';
import {shareBandSong} from './band-publication.js';
import {churchLink,churchRequest} from './church-sharing.js';
import {openImportRequest} from './open-import.js';
import {openSongsRequest} from './open-songs.js';
import {openPlansRequest} from './open-plans.js';
import {cultSongRequest} from './cult-song-server.js';
import {cultPlanRequest} from './cult-plan-server.js';
import {cultSyncRequest} from './cult-sync-server.js';
import {recoveryRequest} from './recovery-history.js';
import {createCifralizeImporter,cifralizeRequest} from './cifralize-server.js';
import {assertUniqueSong} from './song-identity.js';
import {searchHistoryRequest} from './search-history-server.js';
import {accountSetlistRequest} from './setlist-server.js';
import {sitePagesRequest} from './site-pages-server.js';
import {siteNavigationRequest} from './site-navigation-server.js';
import {songCategoriesRequest} from './song-categories-server.js';
import path from 'node:path';
import {validate,validateAudioEdits} from './dist/server/validate.js';
const scrypt=promisify(scryptCallback),token=()=>randomBytes(24).toString('hex');
const fail=(status,message)=>Object.assign(Error(message),{status});
function text(value,max,required=true){if(typeof value!=='string'||value.length>max||(required&&!value.trim()))throw fail(400,'Confira os campos informados.');return value.trim()}
function passwordValue(value){text(value,200);return value}
const empty=()=>({format:3,songs:[],plans:[],people:[]});
function rehearsalSignature(state,planId,itemId){const plan=state.plans.find(p=>p.id===planId),item=plan?.items.find(i=>i.id===itemId),song=state.songs.find(s=>s.id===item?.songId);return song?createHash('sha256').update(JSON.stringify([item.songId,item.version,item.key,song.versions[item.version],song.studio])).digest('hex'):null}
function currentRehearsals(band){return (band.rehearsals||[]).filter(r=>band.state.plans.find(p=>p.id===r.planId)?.team.includes(r.userId)&&r.signature===rehearsalSignature(band.state,r.planId,r.itemId)).map(({signature,...r})=>r)}
export async function createBandHandler({directory=path.resolve('.data'),storage=null,authProvider=null,ownerKey=process.env.LOUVOR_PUBLISH_KEY,allowLocalCifralize=false,cifralize=createCifralizeImporter()}={}){
 const filename=path.join(directory,'database.json');if(!storage)await mkdir(path.join(directory,'audio'),{recursive:true});
 let database;if(storage)database=await storage.load();else try{database=JSON.parse(await readFile(filename,'utf8'));if(database.format!==1||!Array.isArray(database.users)||!Array.isArray(database.bands)||!Array.isArray(database.media))throw Error('Banco inválido.')}catch(e){if(e.code!=='ENOENT')throw e;database={format:1,users:[],bands:[],media:[]}}
 const sessions=new Map(),attempts=new Map();let queue=Promise.resolve();
 async function transaction(fn){const task=queue.then(async()=>{if(storage){const result=await storage.transaction(fn);database=result.database;return result.value}const next=structuredClone(database),result=await fn(next);const tmp=filename+'.tmp';await writeFile(tmp,JSON.stringify(next),{mode:0o600});await rename(tmp,filename);database=next;return result});queue=task.catch(()=>{});return task}
 const sessionKey=value=>createHash('sha256').update(value).digest('hex');
 async function saveSession(sid,userId){const entry={userId,expires:Date.now()+604800000};if(!storage){sessions.set(sid,entry);return}await transaction(next=>{next.sessions||={};for(const [key,value] of Object.entries(next.sessions))if(value.expires<Date.now())delete next.sessions[key];next.sessions[sessionKey(sid)]=entry})}
 const json=(value,status=200,headers={})=>Response.json(value,{status,headers:{'cache-control':'no-store',...headers}});
 function authenticate(request){const sid=request.headers.get('cookie')?.match(/(?:^|;\s*)louvor_session=([a-f0-9]{48})(?:;|$)/)?.[1],session=storage?database.sessions?.[sessionKey(sid||'')]:sessions.get(sid);if(!session||session.expires<Date.now()){if(!storage)sessions.delete(sid);throw fail(401,'Entre na sua conta da banda.')}const user=database.users.find(u=>u.id===session.userId),band=database.bands.find(b=>b.id===user?.bandId);if(!user||!band)throw fail(401,'Sessão inválida.');return {user,band,sid}}
 function managesBand(user,band){
  return band.leader===user.id || (Array.isArray(band.adminIds)&&band.adminIds.includes(user.id));
 }
 function view(user,band){
  const admin=managesBand(user,band);
  return {user:{id:user.id,name:user.name,email:user.email},role:admin?'leader':'member',band:{id:band.id,name:band.name,invite:admin?band.invite:undefined},capabilities:{editChurch:band.id===database.churchHomeBandId&&admin,directUploads:Boolean(storage),maximumAudioBytes:storage?.maximumAudioBytes||150*1024*1024}};
 }
 function leader(user,band){if(!managesBand(user,band))throw fail(403,'Somente um administrador pode fazer esta alteração.')}
 function cookie(sid,request,remove=false){return 'louvor_session='+sid+'; HttpOnly; SameSite=Strict; Path=/; Max-Age='+(remove?'0':'604800')+(new URL(request.url).protocol==='https:'?'; Secure':'')}
 async function rateLimit(key){if(storage){const id=sessionKey('rate:'+key);await transaction(next=>{const now=Date.now();next.attempts||={};for(const [name,value] of Object.entries(next.attempts))if(value.until<now)delete next.attempts[name];const value=next.attempts[id];if(value?.until>now){if(value.count>=20)throw fail(429,'Muitas tentativas. Aguarde 15 minutos.');value.count++}else next.attempts[id]={count:1,until:now+900000}});return}const now=Date.now();if(attempts.size>10000)for(const [k,v] of attempts)if(v.until<now)attempts.delete(k);const current=attempts.get(key);if(current&&current.until>now){if(current.count>=20)throw fail(429,'Muitas tentativas. Aguarde 15 minutos.');current.count++}else attempts.set(key,{count:1,until:now+900000})}
 return async function handle(request){
  const url=new URL(request.url),route=url.pathname.slice('/api/band'.length),method=request.method;
  if(!url.pathname.startsWith('/api/band/'))return null;
  try{
   if(method!=='GET'&&request.headers.get('origin')!==url.origin)throw fail(403,'Origem não permitida.');
   if(['POST','PUT','PATCH'].includes(method)&&Number(request.headers.get('content-length')||0)>160*1024*1024)throw fail(413,'Arquivo grande demais.');
   const body=async()=>{const raw=await request.text();if(Buffer.byteLength(raw)>16000000)throw fail(413,'Dados grandes demais.');try{return JSON.parse(raw)}catch{throw fail(400,'JSON inválido.')}};
   if(route==='/search-history')return await searchHistoryRequest({method,body,database,transaction,json,rateLimit,request});
   if(route==='/site-navigation'||route==='/site-navigation/manage'||route==='/site-navigation/undo'||route==='/site-pages'||route.startsWith('/site-pages/')||route==='/song-categories'){
    const authorize=state=>{
     const {user}=authenticate(request);
     const actor=state.users.find(entry=>entry.id===user.id);
     const church=state.bands.find(entry=>entry.id===state.churchHomeBandId);
     if(!actor||!church||actor.bandId!==church.id||!managesBand(actor,church)){
      throw fail(403,'Somente administradores do acervo podem fazer esta alteração.');
     }
     return church;
    };
    const handler=route.startsWith('/site-navigation')?siteNavigationRequest:route==='/song-categories'?songCategoriesRequest:sitePagesRequest;
    return await handler({route,method,body,database,transaction,json,authorize});
   }
   if(route==='/account/provider'&&method==='GET')return json({supabase:Boolean(authProvider)});
   async function providerSession(identity){
    if(!identity?.id||!identity.email||!identity.email_confirmed_at)throw fail(401,'Confirme seu e-mail antes de entrar.');
    const profile=await transaction(next=>{let user=next.users.find(u=>u.authUserId===identity.id);if(!user){const email=identity.email.toLowerCase();user=next.users.find(u=>u.email===email&&!u.authUserId);if(user)user.authUserId=identity.id;else{const id=randomUUID(),bandId=randomUUID(),name=String(identity.user_metadata?.name||email.split('@')[0]).slice(0,160);user={id,email,name,bandId,authUserId:identity.id};next.users.push(user);next.bands.push({id:bandId,name:'Minha conta',leader:null,invite:null,state:empty(),revision:0,messages:[],responses:[],availability:[]})}}return {userId:user.id,value:view(user,next.bands.find(b=>b.id===user.bandId))}});
    const sid=token();await saveSession(sid,profile.userId);return json(profile.value,200,{'set-cookie':cookie(sid,request)});
   }
   if(route.startsWith('/account/')&&method==='POST'){
    if(!authProvider)throw fail(503,'O acesso pelo Supabase ainda não está configurado.');
    await rateLimit('account:'+request.headers.get('x-client-ip'));const data=await body();
    if(route==='/account/signup'){const email=text(data.email,250).toLowerCase(),password=passwordValue(data.password),name=text(data.name,160);if(!/^\S+@\S+\.\S+$/.test(email)||password.length<10)throw fail(400,'Informe e-mail válido e senha com pelo menos 10 caracteres.');if(database.users.some(user=>user.email===email))throw fail(409,'Este e-mail já tem uma conta. Entre com sua senha atual.');const result=await authProvider.signup(email,password,name,url.origin);return result.session?await providerSession(result.user):json({confirmationRequired:true,message:'Confira seu e-mail para confirmar a conta. Depois, entre com sua senha.'},201)}
    if(route==='/account/recover'){await authProvider.recover(text(data.email,250).toLowerCase(),url.origin);return json({message:'Se o e-mail estiver cadastrado, você receberá as instruções de recuperação.'})}
    if(route==='/account/exchange')return await providerSession(await authProvider.user(text(data.accessToken,10000)));
    if(route==='/account/password'){const password=passwordValue(data.password);if(password.length<10)throw fail(400,'Use pelo menos 10 caracteres.');const identity=await authProvider.password(text(data.accessToken,10000),password);await transaction(next=>{const user=next.users.find(u=>u.authUserId===identity.id);if(user)for(const [key,session] of Object.entries(next.sessions||{}))if(session.userId===user.id)delete next.sessions[key]});return json({message:'Senha atualizada. Entre com sua nova senha.'})}
    throw fail(404,'Recurso indisponível.');
   }
   const sharedWrite=!['GET','HEAD'].includes(method)&&/^\/(?:open-songs|open-plans|open-song-sync|open-plan-sync|open-sync|open-history|open-import)(?:\/|$)/.test(route);
   if(sharedWrite){const access=authenticate(request);if(access.band.id!==database.churchHomeBandId||!managesBand(access.user,access.band))throw fail(403,'Somente o responsável pelo acervo pode publicar alterações.');}
   if(route.startsWith('/church/'))return await churchRequest({route,request,database,storage,directory});
   if(route==='/reader-stage'||route.startsWith('/reader-stage/'))return json({error:'A rolagem compartilhada foi removida.'},410);
   if(route.startsWith('/open-import/')&&method==='POST')return await openImportRequest({route,request,body,database,transaction,storage,json,rateLimit});
   if(route==='/open-songs'||route.startsWith('/open-songs/'))return await openSongsRequest({route,method,body,database,transaction,json});
   if(route==='/open-plans'||route.startsWith('/open-plans/'))return await openPlansRequest({route,method,body,database,transaction,json});
   if(route.startsWith('/open-song-sync/'))return await cultSongRequest({route,method,body,database,transaction,json});
   if(route.startsWith('/open-plan-sync/'))return await cultPlanRequest({route,method,body,transaction,json});
   if(route.startsWith('/open-sync/'))return await cultSyncRequest({route,method,body,transaction,json});
   if(route.startsWith('/open-history/'))return await recoveryRequest({route,method,body,database,transaction,json});
   if(route==='/catalog'||route.startsWith('/catalog/'))return await catalogRequest({route,method,request,database,transaction,storage,directory,ownerKey,body,json});
   if(route.startsWith('/cifralize/')){
    const local=allowLocalCifralize&&['127.0.0.1','localhost','[::1]'].includes(url.hostname)&&['127.0.0.1','::1','::ffff:127.0.0.1'].includes(request.headers.get('x-client-ip'));
    if(!local){const {user,band}=authenticate(request);leader(user,band)}
    return await cifralizeRequest({route,request,importer:cifralize});
   }
   if(route==='/register'&&method==='POST'){
    await rateLimit('register:'+request.headers.get('x-client-ip'));const data=await body(),name=text(data.name,160),email=text(data.email,250).toLowerCase(),password=text(data.password,200);
    if(password.length<10||!/^\S+@\S+\.\S+$/.test(email))throw fail(400,'Informe um e-mail válido e senha com pelo menos 10 caracteres.');
    const salt=token(),hash=(await scrypt(password,salt,64)).toString('hex'),userId=randomUUID();
    const result=await transaction(next=>{
     if(next.users.some(u=>u.email===email))throw fail(409,'Este e-mail já está cadastrado.');
     let band;if(data.invite){band=next.bands.find(b=>b.invite===String(data.invite).trim());if(!band)throw fail(400,'Convite inválido.')}else{band={id:randomUUID(),name:text(data.bandName,160),leader:userId,invite:token(),state:empty(),revision:0,messages:[],responses:[],availability:[]};next.bands.push(band)}
     const user={id:userId,name,email,salt,hash,bandId:band.id};next.users.push(user);band.state.people.push({id:user.id,name,role:'Integrante'});band.revision++;return view(user,band);
    });const sid=token();await saveSession(sid,userId);return json(result,201,{'set-cookie':cookie(sid,request)});
   }
   if(route==='/login'&&method==='POST'){
    if(authProvider){const data=await body(),email=text(data.email,250).toLowerCase(),password=passwordValue(data.password);await rateLimit('login:'+request.headers.get('x-client-ip'));const legacy=database.users.find(u=>u.email===email&&!u.authUserId&&u.hash&&u.salt),identity=await authProvider.login(email,password,legacy?async()=>timingSafeEqual(await scrypt(password,legacy.salt,64),Buffer.from(legacy.hash,'hex')):null);return await providerSession(identity)}
    const data=await body(),email=text(data.email,250).toLowerCase();await rateLimit('login:'+request.headers.get('x-client-ip'));const user=database.users.find(u=>u.email===email),hash=await scrypt(text(data.password,200),user?.salt||'missing-user-dummy-salt',64);
    if(!user||!timingSafeEqual(hash,Buffer.from(user.hash,'hex')))throw fail(401,'E-mail ou senha incorretos.');const sid=token();await saveSession(sid,user.id);return json(view(user,database.bands.find(b=>b.id===user.bandId)),200,{'set-cookie':cookie(sid,request)});
   }
   const {user,band,sid}=authenticate(request);
   if(route==='/setlists'||route.startsWith('/setlists/'))return await accountSetlistRequest({route,method,body,database,transaction,json,user,url});
   if(route==='/session'&&method==='GET')return json(view(user,band));
   if(route==='/church-link'&&method==='POST'){
    leader(user,band);const data=await body();
    if(data.renew!==undefined&&typeof data.renew!=='boolean')throw fail(400,'Link inválido.');
    return json({token:await transaction(next=>churchLink(next.bands.find(b=>b.id===band.id),data.renew===true))});
   }
   if(route==='/share-song'&&method==='POST'){
    leader(user,band);const data=await body();
    if(data.includeChart!==undefined&&typeof data.includeChart!=='boolean')throw fail(400,'Publicação inválida.');
    const songId=text(data.songId,100);
    return json(await transaction(next=>shareBandSong(next,band.id,songId,data.includeChart===true)));
   }
   if(route==='/logout'&&method==='POST'){if(storage)await transaction(next=>{delete next.sessions?.[sessionKey(sid)]});else sessions.delete(sid);return json({ok:true},200,{'set-cookie':cookie('',request,true)})}
   if(route==='/state'&&method==='GET')return json({state:band.state,revision:band.revision,messages:band.messages,responses:band.responses,availability:band.availability,rehearsals:currentRehearsals(band),members:database.users.filter(u=>u.bandId===band.id).map(u=>({id:u.id,name:u.name}))});
   if(route==='/state'&&method==='PUT'){
    leader(user,band);const data=await body();try{validate(data.state)}catch(e){throw fail(400,e.message)}
    for(const song of data.state.songs){const previous=band.state.songs.find(s=>s.id===song.id);if(!previous||previous.title!==song.title||previous.artist!==song.artist)assertUniqueSong(data.state.songs,song)}
    // Registered accounts always remain available for scheduling.
    for(const account of database.users.filter(u=>u.bandId===band.id))if(!data.state.people.some(p=>p.id===account.id))data.state.people.push({id:account.id,name:account.name,role:'Integrante'});
    const result=await transaction(next=>{const current=next.bands.find(b=>b.id===band.id);if(data.revision!==current.revision)throw fail(409,'Outra pessoa alterou a banda. Atualize antes de salvar.');current.responses=current.responses.filter(r=>data.state.plans.some(p=>p.id===r.planId&&p.team.includes(r.userId)));current.state=data.state;current.revision++;return {state:current.state,revision:current.revision}});return json(result);
   }
   if(route==='/invite'&&method==='POST'){leader(user,band);const invite=await transaction(next=>{const b=next.bands.find(b=>b.id===band.id);b.invite=token();return b.invite});return json({invite})}
   if(route==='/messages'&&method==='POST'){
    const data=await body(),message=text(data.text,5000),scope=data.scope||'band';if(scope!=='band'&&!band.state.plans.some(p=>p.id===scope))throw fail(400,'Escala não encontrada.');if(data.pinned)leader(user,band);
    const entry={id:randomUUID(),text:message,scope,author:user.name,authorId:user.id,pinned:Boolean(data.pinned),created:new Date().toISOString()};await transaction(next=>{const list=next.bands.find(b=>b.id===band.id).messages;if(list.length>=10000)throw fail(409,'Exporte as conversas antes de continuar: limite de 10 mil mensagens.');list.push(entry)});return json(entry,201);
   }
   if(route.startsWith('/messages/')&&method==='DELETE'){const id=route.split('/')[2];await transaction(next=>{const b=next.bands.find(b=>b.id===band.id),msg=b.messages.find(m=>m.id===id);if(!msg)throw fail(404,'Mensagem não encontrada.');if(msg.authorId!==user.id)leader(user,band);b.messages=b.messages.filter(m=>m.id!==id)});return json({ok:true})}
   if(route==='/stage'&&method==='GET'){
    const planId=new URL(request.url).searchParams.get('planId');
    const plan=band.state.plans.find(p=>p.id===planId);
    if(!plan||(!managesBand(user,band)&&!plan.team.includes(user.id)))throw fail(403,'Palco disponível para a equipe escalada.');
    return json(band.stage?.planId===planId?band.stage:null);
   }
   if(route==='/stage'&&method==='POST'){
    leader(user,band);const data=await body();
    await transaction(next=>{
     const current=next.bands.find(b=>b.id===band.id);
     const plan=current.state.plans.find(p=>p.id===data.planId);
     if(!plan?.items.some(i=>i.id===data.itemId)||!Number.isInteger(data.line)||data.line<0||data.line>100000)throw fail(400,'Posição de palco inválida.');
     current.stage={planId:plan.id,itemId:data.itemId,line:data.line};
    });
    return json({ok:true});
   }
   if(route==='/responses'&&method==='POST'){
    const data=await body();
    if(!['confirmed','declined','swap'].includes(data.status))throw fail(400,'Resposta inválida.');
    await transaction(next=>{
     const current=next.bands.find(b=>b.id===band.id), plan=current.state.plans.find(p=>p.id===data.planId);
     if(!plan?.team.includes(user.id))throw fail(403,'Você não está escalado neste encontro.');
     const previous=current.responses.find(r=>r.userId===user.id&&r.planId===plan.id);
     current.responses=current.responses.filter(r=>r.userId!==user.id||r.planId!==plan.id);
     current.responses.push({userId:user.id,planId:plan.id,status:data.status,role:previous?.role,note:text(data.note||'',500,false)});
    });
    return json({ok:true});
   }
   if(route==='/substitutions'&&method==='POST'){
    const data=await body();
    await transaction(next=>{
     const current=next.bands.find(b=>b.id===band.id);
     const plan=current.state.plans.find(p=>p.id===data.planId);
     const request=current.responses.find(r=>r.planId===data.planId&&r.userId===data.memberId&&r.status==='swap');
     if(!plan||!request||!plan.team.includes(data.memberId))throw fail(409,'O pedido de substituição já foi resolvido.');
     if(plan.team.includes(user.id)||current.availability.some(a=>a.date===plan.date&&a.userId===user.id))throw fail(409,'Você já está escalado ou indisponível.');
     plan.team[plan.team.indexOf(data.memberId)]=user.id;
     current.responses=current.responses.filter(r=>r.planId!==plan.id||(r.userId!==data.memberId&&r.userId!==user.id));
     const role=request.role||current.state.people.find(p=>p.id===data.memberId)?.role;
     current.responses.push({planId:plan.id,userId:user.id,status:'confirmed',role,note:''});
     current.revision++;
    });
    return json({ok:true});
   }
   if(route==='/availability'&&method==='POST'){
    const data=await body();if(typeof data.date!=='string'||!/^\d{4}-\d{2}-\d{2}$/.test(data.date)||!Number.isFinite(Date.parse(data.date+'T12:00:00Z'))||!new Date(data.date+'T12:00:00Z').toISOString().startsWith(data.date))throw fail(400,'Data inválida.');await transaction(next=>{const b=next.bands.find(b=>b.id===band.id);b.availability=b.availability.filter(a=>!(a.userId===user.id&&a.date===data.date));if(!data.remove)b.availability.push({userId:user.id,date:data.date,note:text(data.note||'',500,false)})});return json({ok:true});
   }
   if(route==='/rehearsals'&&method==='POST'){
    const data=await body();if(typeof data.done!=='boolean')throw fail(400,'Marcação de ensaio inválida.');
    await transaction(next=>{const b=next.bands.find(b=>b.id===band.id),p=b.state.plans.find(p=>p.id===data.planId);if(!p?.team.includes(user.id)||!p.items.some(i=>i.id===data.itemId))throw fail(403,'Você precisa estar escalado para marcar esta música.');b.rehearsals=(b.rehearsals||[]).filter(r=>!(r.userId===user.id&&r.planId===p.id&&r.itemId===data.itemId));if(data.done)b.rehearsals.push({userId:user.id,planId:p.id,itemId:data.itemId,signature:rehearsalSignature(b.state,p.id,data.itemId),updated:new Date().toISOString()})});return json({ok:true});
   }
   const mediaPurpose=value=>{const purpose=String(value||'');if(!['','guide-sample','guide-render'].includes(purpose))throw fail(400,'Tipo de faixa inválido.');return purpose};
   const allowed=media=>!media.pending&&media.bandId===band.id&&(!media.vocal||media.approved||media.owner===user.id||managesBand(user,band));
   if(route==='/media/prepare'&&method==='POST'&&storage){
    const data=await body(),songId=text(data.songId,100),vocal=text(data.vocal||'',100,false);if(!band.state.songs.some(s=>s.id===songId))throw fail(400,'Música não encontrada.');const purpose=mediaPurpose(data.purpose);if(!vocal||purpose)leader(user,band);if(purpose&&vocal)throw fail(400,'Amostras da guia não são vozes pendentes.');if(purpose==='guide-sample'&&data.size>10000000)throw fail(400,'Amostras da guia podem ter até 10 MB.');
    if(!Number.isInteger(data.size)||data.size<1||data.size>storage.maximumAudioBytes)throw fail(400,'Na nuvem, cada faixa pode ter até '+Math.floor(storage.maximumAudioBytes/1000000)+' MB.');
    const id=randomUUID(),record={id,songId,bandId:band.id,owner:user.id,name:text(data.name,250),singer:text(data.singer||user.name,160),vocal,purpose,approved:!vocal,type:typeof data.type==='string'&&data.type.startsWith('audio/')?data.type:'application/octet-stream',file:band.id+'/'+id+'.audio',size:data.size,pending:true,created:Date.now()};
    const uploadUrl=await storage.signUpload(record.file);await transaction(next=>next.media.push(record));return json({id,uploadUrl},201);
   }
   if(route==='/media/complete'&&method==='POST'&&storage){
    const data=await body(),record=database.media.find(m=>m.id===data.id&&m.bandId===band.id&&m.owner===user.id);if(!record)throw fail(404,'Envio não encontrado.');if(!record.pending)return json({id:record.id});
    const info=await storage.stat(record.file);if(!info||info.size!==record.size||info.size>storage.maximumAudioBytes)throw fail(400,'O envio do áudio não foi concluído ou excedeu o limite.');
    await transaction(next=>{const current=next.media.find(m=>m.id===record.id);if(!current)throw fail(404,'Envio não encontrado.');delete current.pending});return json({id:record.id},201);
   }
   if(route==='/media-index'&&method==='GET'){const counts=new Map();for(const m of database.media.filter(m=>allowed(m)&&m.purpose!=='guide-sample'&&(m.purpose!=='guide-render'||band.state.songs.find(s=>s.id===m.songId)?.studio?.guide?.renderId===m.id)))counts.set(m.songId,(counts.get(m.songId)||0)+1);return json([...counts].map(([songId,count])=>({songId,count})))}
   if(route==='/media'&&method==='GET')return json(database.media.filter(m=>allowed(m)&&m.songId===url.searchParams.get('songId')).map(({file,...m})=>m));
   if(route==='/media'&&method==='POST'){
    if(storage)throw fail(400,'Use o envio direto de áudio para a nuvem.');
    const data=await request.formData(),audio=data.get('audio'),songId=text(data.get('songId'),100);if(!audio||typeof audio.arrayBuffer!=='function'||audio.size>150*1024*1024||!audio.size)throw fail(400,'Use um áudio com até 150 MB.');if(!band.state.songs.some(s=>s.id===songId))throw fail(400,'Música não encontrada.');const vocal=text(data.get('vocal')||'',100,false);const purpose=mediaPurpose(data.get('purpose'));if(!vocal||purpose)leader(user,band);if(purpose&&vocal)throw fail(400,'Amostras da guia não são vozes pendentes.');if(purpose==='guide-sample'&&audio.size>10000000)throw fail(400,'Amostras da guia podem ter até 10 MB.');
    const id=randomUUID(),record={id,songId,bandId:band.id,owner:user.id,name:text(data.get('name'),250),vocal,purpose,singer:text(data.get('singer')||user.name,160),approved:!vocal,type:audio.type.startsWith('audio/')?audio.type:'application/octet-stream',file:id+'.audio',size:audio.size};
    await writeFile(path.join(directory,'audio',record.file),Buffer.from(await audio.arrayBuffer()));try{await transaction(next=>next.media.push(record))}catch(e){await unlink(path.join(directory,'audio',record.file));throw e}return json({id},201);
   }
   const mediaId=route.match(/^\/(?:audio|media)\/([\w-]+)$/)?.[1];
   if(mediaId){const record=database.media.find(m=>m.id===mediaId);if(!record||!allowed(record))throw fail(404,'Faixa não encontrada.');
    if(route.startsWith('/audio/')&&method==='GET'&&storage)return new Response(null,{status:302,headers:{location:await storage.signDownload(record.file),'cache-control':'private, no-store'}});
    if(route.startsWith('/audio/')&&method==='GET')return new Response(await readFile(path.join(directory,'audio',record.file)),{headers:{'content-type':record.type,'cache-control':'private, no-store','x-content-type-options':'nosniff'}});
    if(route.startsWith('/media/')&&method==='PATCH'){
     const data=await body();if(data.approved!==undefined){leader(user,band);if(typeof data.approved!=='boolean')throw fail(400,'Liberação inválida.')}
     if(data.edits!==undefined){if(record.owner!==user.id)leader(user,band);try{validateAudioEdits(data.edits)}catch(e){throw fail(400,e.message)}}
     const result=await transaction(next=>{const current=next.media.find(m=>m.id===mediaId);if(!current)throw fail(404,'Faixa não encontrada.');if(data.edits!==undefined){if(data.revision!==(current.editRevision||0))throw fail(409,'Esta faixa foi editada em outra aba. Atualize o estúdio.');current.edits=data.edits;current.editRevision=(current.editRevision||0)+1}if(data.approved!==undefined)current.approved=data.approved;const {file,...safe}=current;return safe});return json(result);
    }
    if(route.startsWith('/media/')&&method==='DELETE'){if(record.owner!==user.id)leader(user,band);await transaction(next=>{next.media=next.media.filter(m=>m.id!==mediaId)});if(storage)await storage.remove(record.file);else await unlink(path.join(directory,'audio',record.file)).catch(()=>{});return json({ok:true})}
   }
   return json({error:'Recurso não encontrado.'},404);
  }catch(e){if(!e.status)console.error('Band API:',e);return json({error:e.status?e.message:'Não foi possível concluir a operação.',...(e.code==='DUPLICATE_SONG'?{code:e.code,duplicate:e.duplicate}:{})},e.status||500)}
 };
}
