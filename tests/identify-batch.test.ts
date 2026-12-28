import assert from 'node:assert/strict';
import {test} from 'node:test';
import {newSong, type Song} from '../src/domain.ts';
import {identifyBatch} from '../src/identify-batch.ts';
import {discoverySeeds} from '../src/listenbrainz.ts';

const song = newSong('Faixa', 'Artista', 'Privada');
const other = newSong('Outra', 'Grupo', 'Privada');
const confirmed = {status: 'confirmed', confirmation: {by: 'title-artist', recording: {
  identifiers: {recordingMbid: 'd42528ce-1853-40dc-8909-23e96a91cbba', isrcs: []},
  title: song.title, artist: song.artist, version: null, durationMs: null,
  firstReleaseDate: null, firstReleaseYear: null, album: null,
  provenance: {source: 'musicbrainz', license: 'CC0-1.0', queriedAt: '2026-01-01T00:00:00.000Z'},
}}};
const signal = new AbortController().signal;

test('respeita Retry-After, ignora repetidas e identificadas e alimenta o ListenBrainz', async () => {
  const saved: Song[] = [], waits: number[] = [], results: string[] = [];
  let calls = 0;
  await identifyBatch([song, song, other], signal, (target, musicMetadata) => {
    saved.push({...target, musicMetadata});
    return true;
  }, (_, result) => results.push(result), async (url, init) => {
    assert.equal(url, '/api/musicbrainz');
    assert.deepEqual(Object.keys(JSON.parse(String(init?.body))).sort(), ['artist','by','origin','title']);
    if (++calls === 1) return new Response(null, {status: 503, headers: {'Retry-After': '3'}});
    return Response.json(calls === 2 ? confirmed : {status: 'ambiguous', candidates: [], incomplete: true});
  }, async ms => {waits.push(ms);});
  assert.deepEqual(waits, [3000, 1100]);
  assert.deepEqual(results, ['Salva', 'Revisar']);
  assert.deepEqual(discoverySeeds(saved), saved);
  assert.equal(saved.length, 1);
  await identifyBatch(saved, signal, assert.fail, assert.fail, async () => assert.fail());
});

test('não grava correspondência incompatível ou inexistente', async () => {
  const results: string[] = [];
  for (const data of [confirmed, {status: 'not-found'}]) {
    await identifyBatch([other], signal, assert.fail, (_, result) => results.push(result), async () => Response.json(data));
  }
  assert.deepEqual(results, ['Revisar', 'Não encontrada']);
});

test('pausa descarta resposta tardia e acesso expirado interrompe a fila', async () => {
  const controller = new AbortController();
  await assert.rejects(identifyBatch([song], controller.signal, assert.fail, assert.fail, async () => {
    controller.abort();
    return Response.json(confirmed);
  }), {name: 'AbortError'});
  await assert.rejects(identifyBatch([song, other], signal, assert.fail, assert.fail,
    async () => new Response(null, {status: 401})), /Lembrar/);
  await assert.rejects(identifyBatch([song, other], signal, () => false, assert.fail,
    async () => Response.json(confirmed)), /salvar/);
});
