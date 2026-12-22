import assert from 'node:assert/strict';
import {test} from 'node:test';
import {writeFile,readFile,readdir} from 'node:fs/promises';
import {join} from 'node:path';
import {newSong} from '../src/domain.ts';
import {startChromePreview,until} from './chrome-preview.mjs';

test('CSV e backup de grupos: prévia, atomicidade, legado e mesclagem', {timeout:90000}, async t => {
 const c=await startChromePreview(t);
 const {command,evaluate,setValue,click,chooseFile,profile}=c;
 const key='jamhub:v1:songs';
 const raw=()=>evaluate(k=>localStorage.getItem(k),key);
 const data=async()=>JSON.parse(await raw());
 const fixture=async(name,text)=>{const path=join(profile,name);await writeFile(path,text);return path;};
 const exact=async(text,scope='body')=>{await until(()=>evaluate((text,scope)=>Boolean([...document.querySelectorAll(scope+' button')].find(b=>b.textContent.trim()===text&&b.getClientRects().length)),text,scope),'Botão '+text);await evaluate((text,scope)=>[...document.querySelectorAll(scope+' button')].find(b=>b.textContent.trim()===text&&b.getClientRects().length).click(),text,scope);};
 const shot=c.captureScreenshot;
 const group={id:'local-a',name:'Acústico',color:'azul'};
 const song={...newSong('Faixa existente','Artista','Antiga'),groups:['local-a'],status:'Dominada',lastPlayed:'2026-12-17T12:00:00.000Z',favoriteUrl:'https://www.cifraclub.com.br/a/b/'};
 const event={kind:'practice',songId:song.id,localDate:'2026-12-17',recordedAt:song.lastPlayed};
 const csv=await fixture('grupos.csv','Título;Artista;Grupos\r\nFaixa existente;Artista;ACUSTICO|Novo grupo\r\nMista;Artista;Acústico|Novo grupo|Recusado|Sem grupo|'+ 'x'.repeat(31)+'\r\nSem vínculo;Artista;\r\n');
 const loadCsv=async()=>{await chooseFile('[aria-label="Arquivo CSV da playlist"]',csv);await until(()=>evaluate(()=>Boolean(document.querySelector('.csv-review'))),'Prévia CSV');};
 const approve=async(name)=>evaluate(name=>[...document.querySelectorAll('.csv-unknown-groups label')].find(e=>e.textContent.trim()===name).querySelector('input').click(),name);
 const confirm=()=>exact('Confirmar importação','.csv-review');
 const openBackup=async()=>{await click('.data-tools:has(#repertoire-backup) summary');};
 const loadBackup=async(path)=>{await chooseFile('[aria-label="Arquivo de backup"]',path);await until(()=>evaluate(()=>Boolean(document.querySelector('.backup-review'))),'Prévia backup');};
 const replace=async()=>{await click('.backup-review .backup-replace summary');await exact('Substituir repertório','.backup-review');};
 await command('Emulation.setDeviceMetricsOverride',{width:1440,height:900,deviceScaleFactor:1,mobile:false});
 await command('Page.navigate',{url:c.origin});await until(()=>evaluate(()=>!!document.querySelector('nav')),'App');
 await evaluate((k,s,g,e)=>localStorage.setItem(k,JSON.stringify({version:3,songs:[s],groups:[g],events:[e]})),key,song,group,event);
 await command('Page.reload');await until(()=>evaluate(()=>!!document.querySelector('#play-now')),'Repertório');
 await exact('Biblioteca','nav');await click('.data-tools:has(#playlist-import) summary');await setValue('#playlist-name','CSV QA');
 const original=await raw();await loadCsv();assert.equal(await raw(),original);
 assert.match(await c.text('.csv-known-groups'),/Acústico/);assert.match(await c.text('.csv-unknown-groups'),/Novo grupo/);assert.match(await c.text('.csv-unknown-groups'),/Recusado/);assert.match(await c.text('.csv-invalid-groups'),/Sem grupo/);assert.match(await c.text('.csv-invalid-groups'),/xxxxxxxx/);
 await approve('Novo grupo');await exact('Cancelar importação','.csv-review');assert.equal(await raw(),original);
 await loadCsv();await approve('Novo grupo');await shot('qa-m4-csv-desktop');
 await command('Emulation.setDeviceMetricsOverride',{width:390,height:900,deviceScaleFactor:1,mobile:true});await until(()=>evaluate(()=>innerWidth===390),'Mobile');
 assert.ok(await evaluate(()=>document.documentElement.scrollWidth<=innerWidth));await evaluate(()=>document.querySelector('.csv-review').scrollIntoView({block:'center'}));await shot('qa-m4-csv-mobile');
 await evaluate(k=>{const set=Storage.prototype.setItem;window.qaQuota=true;Storage.prototype.setItem=function(name,value){if(window.qaQuota&&name===k)throw new DOMException('QA quota','QuotaExceededError');return set.call(this,name,value);};},key);
 await confirm();assert.equal(await raw(),original);
 assert.match(await c.text('#playlist-import [role=alert]'),/não foi possível/i);
 await evaluate(()=>{window.qaQuota=false;});if(!await evaluate(()=>Boolean(document.querySelector('.csv-review')))) {await loadCsv();await approve('Novo grupo');}
 await confirm();await until(async()=> (await data()).songs.length===3,'CSV confirmado');
 let stored=await data();assert.equal(stored.groups.length,2);const newId=stored.groups.find(g=>g.name==='Novo grupo').id;
 assert.deepEqual(stored.songs[0],{...song,groups:['local-a',newId],playlists:['Antiga','CSV QA']});
 assert.deepEqual(stored.songs.find(s=>s.title==='Mista').groups,['local-a',newId]);assert.deepEqual(stored.songs.find(s=>s.title==='Sem vínculo').groups,[]);assert.deepEqual(stored.events,[event]);
 assert.equal(stored.groups.some(g=>g.name==='Recusado'||g.name==='Sem grupo'),false);
 await loadCsv();await confirm();assert.deepEqual(await data(),stored);
 // Exporta realmente o JSON v3 e restaura o catálogo com equivalentes e vazios.
 await openBackup();await command('Page.setDownloadBehavior',{behavior:'allow',downloadPath:profile});
 await exact('Exportar backup','#repertoire-backup');const exported=await until(async()=> (await readdir(profile)).find(f=>/^jamhub-backup-.*\.json$/.test(f)),'Download backup');
 const exportedData=JSON.parse(await readFile(join(profile,exported),'utf8'));assert.equal(exportedData.version,3);assert.deepEqual(exportedData.groups,stored.groups);assert.deepEqual(exportedData.songs[0].groups,stored.songs[0].groups);assert.deepEqual(exportedData.events,[event]);
 const incoming={format:'jamhub-backup',version:3,groups:[{id:'remoto-a',name:'ACUSTICO',color:'verde'},{id:'vazio',name:'Vazio QA',color:'roxo'}],songs:[{...newSong('Faixa backup','Artista','Backup'),groups:['remoto-a']}],events:[]};
 const mergePath=await fixture('mescla-v3.json',JSON.stringify(incoming));await loadBackup(mergePath);await shot('qa-m4-backup-merge-mobile');await exact('Mesclar backup','.backup-review');
 stored=await data();assert.equal(stored.groups.find(g=>g.id==='local-a').color,'azul');assert.equal(stored.groups.some(g=>g.id==='remoto-a'),false);assert.ok(stored.groups.some(g=>g.id==='vazio'));assert.deepEqual(stored.songs.find(s=>s.title==='Faixa backup').groups,['local-a']);assert.deepEqual(stored.events,[event]);
 const conflict={...incoming,groups:[{id:'local-a',name:'Identidade diferente',color:'verde'}],songs:[]};const conflictPath=await fixture('conflito-v3.json',JSON.stringify(conflict));
 const beforeConflict=await raw();await loadBackup(conflictPath);assert.match(await c.text('.backup-merge-error'),/Conflito de identidade de grupo/);assert.equal(await evaluate(()=>[...document.querySelectorAll('.backup-review button')].some(b=>b.textContent==='Mesclar backup'&&!b.disabled)),false);await exact('Cancelar','.backup-review');assert.equal(await raw(),beforeConflict);
 // Rascunho anterior não deve reaproveitar mesmo ID com significado diferente após restauração.
 await exact('Selecionar músicas','.bulk-toolbar');await setValue('.bulk-group-actions select','local-a');
 await exact('Buscar','nav');await click('.add-track summary');await setValue('#manual-track-title','Rascunho QA');
 await evaluate(()=>[...document.querySelectorAll('.manual-group-picker label')].find(e=>e.textContent.trim()==='Acústico').querySelector('input').click());
 assert.equal(await evaluate(()=>document.querySelectorAll('.manual-group-picker input:checked').length),1);
 await exact('Biblioteca','nav');
 if(!await evaluate(()=>document.querySelector('.data-tools:has(#repertoire-backup)').open)) await openBackup();
 await loadBackup(conflictPath);await replace();
 assert.equal((await data()).groups[0].name,'Identidade diferente');
 // Biblioteca vazia não exibe massa. O cadastro deve ter sua antiga associação limpa.
 await exact('Buscar','nav');
 if(!await evaluate(()=>document.querySelector('.add-track').open)) await click('.add-track summary');
 assert.equal(await evaluate(()=>document.querySelectorAll('.manual-group-picker input:checked').length),0);
 await exact('Biblioteca','nav');if(!await evaluate(()=>document.querySelector('.data-tools:has(#repertoire-backup)').open)) await openBackup();
 const emptyPath=await fixture('vazio-v3.json',JSON.stringify({format:'jamhub-backup',version:3,groups:[],songs:[],events:[]}));
 await loadBackup(emptyPath);await replace();assert.deepEqual((await data()).groups,[]);assert.deepEqual((await data()).songs,[]);
 await loadBackup(join(profile,exported));await replace();assert.deepEqual((await data()).groups,exportedData.groups);assert.deepEqual((await data()).events,[event]);
 const oldSong={...song,groups:['Emo e Rock']};
 for(const version of [1,2]) {const oldPath=await fixture('legado-'+version+'.json',JSON.stringify({format:'jamhub-backup',version,songs:[oldSong],...(version===2?{events:[event]}:{})}));await loadBackup(oldPath);await replace();stored=await data();assert.equal(stored.groups.length,3);assert.deepEqual(stored.songs,[oldSong]);assert.deepEqual(stored.events,version===2?[event]:[]);}
 // Divergência real de snapshot enquanto CSV está em prévia: não preservar aprovação velha.
 await click('.data-tools:has(#playlist-import) summary');await loadCsv();
 const externallyChanged=JSON.stringify({...await data(),groups:[...(await data()).groups,{id:'externo',name:'Externo QA',color:'rosa'}]});
 await evaluate((k,v)=>localStorage.setItem(k,v),key,externallyChanged);await confirm();
 assert.equal(await raw(),externallyChanged);assert.match(await c.text('#playlist-import [role=alert]'),/mudaram desde a prévia/);
 await command('Page.reload');await until(()=>evaluate(()=>!!document.querySelector('nav')),'Reload');assert.deepEqual((await data()).events,[event]);assert.deepEqual(c.errors,[]);
 console.log('PASS CSV autorização/recusa/cancelamento/quota/reimportação, backup v3/legado e conflito');
});
