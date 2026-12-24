export function normalizedSongText(value){return String(value||'').normalize('NFD').replace(/\p{M}/gu,'').toLocaleLowerCase('pt-BR').replace(/[^\p{L}\p{N}]+/gu,' ').trim()}
export function songCategory(tag){
 const value=normalizedSongText(tag);
 if(value==='louvor')return 'Louvor';
 if(value==='adoracao')return 'Adoração';
 return '';
}
export function songIdentity(song){return normalizedSongText(song.title)+'|'+normalizedSongText(song.artist)}
export function duplicateSong(songs,song,excluded=song.id){const identity=songIdentity(song);return songs.find(other=>other.id!==excluded&&songIdentity(other)===identity)}
export function assertUniqueSong(songs,song,excluded=song.id){const duplicate=duplicateSong(songs,song,excluded);if(duplicate)throw Object.assign(Error('Esta música já existe: '+duplicate.title+'. Abra a existente para reunir as versões.'),{status:409,code:'DUPLICATE_SONG',duplicate:{id:duplicate.id,title:duplicate.title,artist:duplicate.artist}})}

export function soundingSongKey(form,capo=0){const match=/^([A-G])([#b]?)(m?)$/.exec(form||'');if(!match)return form||'';const root={C:0,D:2,E:4,F:5,G:7,A:9,B:11}[match[1]]+(match[2]==='#'?1:match[2]==='b'?-1:0);return ['C','Db','D','Eb','E','F','F#','G','Ab','A','Bb','B'][(root+Number(capo)+12)%12]+match[3]}
