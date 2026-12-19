let printLibrary=null;
let printAccess=null;
function printMusic(id){return printLibrary?printLibrary.songs.find(s=>s.id===id):music(id)}
function printProgram(id){return printLibrary?printLibrary.plans.find(p=>p.id===id):plan(id)}
function printItem(item){const s=printMusic(item.songId),version=item.version||s.version;return {...s,version,target:item.key||s.versions[version]?.key,capo:item.capo??s.capo,printNote:item.note}}
async function openPrintStudio(){
 if(bandSession||location.protocol==='file:'){printLibrary=null;legacyReactPage(()=>printStudio());return}
 const owner=node('section','Carregando cifras para impressão…','panel');main.replaceChildren(owner);
 try{
  const access=await cultPrint.read();if(!owner.isConnected)return;
  printAccess=access;printLibrary=access.data;
  const preferred=printProgram(query()[1]);if(preferred&&preferred.id!==printPlanId){printPlanId=preferred.id;queue=preferred.items.slice(0,8).map(item=>({id:item.songId,itemId:item.id}));}
  legacyReactPage(()=>printStudio());
 }catch(error){if(owner.isConnected)owner.textContent=error.message}
}
