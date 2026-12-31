import {test} from 'node:test';
import assert from 'node:assert/strict';
import {newSong} from '../src/domain.ts';
import {analyzeGroupCsv, prepareGroupCsvImport, mergeImportedSongs} from '../src/csv-group-import.ts';
import {type CustomGroup} from '../src/groups.ts';

const catalog: CustomGroup[] = [{id:'a', name:'Acústico', color:'verde'}];

test('separadores de artistas equivalentes preservam identidade e progresso ao reimportar', () => {
  const local = {...newSong('Dueto', 'A;B', 'Original'), status: 'Dominada' as const, groups: ['a']};
  const incoming = {...newSong('Dueto', 'A, B', 'Nova'), groups: ['b']};
  const merged = mergeImportedSongs([local], [incoming, newSong('Dueto', 'A, C', 'Nova')]);
  assert.equal(merged.length, 2);
  assert.deepEqual(merged[0], {...local, playlists: ['Original','Nova'], groups: ['a','b']});
  assert.deepEqual(mergeImportedSongs(merged, [incoming]), merged);
  assert.equal(mergeImportedSongs([], [incoming, local]).length, 1);
});
const prior = {...newSong('Música','Artista','Anterior'), groups:['a'], status:'Dominada' as const, lastPlayed:'2025-01-01', favoriteUrl:'https://www.cifraclub.com.br/abc/def'};

test('diagnóstico usa a linha física inicial e não cria registro após a quebra final', () => {
  const csv = '\r\nTítulo;Artista;Grupos\r\n"Música\r\nextra";Artista;\r\n\r\n;"A\nB";\nSó título\r;;Ignorado\nMúsica;Artista;\n';
  const analysis = analyzeGroupCsv(csv, 'Nova', catalog);
  assert.deepEqual(analysis.diagnostics, [
    {line:1, reason:'Linha vazia'},
    {line:5, reason:'Linha vazia'},
    {line:6, reason:'Título ausente'},
    {line:8, reason:'Artista ausente'},
    {line:9, reason:'Título e artista ausentes'},
  ]);
  assert.equal(analysis.skipped, 5);
  assert.deepEqual(analysis.unknown, []);
  const first = prepareGroupCsvImport(analysis, [prior], catalog, new Set());
  assert.equal(first.songs.length, 2);
  assert.deepEqual(first.songs[0], {...prior, playlists:['Anterior','Nova']});
  assert.deepEqual(prepareGroupCsvImport(analysis, first.songs, catalog, new Set()), first);
});

test('analisa conhecidos, desconhecidos equivalentes, inválidos e linhas descartadas', () => {
  const csv = 'title,artist,groups\nMúsica,Artista,ACUSTICO|Novo|novo|Sem grupo|'+ 'x'.repeat(31) +'\nOutra,Artista,Novo\nSem artista,,Ignorado';
  const analysis = analyzeGroupCsv(csv, 'Importada', catalog);
  assert.deepEqual(analysis.known, catalog);
  assert.deepEqual(analysis.unknown, [{key:'novo',name:'Novo'}]);
  assert.deepEqual(analysis.invalid,['Sem grupo','x'.repeat(31)]);
  assert.equal(analysis.skipped,1);
  const output = prepareGroupCsvImport(analysis,[prior],catalog,new Set(['novo']),()=> 'b');
  assert.deepEqual(output.songs[0],{...prior,groups:['a','b'],playlists:['Anterior','Importada']});
  assert.deepEqual(output.songs[1].groups,['b']);
  assert.equal(output.groups.length,2);
  assert.deepEqual(prior.groups,['a']);
  assert.equal(catalog.length,1);
  const refused = prepareGroupCsvImport(analysis,[prior],catalog,new Set());
  assert.deepEqual(refused.songs[0].groups,['a']);
  assert.deepEqual(refused.songs[1].groups,[]);
  assert.deepEqual(refused.groups,catalog);
});

test('CSV legado ou célula vazia preserva associações e aceita BOM, ponto e vírgula e aspas', () => {
  for (const csv of ['\uFEFFtitle;artist\n"Música";Artista','title;artist;grupos\n"Música";Artista;']) {
    const result = prepareGroupCsvImport(analyzeGroupCsv(csv,'Importada',catalog),[prior],catalog,new Set());
    assert.deepEqual(result.songs[0].groups,['a']);
  }
});

test('lista de grupos aceita pipe e barra escapados e une vínculos em linhas repetidas', () => {
  const csv = String.raw`title,artist,groups
Música,Artista,A\|B
Música,Artista,C\\D`;
  const analysis = analyzeGroupCsv(csv,'Importada',[]);
  assert.deepEqual(analysis.unknown.map(group=>group.name),['A|B','C\\D']);
  let id=0;
  const result = prepareGroupCsvImport(analysis,[],[],new Set(analysis.unknown.map(group=>group.key)),()=>String(++id));
  assert.equal(result.songs.length,1);
  assert.deepEqual(result.songs[0].groups,['1','2']);
});

test('IDs conflitantes não produzem transação parcial', () => {
  const analysis = analyzeGroupCsv('title,artist,groups\nMúsica,Artista,Novo','Importada',catalog);
  assert.throws(()=>prepareGroupCsvImport(analysis,[prior],catalog,new Set(['novo']),()=> 'a'));
  assert.deepEqual(prior.groups,['a']);
  assert.equal(catalog.length,1);
});

test('mesclagem de músicas Spotify preserva dados e une somente vínculos explícitos', () => {
  const incoming = {...newSong('Musica','Artista','Spotify'),groups:['b']};
  assert.deepEqual(mergeImportedSongs([prior],[incoming]),[{...prior,groups:['a','b'],playlists:['Anterior','Spotify']}]);
});
