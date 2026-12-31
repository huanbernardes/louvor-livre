import test from 'node:test';import assert from 'node:assert/strict';
import {slugify,songSlug,parseSongPath,resolveSongPath} from './song-slug.js';
test('slug sem acento, minusculo, hifen',()=>{
 assert.equal(slugify('Thalles Roberto'),'thalles-roberto');
 assert.equal(slugify('Arde Outra Vez!'),'arde-outra-vez');
 assert.equal(slugify('Santo Espírito (Ao Vivo)'),'santo-espirito-ao-vivo');
});
test('endereco artista/titulo',()=>{
 assert.equal(songSlug({id:'1',artist:'Thalles Roberto',title:'Arde Outra Vez'}),'/thalles-roberto/arde-outra-vez');
});
test('sem artista continua abrindo',()=>{
 const s={id:'2',artist:'',title:'Boa Parte'};
 assert.equal(songSlug(s),'/sem-artista/boa-parte');
 assert.equal(resolveSongPath('/sem-artista/boa-parte',[s]),s);
});
test('duplicados nao abrem um no lugar do outro',()=>{
 const a={id:'a1',artist:'X',title:'Y'},b={id:'b2',artist:'X',title:'Y'};
 assert.notEqual(songSlug(a,[a,b]),songSlug(b,[a,b]));
 assert.equal(resolveSongPath(songSlug(a,[a,b]),[a,b]),a);
 assert.equal(resolveSongPath(songSlug(b,[a,b]),[a,b]),b);
});
test('reservados nao sao musica',()=>{
 for(const p of ['/api/band','/sw.js','/inicio/x','/musicas/abc'])assert.equal(parseSongPath(p),null,p);
});
test('titulo mudou: slug novo resolve, id interno intacto',()=>{
 const s={id:'9',artist:'A',title:'Novo Título'};
 assert.equal(resolveSongPath('/a/novo-titulo',[s]).id,'9');
});
test('navegacao: sair da musica volta para /#tela (regra do slug-link)',async()=>{
 const src=await import('node:fs').then(fs=>fs.readFileSync(new URL('./slug-link.js',import.meta.url),'utf8'));
 assert.match(src,/replaceState\(null,'','\/'\+location\.hash\)/);
 assert.match(src,/addEventListener\('popstate'/);
 assert.match(src,/Música não encontrada/);
});
