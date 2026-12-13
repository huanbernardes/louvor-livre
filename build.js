import {readFile,writeFile,mkdir} from 'node:fs/promises';
import {createHash} from 'node:crypto';
import {build} from 'esbuild';
const html=await readFile('index.html','utf8'),css=(await Promise.all(['style.css','design.css','song-screen.css','app-pages.css','medley.css','app-shell.css'].map(name=>readFile(name,'utf8')))).join('\n');
const scripts=await Promise.all(['chart.js','song-links.js','voice-guide-core.js','package-core.js','store.js','band-notes.js','guide-contract.js','guitar-guide.js','app.js','editor.js','portal.js','print-layout.js','print-studio.js','audio-edit.js','studio-beat-grid.js','studio-click.js','studio-pitch.js','studio-core.js','studio-blocks.js','studio-media.js','studio.js','audio-metadata.js','song-details.js','package-ui.js','sample-bank.js','studio-export.js','guide-recognition.js','studio-pitch-ui.js','studio-timeline.js','community.js','music-practice.js','band-dashboard.js','app-pages-service.js','medley-service.js','app-screen.js','song-screen.js','public-catalog.js','musician-panel.js','batch-charts.js','offline-band.js','preparation.js','portable-service.js','rehearsal.js'].map(name=>readFile(name,'utf8')));
const reactSong=await build({entryPoints:['react-song.jsx'],bundle:true,write:false,format:'iife',globalName:'LouvorSongUI',minify:true,define:{'process.env.NODE_ENV':'"production"'},target:['es2020']});
scripts.unshift(reactSong.outputFiles[0].text.replace(/<\/script/gi,'<\\/script'));
scripts.unshift('const studioDSPSource='+JSON.stringify(await readFile('vendor/soundtouch.bundle.js','utf8'))+';');
let page=html.replace('<!--STYLE-->',()=>'<style>'+css+'</style>').replace('<!--APP-->',()=>'<script>'+scripts.join('\n')+'</script>');
const shellVersion=createHash('sha256').update(page).digest('hex').slice(0,16);page=page.replace('LOUVOR_OFFLINE_VERSION_PLACEHOLDER',shellVersion);
await mkdir('dist/server',{recursive:true});
// Reuse the same data validation in the browser and the self-hosted API.
const storeSource=await readFile('store.js','utf8'),linksSource=await readFile('song-links.js','utf8');
await writeFile('dist/server/validate.js',linksSource.slice(0,linksSource.indexOf('function hasChart'))+'\n'+await readFile('voice-guide-core.js','utf8')+'\n'+await readFile('package-core.js','utf8')+'\n'+storeSource.slice(0,storeSource.indexOf('let db,stored'))+'\n'+await readFile('audio-edit.js','utf8')+'\nexport {validate,validateAudioEdits};\n');
await writeFile('dist/server/index.js','const PAGE='+JSON.stringify(page)+';\n'+(await Promise.all(['guide-contract.js','guide-api.js','worker.js'].map(file=>readFile(file,'utf8')))).join('\n'));
await writeFile('Louvor.html',page);
await mkdir('dist/public',{recursive:true});
await writeFile('dist/public/index.html',page);
await writeFile('dist/public/sw.js',(await readFile('offline-sw.js','utf8')).replace('LOUVOR_SW_VERSION_PLACEHOLDER',shellVersion));
