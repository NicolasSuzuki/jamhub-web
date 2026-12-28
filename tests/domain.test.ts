import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {importCsv,parseCsv,mergeSongs,newSong,safeFavorite,favoriteForSave,links,listeningSearchLinks,sourceLinks,suggest,matches,filterSongs,type SongFilters} from '../src/domain.ts';

test('a ficha separa buscas de escuta da busca de karaokê', () => {
  const title = 'Canção & Refrão';
  const artist = 'João & Banda';
  const terms = 'Canção & Refrão João & Banda';
  const saved = listeningSearchLinks(title, artist);
  for (const [href, expected] of [[saved.youtube, terms], [saved.karaoke, `${terms} karaoke`]]) {
    const url = new URL(href);
    assert.equal(url.origin + url.pathname, 'https://www.youtube.com/results');
    assert.deepEqual([...url.searchParams], [['search_query', expected]]);
  }
  const spotify = new URL(saved.spotify);
  assert.equal(spotify.origin + decodeURIComponent(spotify.pathname), `https://open.spotify.com/search/${terms}`);
  assert.equal(spotify.search, '');
  assert.equal(new URL(sourceLinks(title, artist).youtube.href).searchParams.get('search_query'), `${terms} violão karaoke`);
});

test('uma faixa com links nas duas fontes abre as versões verificadas', () => {
  const sources = sourceLinks(' cedo ou TARDE ', 'NX  Zero');
  assert.deepEqual(sources.cifra, {direct: true, href: 'https://www.cifraclub.com.br/nx-zero/cedo-ou-tarde/'});
  assert.deepEqual(sources.ultimate, {direct: true, href: 'https://tabs.ultimate-guitar.com/tab/nx-zero/cedo-ou-tarde-chords-3779402'});
});

test('a busca continua disponível por fonte e para outras versões ou artistas', () => {
  const sources = sourceLinks('Alguem Que Te Faz Sorrir', 'Fresno');
  assert.equal(sources.cifra.direct, true);
  assert.equal(sources.ultimate.direct, false);
  assert.equal(sources.ultimate.href, links('Alguem Que Te Faz Sorrir', 'Fresno').ultimate);
  assert.equal(sourceLinks('Cedo ou Tarde', 'Outro artista').cifra.direct, false);
  assert.equal(sourceLinks('Cedo ou Tarde - Ao Vivo', 'NX Zero').ultimate.direct, false);
});

test('LIM-001 recupera ambas as cifras de Doomed sem mudar identidade ou escuta', () => {
  const artist = 'Bring Me The Horizon';
  const song = newSong(artist + ' – Doomed (Official Audio) [Lyrics]', artist + ' - Topic', 'P');
  const sources = sourceLinks(song.title, song.artist);
  const expected = sourceLinks('Doomed', artist);
  assert.deepEqual(sources.cifra, expected.cifra);
  assert.deepEqual(sources.ultimate, expected.ultimate);
  assert.notEqual(song.id, newSong('Doomed', artist, 'P').id);
  assert.equal(sources.spotify.href, listeningSearchLinks(song.title, song.artist).spotify);
});

test('buscas de cifras retiram ruído e mantêm a versão solicitada', () => {
  for (const version of ['Ao Vivo', 'Acoustic', 'Remix', 'feat. Maria']) {
    const title = 'Doomed (' + version + ')';
    const sources = sourceLinks(title + ' - Remastered 2024 (Vídeo Oficial)', 'Bring Me The Horizon');
    for (const [key, domain] of [['cifra','cifraclub.com.br'], ['ultimate','ultimate-guitar.com']] as const) {
      assert.equal(sources[key].direct, false);
      assert.equal(new URL(sources[key].href).searchParams.get('q'), `site:${domain} ${title} Bring Me The Horizon`);
    }
  }
});

test('Doomed abre os links confirmados no Cifra Club e Ultimate Guitar', () => {
  const sources = sourceLinks('Doomed', 'Bring Me The Horizon');
  assert.deepEqual(sources.cifra, {direct: true, href: 'https://www.cifraclub.com.br/bring-me-the-horizon/doomed/'});
  assert.equal(new URL(links('Doomed', 'Bring Me The Horizon').cifra).searchParams.get('q'), 'site:cifraclub.com.br Doomed Bring Me The Horizon');
  assert.deepEqual(sources.ultimate, {
    direct: true,
    href: 'https://tabs.ultimate-guitar.com/tab/bring-me-the-horizon/doomed-chords-1766049',
  });
});
test('Yellow e The Only Exception abrem os candidatos conferidos no Ultimate Guitar', () => {
  assert.deepEqual(sourceLinks('Yellow', 'Coldplay').ultimate, {
    direct: true, href: 'https://tabs.ultimate-guitar.com/tab/coldplay/yellow-chords-16492',
  });
  assert.deepEqual(sourceLinks('The Only Exception', 'Paramore').ultimate, {
    direct: true, href: 'https://tabs.ultimate-guitar.com/tab/paramore/the-only-exception-chords-1203741',
  });
});
test('CSV Spotify, BOM, aspas e duplicatas',()=>{const r=importCsv('\uFEFFTrack Name,Artist Name(s)\r\n"Olá, Mundo",Artista\r\n"Ola, Mundo",ARTISTA\r\n,Ausente','P');assert.equal(r.songs.length,1);assert.equal(r.skipped,1);assert.equal(r.songs[0].title,'Olá, Mundo');});
test('CSV ponto e vírgula, aspas escapadas e nova linha',()=>{assert.deepEqual(parseCsv('Título;Artista\n"A ""B""\nC";D'),[['Título','Artista'],['A "B"\nC','D']]);});
test('CSV inválido sinaliza erro',()=>{assert.throws(()=>importCsv('x,y\n1,2','P'));assert.throws(()=>parseCsv('"abc'));});
test('reimportação preserva progresso e agrega origem',()=>{const a={...newSong('A','B','P1'),status:'Dominada' as const,groups:['Emo e Rock' as const]};const [s]=mergeSongs([a],[newSong('a','b','P2')]);assert.equal(s.status,'Dominada');assert.deepEqual(s.playlists,['P1','P2']);assert.deepEqual(s.groups,['Emo e Rock']);});
test('links são codificados e favoritos usam hosts permitidos',()=>{assert.match(links('A & B','C').cifra,/A%20%26%20B/);assert.ok(safeFavorite('https://www.cifraclub.com.br/a/b/'));assert.equal(safeFavorite('https://cifraclub.com.br.evil.com/a'),undefined);assert.equal(safeFavorite('javascript:alert(1)'),undefined);});
test('recomendações respeitam grupo, modo e evitam repetição',()=>{const a={...newSong('A','B','P'),groups:['Emo e Rock' as const],status:'Dominada' as const};const b={...newSong('C','D','P'),groups:['Emo e Rock' as const]};assert.equal(suggest([a,b],'Emo e Rock','any',a.id,()=>0)?.id,b.id);assert.equal(suggest([a,b],'Emo e Rock','discover')?.id,b.id);assert.equal(suggest([a,b],'Internacional','any'),undefined);assert.equal(suggest([a,b],'Todos','review')?.id,a.id);});
test('busca ignora acentos',()=>{assert.ok(matches(newSong('Coração','B','P'),'coracao'));});

test('CSV demo contém nove faixas, incluindo artistas múltiplos',()=>{
 const {songs,skipped}=importCsv(readFileSync(new URL('../examples/playlist-demo.csv',import.meta.url),'utf8'),'Demo');
 assert.equal(songs.length,9);assert.equal(skipped,0);
 assert.equal(songs.find(s=>s.title==='11 Minutes')?.artist,'YUNGBLUD;Halsey');
});

test('CSV com cabeçalhos entre aspas, vazio e linhas incompletas',()=>{
 const result=importCsv('"Título";"Artista"\r\n"Coração";"João"\r\n;Sem título\r\nSem artista;','P');
 assert.equal(result.songs.length,1);assert.equal(result.skipped,2);
 assert.throws(()=>importCsv('','P'),/vazio/);
 assert.throws(()=>importCsv('Título,Artista\n"sem fechamento,A','P'),/aspas/);
});

test('reimportação normalizada mantém todo o progresso e origens sem duplicação',()=>{
 const original={...newSong(' Coração  Azul ','João','P1'),status:'Dominada' as const,groups:['Emo e Rock' as const,'Clássicos e MPB' as const],favoriteUrl:'https://tabs.ultimate-guitar.com/tab/example',lastPlayed:'2026-11-30T12:00:00.000Z'};
 const incoming=importCsv('title,artist\ncoracao azul,JOAO','P2').songs;
 const result=mergeSongs(mergeSongs([original],incoming),incoming);
 assert.deepEqual(result,[{...original,playlists:['P1','P2']}]);
 assert.deepEqual(original.playlists,['P1']);
 assert.equal(mergeSongs(result,[newSong('Coração Azul (Acústico)','João','P2')]).length,2);
});

test('busca normaliza título, artista e playlist',()=>{
 const s=newSong('Coração Azul','João & Maria','Minhas Clássicas');
 for(const query of [' CORACAO  AZUL ','joao & maria','classicas',''])assert.ok(matches(s,query));
 assert.equal(matches(s,'inexistente'),false);
});

test('atalhos preservam termos completos e domínio da fonte',()=>{
 const sources=links('A & B / C?','João; Maria');
 for(const [source,domain] of [['cifra','cifraclub.com.br'],['ultimate','ultimate-guitar.com']] as const){
  const url=new URL(sources[source]);
  assert.equal(url.origin,'https://www.google.com');
  assert.equal(url.searchParams.get('q'),`site:${domain} A & B / C? João; Maria`);
 }
});

test('favoritos rejeitam protocolos, credenciais, portas e hosts enganosos',()=>{
 for(const value of ['http://www.cifraclub.com.br/a','https://evil.com/ultimate-guitar.com','https://ultimate-guitar.com.evil.com/a','https://user:pass@cifraclub.com.br/a','https://cifraclub.com.br:8080/a','data:text/html,a','/relativo',''])assert.equal(safeFavorite(value),undefined);
 assert.equal(safeFavorite(' https://tabs.ultimate-guitar.com/tab/example '),'https://tabs.ultimate-guitar.com/tab/example');
});

test('novo favorito recusa a raiz de ambas as fontes, mesmo com query ou fragmento', () => {
  for (const host of ['www.cifraclub.com.br', 'tabs.ultimate-guitar.com']) {
    for (const suffix of ['', '/', '?versao=1', '/#acordes', '/?versao=1#acordes', '/faixa/..']) {
      assert.deepEqual(favoriteForSave(`https://${host}${suffix}`), {error: 'root'});
    }
  }
});

test('novo favorito respeita a segurança do URL e permite caminhos e remoção', () => {
  const cifra = 'https://www.cifraclub.com.br/artista/faixa/?versao=1#acordes';
  const ultimate = 'https://tabs.ultimate-guitar.com/tab/artista/faixa-chords-123';
  for (const url of [cifra, ultimate]) {
    assert.deepEqual(favoriteForSave(` ${url} `), {url});
  }
  for (const url of ['http://cifraclub.com.br/a', 'https://user@cifraclub.com.br/a',
    'https://ultimate-guitar.com.evil.test/a', 'https://tabs.ultimate-guitar.com:8080/a']) {
    assert.deepEqual(favoriteForSave(url), {error: 'unsafe'});
  }
  assert.deepEqual(favoriteForSave(' '), {url: undefined});
});

test('revisão prioriza nunca tocadas, depois a data mais antiga, sem mutar entrada',()=>{
 const recent={...newSong('Recente','A','P'),status:'Dominada' as const,lastPlayed:'2026-11-30T12:00:00.000Z'};
 const old={...newSong('Antiga','A','P'),status:'Aprendendo' as const,lastPlayed:'2026-10-01T12:00:00.000Z'};
 const never={...newSong('Nunca','A','P'),status:'Aprendendo' as const};
 const wanted=newSong('Quero','A','P');const songs=[recent,old,never,wanted];
 assert.equal(suggest(songs,'Todos','review')?.id,never.id);
 assert.equal(suggest(songs,'Todos','review',never.id)?.id,old.id);
 assert.equal(suggest([recent,old],'Todos','review')?.id,old.id);
 assert.equal(suggest([recent],'Todos','review',recent.id)?.id,recent.id);
 assert.equal(suggest([wanted],'Todos','review'),undefined);
 assert.deepEqual(songs,[recent,old,never,wanted]);
});

test('revisão percorre candidatas elegíveis antes de reiniciar a rodada', () => {
 const tracks = ['Primeira', 'Segunda', 'Terceira'].map(title => ({
  ...newSong(title, 'Artista', 'Demo'), status: 'Aprendendo' as const, groups: ['Emo e Rock' as const],
 }));
 const other = {...newSong('Outro grupo', 'Artista', 'Demo'), status: 'Dominada' as const};
 const shown = new Set<string>();
 let current: string | undefined;
 for (const expected of tracks) {
  const next = suggest([other, ...tracks], 'Emo e Rock', 'review', current, undefined, shown);
  assert.equal(next?.id, expected.id);
  shown.add(expected.id);
  current = next?.id;
 }
 assert.equal(suggest([other, ...tracks], 'Emo e Rock', 'review', current, undefined, shown)?.id, tracks[0].id);
 assert.equal(suggest([tracks[2]], 'Emo e Rock', 'review', current, undefined, shown)?.id, tracks[2].id);
});

test('revisão compara o horário de prática mesmo quando os fusos diferem', () => {
 const recent = {...newSong('Recente', 'Artista', 'Demo'), status: 'Aprendendo' as const, lastPlayed: '2026-11-30T08:00:00-03:00'};
 const old = {...newSong('Antiga', 'Artista', 'Demo'), status: 'Dominada' as const, lastPlayed: '2026-11-30T10:00:00Z'};
 assert.equal(suggest([recent, old], 'Todos', 'review')?.id, old.id);
});

test('sugestões cobrem todos os grupos e biblioteca vazia',()=>{
 for(const group of ['Clássicos e MPB','Emo e Rock','Internacional'] as const){
  const s={...newSong(group,'A','P'),groups:[group]};
  assert.equal(suggest([s],'Todos','discover',undefined,()=>0)?.id,s.id);
  assert.equal(suggest([s],group,'any',s.id,()=>0)?.id,s.id);
 }
 assert.equal(suggest([],'Todos','any'),undefined);
});

const noFilters:SongFilters={query:'',group:'Todos',status:'Todos',playlist:'',onlySavedCharts:false};

test('filtro de playlist usa origem exata, múltiplas origens e nome Todas',()=>{
 const a={...newSong('A','Artista','Rock'),playlists:['Rock','Todas']};
 const b=newSong('B','Artista','Rock clássico');
 const c=newSong('C','Artista','Todas');
 assert.deepEqual(filterSongs([a,b,c],{...noFilters,playlist:'Rock'}),[a]);
 assert.deepEqual(filterSongs([a,b,c],{...noFilters,playlist:'Todas'}),[a,c]);
 assert.deepEqual(filterSongs([a,b,c],{...noFilters,playlist:''}),[a,b,c]);
 assert.deepEqual(filterSongs([a,b,c],{...noFilters,playlist:'rock'}),[]);
});

test('filtros combinados exigem query, grupo, domínio, playlist e cifra salva',()=>{
 const eligible={...newSong('Coração','João','Minha playlist'),groups:['Emo e Rock' as const],status:'Aprendendo' as const,favoriteUrl:'https://www.cifraclub.com.br/a/b/'};
 const filters:SongFilters={query:' JOAO ',group:'Emo e Rock',status:'Aprendendo',playlist:'Minha playlist',onlySavedCharts:true};
 const candidates=[
  {...eligible,id:'outro-artista',artist:'Maria'},
  {...eligible,id:'outro-grupo',groups:['Internacional' as const]},
  {...eligible,id:'outro-status',status:'Dominada' as const},
  {...eligible,id:'outra-playlist',playlists:['Outra playlist']},
  {...eligible,id:'sem-cifra-salva',favoriteUrl:undefined},
  eligible,
 ];
 assert.deepEqual(filterSongs(candidates,filters),[eligible]);
 assert.deepEqual(filterSongs([eligible],{...noFilters,query:'coracao'}),[eligible]);
});

test('só cifras salvas filtra pelo favorito, sem deduzir disponibilidade da música',()=>{
 const unsaved=newSong('Wonderwall','Oasis','P');
 const saved={...newSong('Música cadastrada','Artista','P'),favoriteUrl:'https://tabs.ultimate-guitar.com/tab/example'};
 assert.deepEqual(filterSongs([unsaved,saved],{...noFilters,onlySavedCharts:true}),[saved]);
 assert.deepEqual(filterSongs([{...saved,favoriteUrl:''}],{...noFilters,onlySavedCharts:true}),[]);
 assert.deepEqual(filterSongs([{...saved,favoriteUrl:undefined}],{...noFilters,onlySavedCharts:true}),[]);
});

test('filtros preservam ordem, objetos e dados originais e aceitam lista vazia',()=>{
 const a={...newSong('Z','Artista','P'),favoriteUrl:'https://www.cifraclub.com.br/a/'};
 const b=newSong('A','Artista','P');
 const c={...newSong('M','Artista','P'),favoriteUrl:'https://www.cifraclub.com.br/c/'};
 const songs=[a,b,c];const before=structuredClone(songs);
 const filtered=filterSongs(songs,{...noFilters,onlySavedCharts:true});
 assert.deepEqual(filtered,[a,c]);assert.notEqual(filtered,songs);
 assert.equal(filtered[0],a);assert.equal(filtered[1],c);
 assert.deepEqual(songs,before);
 assert.deepEqual(filterSongs([],noFilters),[]);
 assert.deepEqual(filterSongs(songs,{...noFilters,query:'inexistente'}),[]);
});

test('sugestão recebe somente as faixas que passaram pelos filtros da biblioteca',()=>{
 const a={...newSong('Quero tocar A','Artista','P'),favoriteUrl:'https://www.cifraclub.com.br/a/'};
 const b={...newSong('Quero tocar B','Artista','P'),favoriteUrl:'https://www.cifraclub.com.br/b/'};
 const excluded={...newSong('Quero tocar C','Artista','Outra playlist'),favoriteUrl:'https://www.cifraclub.com.br/c/'};
 const unsaved=newSong('Quero tocar D','Artista','P');
 const pool=filterSongs([excluded,a,unsaved,b],{...noFilters,playlist:'P',onlySavedCharts:true});
 assert.deepEqual(pool,[a,b]);
 assert.equal(suggest(pool,'Todos','any',a.id,()=>0)?.id,b.id);
 assert.equal(suggest(pool,'Todos','discover',undefined,()=>0)?.id,a.id);
 assert.equal(suggest(pool,'Todos','review'),undefined);
});
test('sugestão por grupo percorre candidatas e mantém os critérios de aprendizado', () => {
 const a = {...newSong('A', 'Artista', 'Demo'), groups: ['Emo e Rock' as const]};
 const b = {...newSong('B', 'Artista', 'Demo'), groups: ['Emo e Rock' as const]};
 const c = {...newSong('C', 'Artista', 'Demo'), groups: ['Emo e Rock' as const], status: 'Dominada' as const};
 const pool = [a, b, c];
 assert.equal(suggest(pool, 'Internacional', 'any'), undefined);
 assert.equal(suggest([a], 'Emo e Rock', 'any', a.id, () => 0, new Set([a.id]))?.id, a.id);
 assert.equal(suggest(pool, 'Emo e Rock', 'discover', undefined, () => 0, new Set([a.id]))?.id, b.id);
 assert.equal(suggest(pool, 'Emo e Rock', 'any', b.id, () => 0, new Set([a.id,b.id]))?.id, c.id);
 assert.equal(suggest(pool, 'Emo e Rock', 'discover', b.id, () => 0, new Set([a.id,b.id]))?.id, a.id);
});
