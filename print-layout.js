// Todas as medidas estão em pontos. Prévia, impressora e PDF usam as mesmas páginas.
const sheetWidth = 595.28, sheetHeight = 841.89, sheetMargin = 22.68, gutter = 18;
const columnWidth = (sheetWidth - 2 * sheetMargin - gutter) / 2;
const pageRoom = sheetHeight - 2 * sheetMargin;
const monoFont = '"Courier New", monospace';
const printMeasure = document.createElement('canvas').getContext('2d');

function sheetLine(text, size, kind = 'lyric') {
  const bold = ['chord','title','section'].includes(kind);
  const family = ['title','meta'].includes(kind) ? 'Arial, sans-serif' : monoFont;
  return {text, size, kind, family, bold, height:size * 1.26};
}
function wrapHeading(text, size, kind) {
  const line = sheetLine('', size, kind);
  printMeasure.font = (line.bold ? 'bold ' : '') + size + 'px ' + line.family;
  const result = [];
  let part = '';
  for (const char of text) {
    if (part && printMeasure.measureText(part + char).width > columnWidth - 2) {
      const space = part.lastIndexOf(' ');
      result.push({...line, text:space > 0 ? part.slice(0,space) : part});
      part = space > 0 ? part.slice(space + 1) : '';
    }
    part += char;
  }
  if (part) result.push({...line, text:part});
  return result;
}
function chartGroups(song, settings) {
  const size = Number(settings.size), groups = [];
  const title = wrapHeading(song.title, 15, 'title');
  const meta = wrapHeading([song.artist, chartInfo(song), song.printNote].filter(Boolean).join(' · '), 8.5, 'meta');
  let pending = [...title, ...meta];
  let previousGap = size, pendingChord = null;
  const base = idx(song.versions[song.version].key), key = playingKey(song);
  const delta = base >= 0 && key ? idx(key) - base : 0;
  const capacity = Math.max(1, Math.floor(columnWidth / (size * 0.601)));
  function add(rows) {
    groups.push({gap:previousGap, rows:[...pending,...rows]});
    previousGap = 0;
    pending = [];
  }
  // Break both rows at the same character offset, keeping whole chords together.
  function pair(chords, lyrics) {
    let chord = settings.mode === 'lyrics' ? '' : chords;
    let lyric = settings.mode === 'chords' ? '' : lyrics;
    while (chord.trimEnd() || lyric.trimEnd()) {
      let cut = capacity;
      if (chord[cut] && /\S/.test(chord[cut]) && /\S/.test(chord[cut-1])) {
        const before = chord.slice(0,cut).match(/\S+$/);
        if (before && before.index > 0) cut = before.index;
      } else if (lyric.length > cut && /\S/.test(lyric[cut]) && /\S/.test(lyric[cut-1])) {
        const stop = lyric.slice(0,cut).lastIndexOf(' ') + 1;
        if (stop >= capacity * 0.55 && !(chord[stop] && /\S/.test(chord[stop]) && /\S/.test(chord[stop-1]))) cut = stop;
      }
      const rows = [];
      if (chord.slice(0,cut).trim()) rows.push(sheetLine(chord.slice(0,cut).trimEnd(),size,'chord'));
      if (lyric.slice(0,cut).trim()) rows.push(sheetLine(lyric.slice(0,cut).trimEnd(),size));
      if (rows.length) add(rows);
      chord = chord.slice(cut); lyric = lyric.slice(cut);
    }
  }
  function flush(){if(pendingChord !== null) pair(pendingChord,''); pendingChord = null}
  for (let line of parse(song.versions[song.version])) {
    if (!line.trim()) {flush();previousGap = size * 0.65;continue}
    const section = line.match(/^\s*(\[[^\]]+\])\s*/);
    if (section) {
      flush();
      if(pending.some(row => row.kind === 'section')) add([]);
      pending.push(...wrapHeading(section[1],size,'section'));
      line = line.slice(section[0].length);
      if(!line.trim())continue;
    }
    if (line.includes('\x01')) {
      flush(); pendingChord = visual(line,delta,key).textContent;
    } else {
      const tab = /^\s*[eBGDAE]?\s*\|[-\d]/i.test(line);
      if (tab) {flush();if(settings.mode==='full')pair('',line)}
      else {pair(pendingChord || '',line);pendingChord = null}
    }
  }
  flush();
  if (pending.length) add([]);
  return groups;
}
function layoutSheets(songs, settings) {
  const sheets = [];
  let page = [], height = 0, column = 0;
  function newPage(){if(page.length)sheets.push(page);page=[];height=0;column=0}
  for(const song of songs) {
    if(!hasChart(song))continue;
    if(settings.flow==='separate')newPage();
    for(const group of chartGroups(song,settings)){
      const rowsHeight=group.rows.reduce((sum,row)=>sum+row.height,0);
      if(height && height+group.gap+rowsHeight>pageRoom) {
        if(column) newPage(); else {height=0;column=1}
      }
      const gap=height?group.gap:0;
      page.push({...group,rowsHeight,gap,column});
      height+=gap+rowsHeight;
    }
  }
  newPage();
  // Balance each final sheet without moving a chord away from its lyric.
  return sheets.map(groups=>{
    const prefix=[0];
    for(const group of groups)prefix.push(prefix.at(-1)+group.gap+group.rowsHeight);
    let best=groups.findIndex(g=>g.column===1);
    if(best<0)best=groups.length;
    let diff=Infinity;
    for(let i=1;i<groups.length;i++){
      const left=prefix[i],right=prefix.at(-1)-left-groups[i].gap;
      if(left<=pageRoom && right<=pageRoom && Math.abs(left-right)<diff){
        best=i;diff=Math.abs(left-right);
      }
    }
    const rows=[];let y=sheetMargin;
    groups.forEach((group,i)=>{
      if(i===best)y=sheetMargin;
      if(i!==0&&i!==best)y+=group.gap;
      const x=sheetMargin+(i>=best?columnWidth+gutter:0);
      for(const row of group.rows){
        const color=settings.ink==='color'&&row.kind==='chord'?'#9b410d':row.kind==='meta'?'#414141':'#101010';
        rows.push({...row,x,y:y+row.size,color});
        y+=row.height;
      }
    });
    return rows;
  });
}
function drawSheet(rows, number) {
  const ns='http://www.w3.org/2000/svg', svg=document.createElementNS(ns,'svg');
  svg.setAttribute('viewBox','0 0 '+sheetWidth+' '+sheetHeight);
  svg.setAttribute('role','img');svg.setAttribute('aria-label','Folha '+number);
  svg.setAttribute('class','a4Sheet');
  for(const row of rows){
    const el=document.createElementNS(ns,'text');
    for(const [attr,value] of Object.entries({x:row.x,y:row.y,'font-size':row.size,'font-family':row.family,'font-weight':row.bold?'bold':'normal',fill:row.color})) el.setAttribute(attr,value);
    el.setAttributeNS('http://www.w3.org/XML/1998/namespace','xml:space','preserve');el.textContent=row.text;svg.append(el);
  }
  return svg;
}

// PDF com fontes padrão e texto selecionável. Caracteres fora de WinAnsi
// são desenhados como imagem apenas nas páginas que precisam deles.
async function sheetPDF(pages) {
  const encoder=new TextEncoder(), parts=[], offsets=[0];
  const bytes=s=>encoder.encode(s);
  let length=0;
  function push(v){const chunk=typeof v==='string'?bytes(v):v;parts.push(chunk);length+=chunk.length}
  function object(id,...data){offsets[id]=length;push(id+' 0 obj\n');data.forEach(push);push('\nendobj\n')}
  const fonts=['Courier','Courier-Bold','Helvetica','Helvetica-Bold'];
  push('%PDF-1.4\n');object(1,'<< /Type /Catalog /Pages 2 0 R >>');
  object(2,'<< /Type /Pages /Count '+pages.length+' /Kids ['+pages.map((_,i)=>(7+i*3)+' 0 R').join(' ')+'] >>');
  fonts.forEach((f,i)=>object(i+3,'<< /Type /Font /Subtype /Type1 /BaseFont /'+f+' /Encoding /WinAnsiEncoding >>'));
  const round=n=>Number(n.toFixed(3));
  const extras='€\u0081‚ƒ„…†‡ˆ‰Š‹Œ\u008dŽ\u008f\u0090‘’“”•–—˜™š›œ\u009džŸ';
  function winAnsi(text){
    const codes=[];
    for(const ch of text){const cp=ch.codePointAt(0), e=extras.indexOf(ch);
      if(cp<128 || (cp>=160&&cp<=255))codes.push(cp);else if(e>=0)codes.push(128+e);else return null;
    }
    return codes.map(n=>n.toString(16).padStart(2,'0')).join('');
  }
  for(let i=0;i<pages.length;i++){
    const id=7+i*3,rows=pages[i], encoded=rows.map(r=>winAnsi(r.text));
    let content,resources;
    if(encoded.includes(null)){
      const canvas=document.createElement('canvas'), scale=3;canvas.width=Math.ceil(sheetWidth*scale);canvas.height=Math.ceil(sheetHeight*scale);
      const ctx=canvas.getContext('2d');ctx.scale(scale,scale);ctx.fillStyle='white';ctx.fillRect(0,0,sheetWidth,sheetHeight);
      for(const row of rows){ctx.font=(row.bold?'bold ':'')+row.size+'px '+row.family;ctx.fillStyle=row.color;ctx.fillText(row.text,row.x,row.y)}
      const jpeg=await new Promise(resolve=>canvas.toBlob(resolve,'image/jpeg',0.96));
      const pixels=new Uint8Array(await jpeg.arrayBuffer());
      object(id+2,'<< /Type /XObject /Subtype /Image /Width '+canvas.width+' /Height '+canvas.height+' /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length '+pixels.length+' >>\nstream\n',pixels,'\nendstream');
      resources='/XObject << /Sheet '+(id+2)+' 0 R >>';
      content='q '+sheetWidth+' 0 0 '+sheetHeight+' 0 0 cm /Sheet Do Q';
    }else{
      object(id+2,'null');
      resources='/Font << '+fonts.map((_,n)=>'/F'+n+' '+(n+3)+' 0 R').join(' ')+' >>';
      content=rows.map((r,n)=>{
        const font=(r.family===monoFont?0:2)+(r.bold?1:0);
        const rgb=r.color.slice(1).match(/../g).map(v=>round(parseInt(v,16)/255)).join(' ');
        return 'BT '+rgb+' rg /F'+font+' '+r.size+' Tf '+round(r.x)+' '+round(sheetHeight-r.y)+' Td <'+encoded[n]+'> Tj ET';
      }).join('\n');
    }
    object(id,'<< /Type /Page /Parent 2 0 R /MediaBox [0 0 '+sheetWidth+' '+sheetHeight+'] /Resources << '+resources+' >> /Contents '+(id+1)+' 0 R >>');
    object(id+1,'<< /Length '+bytes(content).length+' >>\nstream\n',content,'\nendstream');
  }
  const xref=length;
  push('xref\n0 '+offsets.length+'\n0000000000 65535 f \n');
  for(let i=1;i<offsets.length;i++)push(offsets[i]===undefined?'0000000000 00000 f \n':String(offsets[i]).padStart(10,'0')+' 00000 n \n');
  push('trailer\n<< /Size '+offsets.length+' /Root 1 0 R >>\nstartxref\n'+xref+'\n%%EOF');
  return new Blob(parts,{type:'application/pdf'});
}
