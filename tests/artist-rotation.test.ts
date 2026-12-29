import assert from 'node:assert/strict';
import {test} from 'node:test';
import {nextArtists, readRotation, recordArtists} from '../src/artist-rotation.ts';
import {discoverySeeds} from '../src/listenbrainz.ts';
import {newSong, type Song} from '../src/domain.ts';

const seeds = discoverySeeds(['Á', 'B', 'C', 'D', 'E', 'F', 'A'].map(artist => ({
  ...newSong('Faixa', artist, 'Pessoal'), musicMetadata: {artist} as Song['musicMetadata'],
})));

test('seis artistas alternam trios mesmo após recarregar e reordenar', () => {
  let value = '';
  const storage = {getItem: () => value, setItem: (_: string, data: string) => { value = data; }};
  const initial = readRotation(storage);
  const first = nextArtists(seeds, initial);
  assert.deepEqual(first, seeds.slice(0, 3));
  recordArtists(initial, first, storage);
  const second = nextArtists([...seeds].reverse(), readRotation(storage));
  assert.deepEqual(second, seeds.slice(3).reverse());
  recordArtists(readRotation(storage), second, storage);
  assert.deepEqual(nextArtists(seeds, readRotation(storage)), first);
});

test('prioriza menos usados e ignora contagens inválidas', () => {
  const history = readRotation({getItem: () => '{"counts":[["a",5],["b",-1],null,["c","9"]]}'});
  assert.deepEqual(nextArtists(seeds, history), seeds.slice(1, 4));
});

test('histórico inválido e gravação bloqueada permitem rotação em memória', () => {
  const initial = readRotation({getItem: () => '{'});
  const updated = recordArtists(initial, seeds.slice(0, 3), {setItem() { throw Error(); }});
  assert.deepEqual(nextArtists(seeds.slice(0, 4), updated), [seeds[3], seeds[0], seeds[1]]);
  assert.deepEqual(nextArtists(seeds.slice(0, 2), updated), seeds.slice(0, 2));
});
