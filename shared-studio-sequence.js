function sharedStudioSequence(plan,itemId){
 const index=plan.items.findIndex(item=>item.id===itemId);
 const entries=plan.items.map((item,position)=>({...item,position,route:'estudio/'+encodeURIComponent(item.songId)+'/'+encodeURIComponent(plan.id)+'/'+encodeURIComponent(item.id)})).filter(item=>item.audioCount>0);
 return {entries,index,previous:entries.filter(item=>item.position<index).at(-1),next:entries.find(item=>item.position>index),current:entries.find(item=>item.id===itemId)};
}
