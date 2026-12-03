import {readFile,writeFile,mkdir} from 'node:fs/promises';
const html=await readFile('index.html','utf8'),css=(await Promise.all(['style.css','design.css'].map(name=>readFile(name,'utf8')))).join('\n');
const scripts=await Promise.all(['chart.js','song-links.js','store.js','band-notes.js','guide-contract.js','guitar-guide.js','app.js','editor.js','portal.js','print-layout.js','print-studio.js','audio-edit.js','studio-click.js','studio-pitch.js','studio-core.js','studio.js','studio-export.js','studio-tools.js','studio-pitch-ui.js','studio-timeline.js','community.js','preparation.js','rehearsal.js'].map(name=>readFile(name,'utf8')));
scripts.unshift('const studioDSPSource='+JSON.stringify(await readFile('vendor/soundtouch.bundle.js','utf8'))+';');
const page=html.replace('<!--STYLE-->',()=>'<style>'+css+'</style>').replace('<!--APP-->',()=>'<script>'+scripts.join('\n')+'</script>');
await mkdir('dist/server',{recursive:true});
// Reuse the same data validation in the browser and the self-hosted API.
const storeSource=await readFile('store.js','utf8'),linksSource=await readFile('song-links.js','utf8');
await writeFile('dist/server/validate.js',linksSource.slice(0,linksSource.indexOf('function hasChart'))+'\n'+storeSource.slice(0,storeSource.indexOf('let db,stored'))+'\n'+await readFile('audio-edit.js','utf8')+'\nexport {validate,validateAudioEdits};\n');
await writeFile('dist/server/index.js','const PAGE='+JSON.stringify(page)+';\n'+(await Promise.all(['guide-contract.js','guide-api.js','worker.js'].map(file=>readFile(file,'utf8')))).join('\n'));
await writeFile('Louvor.html',page);
await mkdir('dist/public',{recursive:true});
await writeFile('dist/public/index.html',page);
