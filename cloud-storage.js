// Server-only Supabase REST adapter. No service credentials reach the bundle.
export function createCloudStorage(env=process.env,fetcher=fetch){
 const url=env.SUPABASE_URL?.replace(/\/$/,''),key=env.SUPABASE_SERVICE_ROLE_KEY,bucket=env.SUPABASE_AUDIO_BUCKET||'louvor-audio';
 if(!url||!key)throw Object.assign(Error('Configure o projeto Supabase exclusivo do Louvor para habilitar a banda online.'),{status:503});
 if(new URL(url).protocol!=='https:'||!/^[\w-]+$/.test(bucket))throw Error('Configuração de armazenamento inválida.');
 async function request(route,{method='GET',body}={}){
  const result=await fetcher(url+route,{method,headers:{apikey:key,Authorization:'Bearer '+key,...(body?{'content-type':'application/json'}:{})},body:body?JSON.stringify(body):undefined,signal:AbortSignal.timeout(20000)});
  if(!result.ok)throw Object.assign(Error('Armazenamento da banda indisponível. Confira a configuração do Supabase.'),{status:503});
  return result.status===204?null:result.json();
 }
 const objectPath=file=>bucket+'/'+file.split('/').map(encodeURIComponent).join('/');
 async function snapshot(){const rows=await request('/rest/v1/louvor_store?id=eq.main&select=revision,payload');if(!rows[0])throw Object.assign(Error('Execute a migração do Louvor no projeto Supabase dedicado.'),{status:503});return rows[0]}
 return {
  maximumAudioBytes:50_000_000,
  async load(){return (await snapshot()).payload},
  async transaction(change){
   for(let attempt=0;attempt<10;attempt++){const current=await snapshot(),next=structuredClone(current.payload),value=await change(next);const accepted=await request('/rest/v1/rpc/louvor_compare_and_swap',{method:'POST',body:{expected_revision:current.revision,next_payload:next}});if(accepted)return {database:next,value}}
   throw Object.assign(Error('Muitas alterações ao mesmo tempo. Tente salvar novamente.'),{status:409});
  },
  async signUpload(file){const result=await request('/storage/v1/object/upload/sign/'+objectPath(file),{method:'POST',body:{}});return new URL('/storage/v1'+result.url,url).href},
  async signDownload(file){const result=await request('/storage/v1/object/sign/'+objectPath(file),{method:'POST',body:{expiresIn:60}});return new URL('/storage/v1'+result.signedURL,url).href},
  async stat(file){const parts=file.split('/'),name=parts.pop(),records=await request('/storage/v1/object/list/'+bucket,{method:'POST',body:{prefix:parts.join('/'),search:name,limit:10}});const record=records.find(r=>r.name===name);return record?{size:Number(record.metadata?.size),type:record.metadata?.mimetype}:null},
  async remove(file){await request('/storage/v1/object/'+bucket,{method:'DELETE',body:{prefixes:[file]}})}
 };
}
