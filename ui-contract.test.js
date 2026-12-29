import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';

const read=name=>readFileSync(new URL('./'+name,import.meta.url),'utf8');

test('admin, navigation editor and search actions stay wired to their routes',()=>{
 const app=read('app.js'),admin=read('site-pages.js'),editor=read('site-navigation-admin.js'),
  search=read('search-page.js'),index=read('index.html'),build=read('build.js'),
  bulk=read('category-bulk.js'),rehearsal=read('rehearsal.js');

 // Rotas do painel e da categorização em lote.
 assert.match(app,/page==='admin'&&id==='categorias'\)categoryBulkPage\(\)/);
 assert.match(app,/page==='admin'\)siteAdminPage\(\)/);
 assert.match(app,/page==='paginas'\)sitePagesPage\(id\)/);
 assert.match(admin,/#admin\/categorias/);
 assert.match(bulk,/bandApi\('\/song-categories'/);
 assert.match(build,/category-bulk\.js/);

 // Menu lateral do desktop alcança Páginas e Administração.
 assert.match(index,/href="#paginas"/);
 assert.match(index,/href="#admin"/);

 // Editor da barra salva ids, revisão e aparência, e avisa a barra para atualizar.
 assert.match(editor,/bandApi\('\/site-navigation\/manage'\)/);
 assert.match(editor,/method:'PUT',body:\{ids:selected,revision:config\.revision,appearance:/);
 assert.match(editor,/louvor-site-navigation-refresh/);
 assert.match(admin,/\/site-navigation\/undo/);
 assert.match(admin,/\/site-pages\/export/);
 assert.match(admin,/\/site-pages\/import/);
 assert.match(admin,/\/site-pages\/restore/);

 // Busca oferece adicionar ao repertório/setlist e favoritar em cada resultado.
 assert.match(search,/openSearchSongDestination/);
 assert.match(search,/favoriteButton\(song,searchFavoriteScope\)/);
 assert.match(search,/Repertório da igreja/);

 // Páginas formatadas sem HTML cru e com cópia offline.
 assert.match(admin,/sitePageContent\(data\.content\)/);
 assert.doesNotMatch(admin,/innerHTML\s*=\s*data\.content/);
 assert.match(admin,/louvor\.site-pages\.v1/);

 // Pedal Bluetooth: PageUp/PageDown e setas rolam a cifra fora de campos.
 assert.match(rehearsal,/'PageDown','PageUp','ArrowDown','ArrowUp'/);
 assert.match(rehearsal,/input,select,textarea/);
});
