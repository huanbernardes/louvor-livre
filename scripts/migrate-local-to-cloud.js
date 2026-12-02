import {readFile,stat} from 'node:fs/promises';
import path from 'node:path';
import {createCloudStorage} from '../cloud-storage.js';
import {validate} from '../dist/server/validate.js';
const directory=path.resolve('.data'),source=JSON.parse(await readFile(path.join(directory,'database.json'),'utf8'));
if(source.format!==1||!Array.isArray(source.users)||!Array.isArray(source.bands)||!Array.isArray(source.media))throw Error('Banco local inválido.');
for(const band of source.bands)validate(band.state);
const storage=createCloudStorage(),target=await storage.load();
if(target.users.length||target.bands.length||target.media.length)throw Error('A nuvem já tem dados. A migração inicial não substitui um banco existente.');
for(const record of source.media){if(!/^[\w-]+\.audio$/.test(record.file))throw Error('Nome de áudio inválido.');const info=await stat(path.join(directory,'audio',record.file));if(info.size>storage.maximumAudioBytes)throw Error('Existe uma faixa maior que o limite da nuvem. A migração foi interrompida sem substituir o banco.');}
const copied=structuredClone(source);delete copied.sessions;delete copied.attempts;
for(let i=0;i<copied.media.length;i++){
 const record=copied.media[i],blob=await readFile(path.join(directory,'audio',record.file)),file=record.bandId+'/'+record.id+'.audio',url=await storage.signUpload(file);
 const answer=await fetch(url,{method:'PUT',headers:{'content-type':record.type||'application/octet-stream'},body:blob});if(!answer.ok)throw Error('Falha no envio de um áudio. Nenhum banco foi substituído.');record.file=file;record.size=blob.length;
 console.log('Áudio '+(i+1)+' de '+copied.media.length+' copiado.');
}
await storage.transaction(next=>{if(next.users.length||next.bands.length||next.media.length)throw Error('A nuvem recebeu novos dados. Migração cancelada.');Object.assign(next,copied,{sessions:{},attempts:{}})});
console.log('Migração concluída: '+copied.bands.length+' banda(s), '+copied.users.length+' conta(s), '+copied.media.length+' áudio(s). O original local foi preservado.');
