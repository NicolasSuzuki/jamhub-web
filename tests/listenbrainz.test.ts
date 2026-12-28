import assert from 'node:assert/strict';
import {test} from 'node:test';
import {newSong, type Song} from '../src/domain.ts';
import {discover, discoverySeeds, outsideLibrary} from '../src/listenbrainz.ts';

const id = (n: number) => '00000000-0000-4000-8000-' + String(n).padStart(12, '0');
const seed = (n: number, artist: string): Song => ({
  ...newSong('Faixa ' + n, artist, 'Pessoal'),
  musicMetadata: {identifiers: {recordingMbid: id(n)}, artist, title: 'Faixa ' + n} as Song['musicMetadata'],
});
const songs = [seed(1, 'Árvore'), seed(2, 'Banda'), {...seed(3, 'Arvore'), status: 'Dominada' as const}];
const signal = new AbortController().signal;

test('prioriza domínio e usa um identificador por artista sem alterar o repertório', () => {
  assert.deepEqual(discoverySeeds([...songs, newSong('Sem ID', 'Outro', '')]), [songs[2], songs[1]]);
  assert.equal(songs[0].artist, 'Árvore');
});

test('exclui artistas, títulos e gravações conhecidos e limita a oito artistas distintos', () => {
  const tracks = Array.from({length: 16}, (_, i) => ({id: id(i), title: 'T' + i, artist: 'A' + i, reasons: []}));
  tracks[0].artist = 'arvore';
  tracks[4].title = 'FAIXA 1';
  tracks[6].artist = tracks[5].artist;
  const picks = outsideLibrary(tracks, songs);
  assert.equal(picks.length, 8);
  assert.deepEqual(picks.slice(0, 2), [tracks[5], tracks[7]]);
});

test('cruza recomendações de dois artistas sem transmitir nomes nem credenciais', async () => {
  const credit = (n: number) => ({artist: {artists: [{name: 'Artista ' + n, artist_mbid: id(n)}]}});
  const urls: string[] = [];
  const result = await discover(songs.slice(0, 2), signal, async (url, init) => {
    urls.push(String(url));
    assert.equal(init?.credentials, 'omit');
    assert.equal(init?.body, undefined);
    if (urls.length === 1) return Response.json({[id(1)]: credit(11), [id(2)]: credit(12)});
    if (urls.length < 4) return Response.json({
      [id(12 + urls.length)]: [{recording_mbid: id(12 + urls.length)}],
      [id(16)]: urls.length === 2 ? [{recording_mbid: id(16)}] : [],
      [id(13)]: [{recording_mbid: id(5)}, null], bad: [],
    });
    return Response.json({[id(5)]: {...credit(13), recording: {name: 'Nova'}},
      ...Object.fromEntries([14,15,16].map(n => [id(n), {...credit(n), recording: {name: 'T' + n}}]))});
  });
  assert.equal(urls.length, 4);
  assert.doesNotMatch(decodeURIComponent(urls.join(' ')), /Árvore|Banda|Faixa|Pessoal/);
  assert.deepEqual(result[0], {id: id(5), title: 'Nova', artist: 'Artista 13', reasons: ['Artista 11', 'Artista 12']});
  assert.deepEqual(result.slice(1).map(t => t.title), ['T14', 'T15', 'T16']);
});

test('não consulta sem ID e não repete requisições após limite da API', async () => {
  let calls = 0;
  const limited = async () => {calls++; return new Response(null, {status: 429});};
  assert.deepEqual(await discover([], signal, limited), []);
  await assert.rejects(discover(songs, signal, limited), /Limite/);
  assert.equal(calls, 1);
});
