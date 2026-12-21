import assert from 'node:assert/strict';
import {test} from 'node:test';
import {newSong} from '../src/domain.ts';
import {startChromePreview,until} from './chrome-preview.mjs';

test('SpotifyPilot real com leitor sintético e grupos opcionais', {timeout:60000}, async t => {
 const c=await startChromePreview(t,{dev:true});
 const {command,evaluate,click}=c;
 const key='jamhub:v1:songs';
 const groupA={id:'a',name:'Acústico',color:'azul'};
 const groupB={id:'b',name:'Banda',color:'verde'};
 const song={...newSong('Existente QA','Artista QA','Origem'),groups:['a'],status:'Dominada',lastPlayed:'2026-12-17T12:00:00.000Z',favoriteUrl:'https://www.cifraclub.com.br/qa/faixa/'};
 const event={kind:'practice',songId:song.id,localDate:'2026-12-17',recordedAt:song.lastPlayed};
 const initial=JSON.stringify({version:3,songs:[song],groups:[groupA,groupB],events:[event]});
 const raw=()=>evaluate(k=>localStorage.getItem(k),key);
 const exact=async(text,scope='body')=>{await until(()=>evaluate((text,scope)=>Boolean([...document.querySelectorAll(scope+' button')].find(b=>b.textContent.trim()===text&&b.getClientRects().length)),text,scope),'Botão '+text);await evaluate((text,scope)=>[...document.querySelectorAll(scope+' button')].find(b=>b.textContent.trim()===text&&b.getClientRects().length).click(),text,scope);};
 const shot=c.captureScreenshot;
 let fixtureNumber=0;
 const preview=async()=>{await evaluate((k,v)=>localStorage.setItem(k,v),key,initial);await command('Page.navigate',{url:c.origin+'/tests/spotify-group-harness.html?case='+ ++fixtureNumber});await until(()=>evaluate(()=>Boolean(document.querySelector('.spotify-playlists button'))),'Mock playlist');await click('.spotify-playlists button');await until(()=>evaluate(()=>Boolean(document.querySelector('.spotify-group-selection'))),'Seleção Spotify');};
 const chooseB=()=>evaluate(()=>[...document.querySelectorAll('.spotify-group-selection label')].find(e=>e.textContent.trim()==='Banda').querySelector('input').click());
 await command('Network.enable');await command('Network.setBlockedURLs',{urls:['https://*','http://api.spotify.com/*','http://accounts.spotify.com/*']});
 await command('Emulation.setDeviceMetricsOverride',{width:1440,height:900,deviceScaleFactor:1,mobile:false});
 await command('Page.navigate',{url:c.origin});await until(()=>evaluate(()=>!!document.querySelector('nav')),'App');
 await preview();assert.equal(await raw(),initial);assert.equal(await evaluate(()=>document.querySelectorAll('.spotify-group-selection input:checked').length),0);
 await chooseB();await shot('qa-b5-spotify-sintetico-desktop');await exact('Salvar no repertório','.spotify-panel');
 await until(async()=>JSON.parse(await raw()).songs.length===2,'Salvar Spotify com grupos');let data=JSON.parse(await raw());
 assert.deepEqual(data.songs[0].groups,['a','b']);assert.deepEqual(data.songs[1].groups,['b']);assert.equal(data.songs[0].status,'Dominada');assert.equal(data.songs[0].lastPlayed,song.lastPlayed);assert.equal(data.songs[0].favoriteUrl,song.favoriteUrl);assert.deepEqual(data.events,[event]);
 const savedRaw=await raw();
 await until(()=>evaluate(()=>Boolean(document.querySelector('nav')) && document.querySelectorAll('.track-row').length===2),'Repertório após salvar');
 await command('Page.reload');await until(()=>evaluate(()=>Boolean(document.querySelector('nav')) && document.querySelectorAll('.track-row').length===2),'Reabrir repertório salvo');assert.equal(await raw(),savedRaw);
 await command('Emulation.setDeviceMetricsOverride',{width:390,height:900,deviceScaleFactor:1,mobile:true});
 await preview();assert.equal(await evaluate(()=>document.querySelectorAll('.spotify-group-selection input:checked').length),0);await exact('Salvar no repertório','.spotify-panel');
 await until(async()=>JSON.parse(await raw()).songs.length===2,'Salvar Spotify sem grupos');data=JSON.parse(await raw());
 assert.deepEqual(data.songs[0].groups,['a']);assert.deepEqual(data.songs[1].groups,[]);assert.equal(data.songs[0].status,'Dominada');assert.equal(data.songs[0].lastPlayed,song.lastPlayed);assert.equal(data.songs[0].favoriteUrl,song.favoriteUrl);assert.deepEqual(data.events,[event]);
 await preview();await chooseB();await shot('qa-b5-spotify-sintetico-mobile');await exact('Usar só nesta sessão','.spotify-panel');
 await until(()=>evaluate(()=>Boolean(document.querySelector('.spotify-library'))),'Sessão temporária');assert.equal(await raw(),initial);assert.equal(await evaluate(()=>document.querySelectorAll('.spotify-library-track').length),2);
 await shot('qa-b5-spotify-sintetico-sessao');
 // Cancelar a sessão descartável ao reabrir não altera nenhuma informação salva.
 await command('Page.reload');await until(()=>evaluate(()=>Boolean(document.querySelector('nav'))),'Reabrir depois da sessão');assert.equal(await raw(),initial);
 assert.equal(await evaluate(()=>Boolean(document.querySelector('.spotify-library'))),false);
 // Trocar playlist abandona a seleção de grupos; voltar ao app também.
 await preview();await chooseB();assert.equal(await raw(),initial);
 await exact('Outra playlist','.spotify-panel');await until(()=>evaluate(()=>Boolean(document.querySelector('.spotify-playlists button'))),'Voltar ao seletor de playlists');
 assert.equal(await raw(),initial);await click('.spotify-playlists button');await until(()=>evaluate(()=>Boolean(document.querySelector('.spotify-group-selection'))),'Nova prévia');
 assert.equal(await evaluate(()=>document.querySelectorAll('.spotify-group-selection input:checked').length),0);
 await chooseB();await click('a.spotify-action[href="/?view=import"]');await until(()=>evaluate(()=>Boolean(document.querySelector('nav'))),'Voltar ao JamHub');
 assert.equal(await raw(),initial);
 // A quota impede qualquer persistência, inclusive associações e histórico.
 await preview();await chooseB();
 await evaluate(k=>{const set=Storage.prototype.setItem;window.qaQuota=true;Storage.prototype.setItem=function(name,value){if(window.qaQuota&&name===k)throw new DOMException('QA quota','QuotaExceededError');return set.call(this,name,value);};},key);
 await exact('Salvar no repertório','.spotify-panel');assert.equal(await raw(),initial);
 assert.match(await c.text('.spotify-error[role=alert]'),/Não foi possível salvar a importação/);
 assert.equal(await evaluate(()=>Boolean(document.querySelector('.spotify-group-selection'))),true);
 await shot('qa-b5-spotify-quota');
 await evaluate(()=>{window.qaQuota=false;});await exact('Outra playlist','.spotify-panel');assert.equal(await raw(),initial);
 // Alteração concorrente invalida a prévia e evita persistência de seleção desatualizada.
 await preview();await chooseB();
 const changed=JSON.stringify({...JSON.parse(initial),groups:[groupA,groupB,{id:'c',name:'Contemporâneo QA',color:'roxo'}]});
 await evaluate((k,v)=>localStorage.setItem(k,v),key,changed);await exact('Salvar no repertório','.spotify-panel');
 assert.equal(await raw(),changed);
 assert.match(await c.text('.spotify-error[role=alert]'),/O repertório mudou desde a prévia/);
 assert.equal(await evaluate(()=>document.querySelectorAll('.spotify-group-selection input:checked').length),0);
 await exact('Outra playlist','.spotify-panel');assert.equal(await raw(),changed);
 assert.deepEqual(c.errors,[]);console.log('PASS B5 SpotifyPilot real via mockReader: salvar com/sem seleção, recarga, sessão/cancelamento sem gravação, quota e prévia concorrente. OAuth real não executado.');
});
