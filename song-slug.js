const RESERVED=new Set(['api','sw.js','manifest.webmanifest','favicon.ico','icon-192.png','icon-512.png','apple-touch-icon.png','inicio','buscar','cultos','conta','musicas','louvores','favoritos','estudio','equipe','ajustes','admin','paginas','imprimir','ajuda','aprender','livros','visao','palco','medley','igreja','publicada','setlist-song','assets','dist']);
export function slugify(text){
 return String(text||'').normalize('NFD').replace(/[\u0300-\u036f]/g,'')
  .toLowerCase().replace(/[^a-z0-9]+/g,'-').replace(/^-+|-+$/g,'')||'musica';
}
export function songSlug(song,all=[]){
 const artist=slugify(song.artist||'sem-artista'),title=slugify(song.title);
 const dup=all.filter(s=>s.id!==song.id&&slugify(s.artist||'sem-artista')===artist&&slugify(s.title)===title);
 return '/'+artist+'/'+title+(dup.length?'-'+slugify(song.id):'');
}
export function parseSongPath(pathname){
 const parts=String(pathname||'').split('/').filter(Boolean);
 if(parts.length!==2||RESERVED.has(parts[0]))return null;
 return {artist:parts[0],title:parts[1]};
}
export function resolveSongPath(pathname,songs=[]){
 const parsed=parseSongPath(pathname);if(!parsed)return null;
 return songs.find(s=>songSlug(s,songs)==='/'+parsed.artist+'/'+parsed.title)||null;
}
if(typeof window!=='undefined'){window.songSlug=songSlug;window.parseSongPath=parseSongPath;window.resolveSongPath=resolveSongPath;window.slugifySong=slugify}
