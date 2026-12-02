export default {
  async fetch(request, env = {}) {
    const url=new URL(request.url);
    if(url.pathname==='/api/guia'){
      if(request.method==='GET')return Response.json({enabled:Boolean(env.OPENAI_API_KEY)},{headers:{'cache-control':'no-store'}});
      if(request.method!=='POST')return new Response(null,{status:405});
      // O navegador só pode pedir uma geração ao servidor do próprio app.
      if(request.headers.get('origin')!==url.origin)return new Response(null,{status:403});
      return requestGuide(request,env);
    }
    if(request.method!=='GET')return new Response(null,{status:405});
    if(url.pathname!=='/')return new Response(null,{status:404});
    return new Response(PAGE,{headers:{'content-type':'text/html; charset=utf-8','cache-control':'no-cache'}});
  }
};
