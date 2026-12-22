import assert from 'node:assert/strict';
import {test} from 'node:test';
import {newSong} from '../src/domain.ts';
import {startChromePreview,until} from './chrome-preview.mjs';

test('gestão de grupos com teclado, reflow e sem rede', {timeout:60000}, async t => {
 const c=await startChromePreview(t);
 const {command,evaluate,setValue,click}=c;
 const key='jamhub:v1:songs';
 const colors=['verde','azul','roxo','laranja','rosa','cinza'];
 const catalog=colors.map((color,i)=>({id:'g'+i,name:i===5?'Nome muito longo para um grupo':color,color}));
 const track={...newSong('Faixa sintética QA','Artista','QA'),groups:catalog.map(g=>g.id)};
 const initial=JSON.stringify({version:3,songs:[track],groups:catalog,events:[]});
 const exact=async(text,scope='body')=>{await until(()=>evaluate((text,scope)=>Boolean([...document.querySelectorAll(scope+' button')].find(b=>b.textContent.trim()===text&&b.getClientRects().length)),text,scope),'Botão '+text);await evaluate((text,scope)=>[...document.querySelectorAll(scope+' button')].find(b=>b.textContent.trim()===text&&b.getClientRects().length).click(),text,scope);};
 const resize=async(width,deviceScaleFactor=1)=>{await command('Emulation.setDeviceMetricsOverride',{width,height:900,deviceScaleFactor,mobile:false});await until(()=>evaluate(w=>innerWidth===w,width),'Viewport '+width);assert.ok(await evaluate(()=>document.documentElement.scrollWidth<=innerWidth),'Sem overflow horizontal '+width);};
 const shot=c.captureScreenshot;
 const keyPress=async(key,code,num)=>{await command('Input.dispatchKeyEvent',{type:'keyDown',key,code,windowsVirtualKeyCode:num,...(key==='Enter'?{text:'\r'}:{})});await command('Input.dispatchKeyEvent',{type:'keyUp',key,code,windowsVirtualKeyCode:num});};
 await command('Emulation.setDeviceMetricsOverride',{width:1440,height:900,deviceScaleFactor:1,mobile:false});
 await command('Page.navigate',{url:c.origin});await until(()=>evaluate(()=>!!document.querySelector('nav')),'App');
 await evaluate((k,v)=>localStorage.setItem(k,v),key,initial);await command('Page.reload');await until(()=>evaluate(()=>!!document.querySelector('#play-now')),'Repertório');
 await exact('Biblioteca','nav');await click('.group-management summary');
 assert.equal(await evaluate(()=>getComputedStyle(document.querySelector('.group-management')).backgroundColor),'rgb(30, 29, 27)');
 assert.equal(await evaluate(()=>getComputedStyle(document.querySelector('.track-row .track')).color),'rgb(243, 240, 233)');
 for (const width of [320,390,1440]) {
   await resize(width);
   assert.ok(await evaluate(()=>{
     const rows=[...document.querySelectorAll('.repertoire-results .track')];
     return rows.every(row=>row.getBoundingClientRect().height>=64 && [...row.querySelectorAll('.group-badge')].every(badge=>badge.scrollWidth<=badge.clientWidth+1));
   }),'Linhas e etiquetas legíveis '+width);
   await evaluate(()=>document.querySelector('.repertoire-results').scrollIntoView({block:'start'}));await shot('grupos-lista-'+width);
 }
 for(const [width,dpr,name] of [[768,1,'tablet'],[720,2,'reflow-200-equivalente'],[1440,1,'desktop']]) {
   await resize(width,dpr);
   assert.equal(await evaluate(()=>[...document.querySelectorAll('.group-management button')].every(b=>b.getBoundingClientRect().height>=44)),true);
   await evaluate(()=>document.querySelector('.group-management').scrollIntoView({block:'start'}));await shot('qa-m5-'+name);
 }
 // Observa APIs de rede da página e bloqueia a rede do navegador durante a gestão.
 await evaluate(()=>{
   window.qaRequests=[];
   const fetchOriginal=window.fetch;
   window.fetch=(...args)=>{window.qaRequests.push(['fetch',String(args[0])]);return fetchOriginal(...args);};
   const openOriginal=XMLHttpRequest.prototype.open;
   XMLHttpRequest.prototype.open=function(method,url,...rest){window.qaRequests.push(['xhr',String(url)]);return openOriginal.call(this,method,url,...rest);};
   const beaconOriginal=navigator.sendBeacon.bind(navigator);
   navigator.sendBeacon=(url,data)=>{window.qaRequests.push(['beacon',String(url)]);return beaconOriginal(url,data);};
   performance.clearResourceTimings();
 });
 await command('Network.enable');
 await command('Network.emulateNetworkConditions',{offline:true,latency:0,downloadThroughput:0,uploadThroughput:0});
 await until(()=>evaluate(()=>navigator.onLine===false),'Modo offline');
 await evaluate(()=>document.querySelector('.group-management summary').focus());
 await keyPress('Tab','Tab',9);
 await until(()=>evaluate(()=>document.activeElement?.textContent==='Novo grupo'),'Tab para Novo grupo');
 assert.ok(await evaluate(()=>document.activeElement.matches(':focus-visible')));
 await keyPress('Enter','Enter',13);await until(()=>c.focusIs('.group-editor input'),'Foco nome');
 await command('Accessibility.enable');const tree=await command('Accessibility.getFullAXTree');
 for (const name of ['Nome do grupo','Cor do grupo','Criar grupo','Cancelar grupo']) assert.ok(tree.nodes.some(node=>!node.ignored&&node.name?.value===name),name);
 await keyPress('Enter','Enter',13);assert.ok(await evaluate(()=>Boolean(document.querySelector('.group-editor [role=alert]'))));assert.equal(await evaluate(()=>document.querySelector('.group-editor input').getAttribute('aria-invalid')),'true');
 await setValue('.group-editor input','Operação offline');
 await keyPress('Tab','Tab',9);await until(()=>c.focusIs('.group-editor select'),'Tab para cor');
 await keyPress('Tab','Tab',9);await until(()=>evaluate(()=>document.activeElement?.textContent==='Criar grupo'),'Tab para criar');
 await keyPress('Enter','Enter',13);await until(()=>evaluate(()=>document.activeElement?.textContent==='Novo grupo'),'Foco retorno');
 assert.match(await c.text('.group-management [role=status]'),/Grupo criado/);
 await click('[aria-label="Editar grupo Operação offline"]');await setValue('.group-editor input','Renomeado offline');await keyPress('Enter','Enter',13);
 await until(()=>evaluate(()=>Boolean(document.querySelector('[aria-label="Editar grupo Renomeado offline"]'))),'Grupo renomeado');
 await click('.track');await click('.track-tools > details:has(.song-group-editor) > summary');await exact('Editar grupos','.song-group-editor');
 await evaluate(()=>[...document.querySelectorAll('.song-group-editor label')].find(b=>b.textContent.trim()==='Renomeado offline').querySelector('input').click());
 await exact('Salvar associações','.song-group-editor');let data=await evaluate(k=>JSON.parse(localStorage.getItem(k)),key);
 const offlineId=data.groups.find(g=>g.name==='Renomeado offline').id;assert.ok(data.songs[0].groups.includes(offlineId));
 await click('[aria-label="Excluir grupo Renomeado offline"]');await exact('Confirmar exclusão','.group-management');
 data=await evaluate(k=>JSON.parse(localStorage.getItem(k)),key);assert.deepEqual(data.groups,catalog);assert.deepEqual(data.songs,[track]);
 assert.deepEqual(await evaluate(()=>window.qaRequests),[]);
 assert.deepEqual(await evaluate(()=>performance.getEntriesByType('resource').filter(r=>new URL(r.name).origin!==location.origin).map(r=>r.name)),[]);
 await command('Network.emulateNetworkConditions',{offline:false,latency:0,downloadThroughput:-1,uploadThroughput:-1});
 assert.deepEqual(c.errors,[]);console.log('PASS tablet/reflow, teclado e nomes AX, criação/edição/associação/exclusão offline sem chamadas de rede');
});
