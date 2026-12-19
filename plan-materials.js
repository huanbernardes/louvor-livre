import {parseFragment} from 'parse5';

// Reports saved material availability; it does not certify playback or rehearsal.
export function planMaterials(song,records=[]){
 const version=song?.versions?.[song.version],key=song?.target||version?.key||'',capo=song?.capo??0;
 const text=node=>node.nodeName==='#text'?node.value:(node.childNodes||[]).map(text).join('');
 const chart=Boolean(text(parseFragment(version?.pre||'')).replace(/[\s\u200B-\u200D\uFEFF]/gu,''));
 const tuning=Boolean(song&&/^[A-G][#b]?m?$/.test(key)),capoOK=Boolean(song&&Number.isInteger(capo)&&capo>=0&&capo<=11);
 const expected=song?.studio?.package?.tracks||[],missing=expected.filter(track=>!records.some(record=>record.id===track.id)).length;
 const audio=records.length>0&&missing===0;
 return {
  chart:{ready:chart,label:chart?'Cifra disponível':'Adicionar cifra'},
  key:{ready:tuning,label:tuning?'Tom '+key:'Definir tom'},
  capo:{ready:capoOK,label:capoOK?(capo?'Capo '+capo+'ª casa':'Sem capo'):'Conferir capo'},
  audio:{ready:audio,label:missing?'Multitrack incompleta · '+missing+' faixa(s) ausente(s)':audio?'Multitrack · '+records.length+' faixa(s)':'Sem multitrack',count:records.length,missing},
  complete:chart&&tuning&&capoOK&&audio
 };
}
