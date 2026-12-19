let printLibrary=null;
function printMusic(id){return printLibrary?printLibrary.songs.find(s=>s.id===id):music(id)}
function printProgram(id){return printLibrary?printLibrary.plans.find(p=>p.id===id):plan(id)}
function printItem(item){const s=printMusic(item.songId);return {...s,version:item.version,target:item.key||s.versions[item.version].key,printNote:item.note}}
async function openPrintStudio(){
 if(bandSession||location.protocol==='file:'){printLibrary=null;legacyReactPage(()=>printStudio());return}
 const owner=node('section','Carregando cifras para impressão…','panel');main.replaceChildren(owner);
 try{
  const response=await fetch('/api/band/church/home/print',{cache:'no-store',credentials:'omit'});if(!owner.isConnected)return;
  if(response.status===404){printLibrary=null;legacyReactPage(()=>printStudio());return}
  const data=await response.json();if(!owner.isConnected)return;if(!response.ok)throw Error(data.error||'Não foi possível carregar as cifras.');
  printLibrary=data;churchUploadsAvailable=true;
  const preferred=printProgram(query()[1]);if(preferred&&preferred.id!==printPlanId){printPlanId=preferred.id;queue=preferred.items.slice(0,8).map(item=>({id:item.songId,itemId:item.id}));}
  legacyReactPage(()=>printStudio());
 }catch(error){if(owner.isConnected)owner.textContent=error.message}
}
