import {randomBytes} from 'node:crypto';
const fail=(status,message)=>Object.assign(Error(message),{status});
const validRoute=value=>typeof value==='string'&&value.length<=500&&/^(?:musicas|publicada|igreja|cultos|palco)\/[A-Za-z0-9_%./-]+$/.test(value);
export async function readerStageRequest({route,method,request,body,database,transaction,json,rateLimit,now=Date.now()}){
 const id=route.split('/')[2];
 if(route==='/reader-stage'&&method==='POST'){
  await rateLimit('reader-stage:'+request.headers.get('x-client-ip'));
  const data=await body();if(!validRoute(data.route))throw fail(400,'Abra uma cifra antes de conectar a banda.');
  const room={id:randomBytes(12).toString('hex'),control:randomBytes(24).toString('hex'),route:data.route,line:0,revision:0,expires:now+86400000};
  await transaction(next=>{next.readerRooms=(next.readerRooms||[]).filter(r=>r.expires>now);if(next.readerRooms.length>=200)throw fail(429,'Salas ocupadas. Tente mais tarde.');next.readerRooms.push(room)});
  return json(room,201);
 }
 if(!/^[a-f0-9]{24}$/.test(id||''))throw fail(404,'Sala não encontrada.');
 const room=database.readerRooms?.find(r=>r.id===id&&r.expires>now);if(!room)throw fail(404,'Sala encerrada ou expirada. Crie uma nova conexão.');
 if(method==='GET')return json({id:room.id,route:room.route,line:room.line,revision:room.revision,expires:room.expires});
 if(method==='PATCH'){
  if(request.headers.get('x-reader-control')!==room.control)throw fail(403,'Somente quem criou a sala pode conduzir.');
  const data=await body();if(!Number.isInteger(data.line)||data.line<0||data.line>100000)throw fail(400,'Posição inválida.');
  const result=await transaction(next=>{const current=next.readerRooms?.find(r=>r.id===id&&r.expires>now);if(!current)throw fail(404,'Sala expirada.');current.line=data.line;current.revision++;return {revision:current.revision}});return json(result);
 }
 throw fail(405,'Operação indisponível.');
}
