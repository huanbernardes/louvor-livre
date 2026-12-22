import {createClient} from '@supabase/supabase-js';
const failure=(status,message)=>Object.assign(Error(message),{status});
export function createSupabaseAuth(env=process.env,options={}){
 const url=env.SUPABASE_URL,key=env.SUPABASE_SERVICE_ROLE_KEY;
 if(!url||!key)throw failure(503,'O acesso à conta ainda não foi configurado.');
 const client=()=>createClient(url,key,{auth:{persistSession:false,autoRefreshToken:false,detectSessionInUrl:false},...options});
 const checked=result=>{if(result.error)throw failure(result.error.status===429?429:400,result.error.code==='email_not_confirmed'?'Confirme seu e-mail antes de entrar.':'Não foi possível concluir. Confira seus dados ou tente novamente.');return result.data};
 return {
  async login(email,password,verifyLegacy){
   let result=await client().auth.signInWithPassword({email,password});
   if(result.error?.code==='invalid_credentials'&&verifyLegacy&&await verifyLegacy()){
    const created=await client().auth.admin.createUser({email,password,email_confirm:true});
    if(!created.error)result=await client().auth.signInWithPassword({email,password});
   }
   if(result.error)throw failure(result.error.status===429?429:401,result.error.code==='email_not_confirmed'?'Confirme seu e-mail antes de entrar.':'E-mail ou senha incorretos.');
   return result.data.user;
  },
  async signup(email,password,name,origin){return checked(await client().auth.signUp({email,password,options:{data:{name},emailRedirectTo:origin+'/?auth=confirm'}}))},
  async recover(email,origin){checked(await client().auth.resetPasswordForEmail(email,{redirectTo:origin+'/?auth=recovery'}))},
  async user(accessToken){const data=checked(await client().auth.getUser(accessToken));if(!data.user?.email_confirmed_at)throw failure(401,'Confirme seu e-mail antes de entrar.');return data.user},
  async password(accessToken,password){const user=await this.user(accessToken);checked(await client().auth.admin.updateUserById(user.id,{password}));return user}
 };
}
