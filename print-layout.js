// A4 in points. Preview, native printing and exported PDF share this geometry.
const sheetWidth=595.28,sheetHeight=841.89,sheetMargin=17.01,gutter=14.17;
const pageRoom=sheetHeight-2*sheetMargin,printFont='Arial, sans-serif';
const printMeasure=document.createElement('canvas').getContext('2d');
function textWidth(text,size,bold=false){printMeasure.font=(bold?'bold ':'')+size+'px '+printFont;return printMeasure.measureText(text).width;}
function sheetLine(text,size,kind='lyric'){return {text,size,kind,family:printFont,bold:['chord','title','section'].includes(kind),height:size*1.18};}
function wrapHeading(text,size,kind,width){
 const result=[];let rest=text;
 while(rest){let cut=rest.length;while(cut>1&&textWidth(rest.slice(0,cut),size,kind!=='meta')>width)cut--;if(cut<rest.length){const space=rest.lastIndexOf(' ',cut);if(space>cut*.5)cut=space+1;}result.push(sheetLine(rest.slice(0,cut).trimEnd(),size,kind));rest=rest.slice(cut);}
 return result;
}
function chartGroups(song,settings,width){
 const size=Number(settings.size),groups=[],title=wrapHeading(song.title,Math.max(14,size*1.25),'title',width),meta=wrapHeading([song.artist,chartInfo(song),song.printNote].filter(Boolean).join(' · '),Math.max(8,size*.72),'meta',width);
 let pending=[...title,...meta],gap=size*.65,pendingChord=null;
 const base=idx(song.versions[song.version].key),key=playingKey(song),delta=base>=0&&key?idx(key)-base:0;
 function add(rows){groups.push({gap,rows:[...pending,...rows]});gap=0;pending=[];}
 function pair(marked,lyrics){
  const source=marked.replace(/[\x01\x02]/g,''),tokens=[];let offset=0;
  for(const part of marked.split(/(\x01[^\x02]*\x02)/)){if(part.startsWith('\x01')){const raw=part.slice(1,-1);tokens.push({at:offset,end:offset+raw.length,text:shift(raw,delta,key||'C')});offset+=raw.length;}else{for(const m of part.matchAll(/\S+/g))tokens.push({at:offset+m.index,end:offset+m.index+m[0].length,text:m[0]});offset+=part.length;}}
  const lyric=settings.mode==='chords'?'':lyrics,showChords=settings.mode!=='lyrics';
  let start=0,end=Math.max(lyric.length,showChords?source.length:0);
  while(start<end){
   const positions=showChords?tokens.filter(t=>t.end>start):[];
   const anchor=at=>textWidth(lyric.slice(start,Math.min(at,lyric.length)),size)+Math.max(0,at-Math.max(start,lyric.length))*textWidth(' ',size);
   let cut=start;
   while(cut<end){const next=cut+1,visible=positions.filter(t=>t.at<next&&t.at>=start);let right=0;for(const token of visible)right=Math.max(right,anchor(token.at)+textWidth(token.text,size,true));if(next>start+1&&(textWidth(lyric.slice(start,next),size)>width||right>width))break;cut=next;}
   const crossing=positions.find(t=>t.at<cut&&t.end>cut);if(crossing)cut=crossing.at>start?crossing.at:crossing.end;
   if(cut<end){const space=lyric.lastIndexOf(' ',cut-1)+1;if(space>start+(cut-start)*.55&&!positions.some(t=>t.at<space&&t.end>space))cut=space;}
   if(cut<=start)cut=start+1;
   const visible=positions.filter(t=>t.at>=start&&t.at<cut),rows=[];
   if(visible.length){let right=0;const runs=[];for(const t of visible){const fontSize=Math.min(size,width/Math.max(1,textWidth(t.text,size,true))*size),tokenWidth=textWidth(t.text,fontSize,true);let x=Math.max(anchor(t.at),right);if(x+tokenWidth>width&&runs.length){cut=t.at;break;}x=Math.min(x,Math.max(0,width-tokenWidth));right=x+tokenWidth+textWidth(' ',fontSize);runs.push({text:t.text,x,size:fontSize});}
    rows.push({...sheetLine(runs.map(t=>t.text).join(' '),size,'chord'),runs});}
   const text=lyric.slice(start,cut).trimEnd();if(text.trim())rows.push(sheetLine(text,size));if(rows.length)add(rows);start=cut;
  }
 }
 function flush(){if(pendingChord!==null)pair(pendingChord,'');pendingChord=null;}
 for(let line of parse(song.versions[song.version])){
  if(!line.trim()){flush();gap=size*.55;continue;}
  const section=line.match(/^\s*(\[[^\]]+\])\s*/);if(section){flush();if(pending.some(r=>r.kind==='section'))add([]);pending.push(...wrapHeading(section[1],size,'section',width));line=line.slice(section[0].length);if(!line.trim())continue;}
  if(line.includes('\x01')){flush();pendingChord=line;}else{const tab=/^\s*[eBGDAE]?\s*\|[-\d]/i.test(line);if(tab){flush();if(settings.mode==='full')pair('',line);}else{pair(pendingChord||'',line);pendingChord=null;}}
 }
 flush();if(pending.length)add([]);return groups;
}
function paginateSheets(songs,settings,columns){
 const width=(sheetWidth-2*sheetMargin-(columns-1)*gutter)/columns,sheets=[];let page=[],height=0,column=0;
 function newPage(){if(page.length)sheets.push(page);page=[];height=0;column=0;}
 for(const song of songs){if(!hasChart(song))continue;if(settings.flow==='separate')newPage();for(const group of chartGroups(song,settings,width)){const rowsHeight=group.rows.reduce((sum,r)=>sum+r.height,0);if(height&&height+group.gap+rowsHeight>pageRoom){if(column===columns-1)newPage();else{height=0;column++;}}const gap=height?group.gap:0;page.push({...group,rowsHeight,gap,column});height+=gap+rowsHeight;}}
 newPage();return sheets.map(groups=>{
  let split=groups.findIndex(g=>g.column===1);if(split<0)split=groups.length;
  if(columns===2){const prefix=[0];for(const g of groups)prefix.push(prefix.at(-1)+g.gap+g.rowsHeight);let diff=Infinity;for(let i=1;i<groups.length;i++){const left=prefix[i],right=prefix.at(-1)-left-groups[i].gap;if(left<=pageRoom&&right<=pageRoom&&Math.abs(left-right)<diff){split=i;diff=Math.abs(left-right);}}}
  const rows=[];let y=sheetMargin;groups.forEach((group,i)=>{if(i===split)y=sheetMargin;if(i!==0&&i!==split)y+=group.gap;const x=sheetMargin+(i>=split?width+gutter:0);for(const row of group.rows){rows.push({...row,x,y:y+row.size,color:settings.ink==='color'&&row.kind==='chord'?'#9b410d':row.kind==='meta'?'#414141':'#101010'});y+=row.height;}});return rows;
 });
}
function layoutSheets(songs,settings){
 const columns=settings.columns==='1'?[1]:settings.columns==='2'?[2]:[1,2];let best=null;
 for(const count of columns){const minimum=settings.size==='auto'?9:Number(settings.size),baseline=paginateSheets(songs,{...settings,size:minimum},count);let pages=baseline,size=minimum;
  if(settings.size==='auto')for(let candidate=minimum+.5;candidate<=22;candidate+=.5){const next=paginateSheets(songs,{...settings,size:candidate},count);if(next.length>baseline.length)break;pages=next;size=candidate;}
  if(!best||pages.length<best.pages.length||pages.length===best.pages.length&&size>best.size)best={pages,size,columns:count};
 }
 const pages=best?.pages||[];
 if(settings.size==='auto')for(const rows of pages){const used=Math.max(0,...rows.map(r=>r.y-sheetMargin+r.size*.24)),stretch=Math.min(1.45,used?pageRoom/used:1);if(stretch>1)for(const row of rows)row.y=sheetMargin+(row.y-sheetMargin)*stretch;}
 pages.format=best?{size:best.size,columns:best.columns}:null;return pages;
}
function drawSheet(rows,number){
 const ns='http://www.w3.org/2000/svg',svg=document.createElementNS(ns,'svg');svg.setAttribute('viewBox','0 0 '+sheetWidth+' '+sheetHeight);svg.setAttribute('role','img');svg.setAttribute('aria-label','Folha '+number);svg.setAttribute('class','a4Sheet');
 for(const row of rows)for(const run of row.runs||[{text:row.text,x:0,size:row.size}]){const el=document.createElementNS(ns,'text');for(const [attr,value]of Object.entries({x:row.x+run.x,y:row.y,'font-size':run.size,'font-family':row.family,'font-weight':row.bold?'bold':'normal',fill:row.color}))el.setAttribute(attr,value);el.setAttributeNS('http://www.w3.org/XML/1998/namespace','xml:space','preserve');el.textContent=run.text;svg.append(el);}return svg;
}
// Rasterize with the device's Arial rendering so PDF and preview have identical spacing.
async function sheetPDF(pages){
 const encoder=new TextEncoder(),parts=[],offsets=[0];let length=0;const bytes=s=>encoder.encode(s);
 function push(v){const chunk=typeof v==='string'?bytes(v):v;parts.push(chunk);length+=chunk.length;}
 function object(id,...data){offsets[id]=length;push(id+' 0 obj\n');data.forEach(push);push('\nendobj\n');}
 push('%PDF-1.4\n');object(1,'<< /Type /Catalog /Pages 2 0 R >>');object(2,'<< /Type /Pages /Count '+pages.length+' /Kids ['+pages.map((_,i)=>(3+i*3)+' 0 R').join(' ')+'] >>');
 for(let i=0;i<pages.length;i++){
  const id=3+i*3,canvas=document.createElement('canvas'),scale=4;canvas.width=Math.ceil(sheetWidth*scale);canvas.height=Math.ceil(sheetHeight*scale);const ctx=canvas.getContext('2d');ctx.scale(scale,scale);ctx.fillStyle='white';ctx.fillRect(0,0,sheetWidth,sheetHeight);
  for(const row of pages[i])for(const run of row.runs||[{text:row.text,x:0,size:row.size}]){ctx.font=(row.bold?'bold ':'')+run.size+'px '+row.family;ctx.fillStyle=row.color;ctx.fillText(run.text,row.x+run.x,row.y);}
  const jpeg=await new Promise((resolve,reject)=>canvas.toBlob(blob=>blob?resolve(blob):reject(Error('Não foi possível gerar a folha.')),'image/jpeg',.97)),pixels=new Uint8Array(await jpeg.arrayBuffer());
  object(id+2,'<< /Type /XObject /Subtype /Image /Width '+canvas.width+' /Height '+canvas.height+' /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length '+pixels.length+' >>\nstream\n',pixels,'\nendstream');const content='q '+sheetWidth+' 0 0 '+sheetHeight+' 0 0 cm /Sheet Do Q';object(id,'<< /Type /Page /Parent 2 0 R /MediaBox [0 0 '+sheetWidth+' '+sheetHeight+'] /Resources << /XObject << /Sheet '+(id+2)+' 0 R >> >> /Contents '+(id+1)+' 0 R >>');object(id+1,'<< /Length '+bytes(content).length+' >>\nstream\n',content,'\nendstream');canvas.width=canvas.height=1;
 }
 const xref=length;push('xref\n0 '+offsets.length+'\n0000000000 65535 f \n');for(let i=1;i<offsets.length;i++)push(String(offsets[i]).padStart(10,'0')+' 00000 n \n');push('trailer\n<< /Size '+offsets.length+' /Root 1 0 R >>\nstartxref\n'+xref+'\n%%EOF');return new Blob(parts,{type:'application/pdf'});
}
