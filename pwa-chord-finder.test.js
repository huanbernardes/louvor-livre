import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync,existsSync} from 'node:fs';

const read=name=>readFileSync(new URL('./'+name,import.meta.url),'utf8');

test('PWA is installable and chord finder is wired',()=>{
 const manifest=JSON.parse(read('manifest.webmanifest'));
 assert.equal(manifest.display,'standalone');
 assert.equal(manifest.start_url,'/#inicio');
 assert.ok(manifest.icons.some(icon=>icon.sizes==='512x512'));
 for(const icon of ['icon-192.png','icon-512.png','apple-touch-icon.png']){
  assert.ok(existsSync(new URL('./'+icon,import.meta.url)),icon);
 }
 const index=read('index.html'),build=read('build.js'),sw=read('offline-sw.js'),
  pwa=read('pwa-install.js'),finder=read('chord-finder.js'),app=read('app.js'),
  admin=read('site-pages.js'),catalog=read('public-catalog.js');
 assert.match(index,/rel="manifest"/);
 assert.match(index,/apple-touch-icon/);
 assert.match(index,/id="installApp"/);
 assert.match(build,/manifest\.webmanifest/);
 assert.match(build,/chord-finder\.js/);
 assert.match(build,/pwa-install\.js/);
 assert.match(sw,/manifest\.webmanifest/);
 assert.match(pwa,/beforeinstallprompt/);
 assert.match(pwa,/serviceWorker\.register\('\/sw\.js'/);
 assert.match(app,/admin'&&id==='buscar-cifra'\)chordFinderPage\(\)/);
 assert.match(admin,/#admin\/buscar-cifra/);
 assert.match(admin,/Criar página de avisos \(modelo\)/);
 assert.match(admin,/Usar barra sugerida/);
 assert.match(finder,/youtube\.com\/oembed/);
 assert.match(finder,/openChurchEditor\(null,\{prefill:/);
 assert.match(catalog,/options\.prefill\?\.title/);
});
