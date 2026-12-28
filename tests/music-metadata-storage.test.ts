import {removeGroup, type CustomGroup} from '../src/groups.ts';
import assert from 'node:assert/strict';
import {spawnSync} from 'node:child_process';
import {fileURLToPath} from 'node:url';
import {test, type TestContext} from 'node:test';
import {parseLibraryBackup, prepareBackupMerge, prepareLibraryBackupMerge, removableDemoSongs, serializeBackup} from '../src/backup.ts';
import {newSong} from '../src/domain.ts';
import {metadataEntry, prepareMetadataImport, reviewMetadataImport, reviewRecording, serializeMetadataImport, validRecordingList} from '../src/music-metadata-import.ts';
import type {RecordingMetadata} from '../src/music-metadata.ts';
import {importMusicMetadata, loadLibrary, saveLibrary} from '../src/storage.ts';

const mbid = 'd42528ce-1853-40dc-8909-23e96a91cbba';
const anotherMbid = '729cf505-94eb-4fbe-bc76-cbae44cff091';
const edition = '31fd00c6-e42a-4ada-8e68-2dc838160327';
const queriedAt = '2026-12-11T14:00:00.000Z';
const later = '2026-12-11T15:00:00.000Z';
const scope = '1'.repeat(32);
const song = newSong('Malandragem', 'Cássia Eller', 'Teste');
const other = newSong('Outra faixa', 'Outro artista', 'Teste');
const event = {kind: 'practice', songId: song.id, localDate: '2026-12-11', recordedAt: queriedAt} as const;
const recording: RecordingMetadata = {
  identifiers: {recordingMbid: mbid, isrcs: ['BRPGD9400246', 'BRMCA0100082']},
  title: 'Malandragem', artist: 'Cassia Eller', version: null, durationMs: 250000,
  firstReleaseDate: '1994-01', firstReleaseYear: 1994,
  album: {title: 'Cássia Eller', editionTitle: 'Edição', editionMbid: edition, editionYear: 2010, editionDate: '2010-02-01'},
  provenance: {source: 'musicbrainz', license: 'CC0-1.0', queriedAt},
  communityGenres: {names: ['mpb'], provenance: {source: 'musicbrainz', license: 'CC-BY-NC-SA-3.0', queriedAt}},
};
const identified = {status: 'confirmed', confirmation: {by: 'title-artist', recording}} as const;
const entry = metadataEntry(song, identified, queriedAt);
const file = serializeMetadataImport([entry]);

test('lista online rejeita candidatos inválidos antes da renderização', () => {
  const item = {mbid, title: 'Faixa', artist: null, version: null, durationMs: null};
  const list = {status: 'ambiguous', incomplete: true, candidates: [item]};
  assert.ok(validRecordingList(list));
  for (const invalid of [null, {...item, mbid: 42}, {...item, artist: {}}, {...item, durationMs: -1}]) {
    assert.equal(validRecordingList({...list, candidates: [item, invalid]}), false);
  }
});

test('prévia exige gravação compatível e não altera a ficha', () => {
  assert.throws(() => reviewRecording(other, identified));
  assert.throws(() => reviewRecording(song, identified, anotherMbid));
  assert.throws(() => reviewRecording(song, {status: 'not-found'}));
  assert.throws(() => reviewRecording({...song, musicMetadata: entry.metadata},
    {status: 'confirmed', confirmation: {by: 'mbid', recording: {...recording,
      identifiers: {...recording.identifiers, recordingMbid: anotherMbid}}}}));
  assert.equal(reviewRecording(song, identified, mbid).identifiers.recordingMbid, mbid);
  assert.equal(song.musicMetadata, undefined);
});

function memoryStorage(t: TestContext) {
  const original = Object.getOwnPropertyDescriptor(globalThis, 'localStorage');
  const values = new Map<string, string>();
  const storage = {
    getItem: (key: string) => values.get(key) ?? null,
    setItem: (key: string, value: string) => { values.set(key, value); },
  };
  Object.defineProperty(globalThis, 'localStorage', {configurable: true, value: storage});
  t.after(() => {
    if (original) Object.defineProperty(globalThis, 'localStorage', original);
    else Reflect.deleteProperty(globalThis, 'localStorage');
  });
  return {values, storage};
}

test('importa e relê só os campos CC0, mantendo biblioteca, eventos e escopo da roda', t => {
  const {storage} = memoryStorage(t);
  const groups: CustomGroup[] = [{id: 'personal', name: 'Acústico', color: 'azul'}];
  const favorite = {...song, groups: ['personal'], favoriteUrl: 'https://www.cifraclub.com.br/cassia-eller/malandragem/'};
  saveLibrary({songs: [favorite, other], groups, events: [event], rodaScope: scope});
  const write = t.mock.method(storage, 'setItem');
  const result = importMusicMetadata(file);
  assert.equal(result.updated, 1);
  assert.deepEqual(result.conflicts, []);
  assert.equal(write.mock.callCount(), 1);
  const enriched = {...favorite, musicMetadata: entry.metadata};
  assert.deepEqual(loadLibrary(), {status: 'ready', error: '', songs: [enriched, other], events: [event], groups, rodaScope: scope});
  assert.equal(importMusicMetadata(file).updated, 0);
  assert.equal(write.mock.callCount(), 1);
  assert.deepEqual(entry.metadata.identifiers.isrcs, ['BRPGD9400246', 'BRMCA0100082']);
  assert.doesNotMatch(file, /communityGenres|CC-BY-NC-SA|mpb/);
  assert.equal(removableDemoSongs([{...song, musicMetadata: entry.metadata}], [song]).size, 0);
  const backup = parseLibraryBackup(serializeBackup([enriched, other], [event], groups));
  const otherFromBackup = {...other, favoriteUrl: undefined};
  assert.deepEqual(backup, {songs: [enriched, otherFromBackup], events: [event], groups});
  assert.deepEqual(prepareLibraryBackupMerge({songs: [enriched, other], groups}, backup).songs, [enriched, otherFromBackup]);
  assert.deepEqual(removeGroup(backup.songs, 'personal')[0], {...enriched, groups: []});
});

test('rejeita JSON, metadados sem licença autorizada, campos externos, datas e duplicatas sem gravar', t => {
  const {values, storage} = memoryStorage(t);
  saveLibrary({songs: [song], events: []});
  const before = [...values];
  const write = t.mock.method(storage, 'setItem');
  const invalid = [
    '{', file.replace('CC0-1.0', 'CC-BY-NC-SA-3.0'), file.replace('musicbrainz', 'listenbrainz'),
    file.replace('2010-02-01', '2010-02-31'), file.replace('"firstReleaseYear": 1994', '"firstReleaseYear": 2000'),
    file.replace('"updatedAt":', '"communityGenres": [], "updatedAt":'),
    JSON.stringify({...JSON.parse(file), entries: [entry, entry]}),
    JSON.stringify({...JSON.parse(file), entries: [entry, {...entry, songId: other.id}]}),
    file.replace('BRMCA0100082', 'BRPGD9400246'),
  ];
  for (const json of invalid) assert.throws(() => importMusicMetadata(json));
  assert.equal(write.mock.callCount(), 0);
  assert.deepEqual([...values], before);
});

test('exclui ambiguidades e conflitos, mantém confirmação do usuário e informa faixas ausentes', () => {
  assert.throws(() => metadataEntry(song, {status: 'ambiguous', incomplete: false, candidates: []}), /confirmada/);
  assert.throws(() => metadataEntry(other, identified), /faixa selecionada/);
  assert.deepEqual(prepareMetadataImport([other], file).unmatched, [song.id]);
  const duplicate = prepareMetadataImport([song, song], file);
  assert.equal(duplicate.updated, 0);
  assert.deepEqual(duplicate.conflicts, [song.id]);
  const userEntry = metadataEntry(song, {status: 'confirmed', confirmation: {by: 'user', recording, confirmedAt: queriedAt}}, queriedAt);
  const userSong = {...song, musicMetadata: userEntry.metadata};
  const updated = {...entry, metadata: {...entry.metadata, updatedAt: later,
    provenance: {...entry.metadata.provenance, queriedAt: later}, durationMs: 251000}};
  const updatedFile = serializeMetadataImport([updated]);
  assert.equal(prepareMetadataImport([userSong], updatedFile).songs[0], userSong);
  assert.equal(prepareMetadataImport([{...song, musicMetadata: entry.metadata}], updatedFile).songs[0].musicMetadata?.durationMs, 251000);
  const incompatible = {...updated, metadata: {...updated.metadata,
    identifiers: {...updated.metadata.identifiers, recordingMbid: anotherMbid}}};
  assert.deepEqual(prepareMetadataImport([userSong], serializeMetadataImport([incompatible])).conflicts, [song.id]);
});

test('backup antigo segue legível e backup novo carrega metadados protegidos na mesclagem', () => {
  const enriched = {...song, musicMetadata: entry.metadata};
  for (const version of [1, 2]) {
    const old = JSON.stringify({format: 'jamhub-backup', version, songs: [song], ...(version === 2 ? {events: [event]} : {})});
    const parsed = parseLibraryBackup(old);
    assert.equal(parsed.songs[0].musicMetadata, undefined);
    assert.equal(prepareBackupMerge([enriched], parsed.songs).songs[0].musicMetadata, entry.metadata);
    const next = parseLibraryBackup(serializeBackup([enriched], version === 2 ? [event] : undefined));
    assert.deepEqual(next.songs[0].musicMetadata, entry.metadata);
    assert.deepEqual(next.events, parsed.events);
    assert.deepEqual(prepareBackupMerge(parsed.songs, next.songs).songs[0].musicMetadata, entry.metadata);
  }
  const locked = {...song, musicMetadata: {...entry.metadata, confirmation: {by: 'user', confirmedAt: queriedAt} as const}};
  assert.deepEqual(prepareBackupMerge([locked], [enriched]).songs[0].musicMetadata, locked.musicMetadata);
});

test('prévia classifica um lote misto e aplica apenas entradas válidas sem conflito', () => {
  const conflict = {...entry, metadata: {...entry.metadata,
    identifiers: {...entry.metadata.identifiers, recordingMbid: anotherMbid}}};
  const unmatched = metadataEntry(other, {status: 'confirmed', confirmation: {by: 'mbid',
    recording: {...recording, title: other.title, artist: other.artist}}}, queriedAt);
  const saved = {...song, musicMetadata: entry.metadata};
  const duplicateFile = JSON.stringify({...JSON.parse(file), entries: [entry, conflict, {songId: other.id}]});
  const duplicate = reviewMetadataImport([song], duplicateFile);
  assert.equal(duplicate.invalid.length, 3);
  assert.equal(duplicate.updated, 0);
  const mixedFile = JSON.stringify({...JSON.parse(file), entries: [conflict, unmatched, null]});
  const mixed = reviewMetadataImport([saved], mixedFile);
  assert.deepEqual(mixed.conflicts, ['Malandragem — Cassia Eller']);
  assert.deepEqual(mixed.unmatched, ['Outra faixa — Outro artista']);
  assert.deepEqual(mixed.invalid.map(item => item.row), [3]);
  assert.equal(mixed.songs[0], saved);
  const planned = reviewMetadataImport([song], mixedFile);
  assert.deepEqual(planned.compatible, ['Malandragem — Cassia Eller']);
  assert.equal(planned.updated, 1);
  assert.equal(planned.songs[0].musicMetadata?.identifiers.recordingMbid, anotherMbid);
  assert.equal(song.musicMetadata, undefined);
  assert.throws(() => prepareMetadataImport([song], mixedFile), /inválida/);
});

test('falha de gravação e mudança concorrente não substituem a biblioteca', t => {
  const {storage, values} = memoryStorage(t);
  saveLibrary({songs: [song], events: []});
  const original = [...values];
  const write = t.mock.method(storage, 'setItem', () => { throw new Error('quota'); });
  assert.throws(() => importMusicMetadata(file), /quota/);
  assert.deepEqual([...values], original);
  write.mock.restore();
  let reads = 0;
  const realRead = storage.getItem;
  t.mock.method(storage, 'getItem', (key: string) => {
    if (++reads === 3) storage.setItem(key, JSON.stringify([other]));
    return realRead(key);
  });
  assert.throws(() => importMusicMetadata(file), /mudou durante/);
  assert.deepEqual(loadLibrary().songs, [other]);
});

test('CLI exporta MBID confirmado manualmente e retém a saída quando o resultado é ambíguo', () => {
  const candidates = [mbid, anotherMbid].map(mbid => ({mbid, title: song.title, artist: song.artist}));
  const preloader = `globalThis.fetch = async (url, init) => {
    if (url.href !== 'https://jamhub.example/api/musicbrainz' || init.method !== 'POST' ||
        new Headers(init.headers).get('Authorization') !== 'Bearer ' + 'a'.repeat(64)) throw Error('Transporte inválido');
    const lookup = JSON.parse(init.body);
    if (lookup.by === 'mbid' && lookup.mbid === '${mbid}') {
      return Response.json({status: 'confirmed', confirmation: {by: 'mbid', recording: ${JSON.stringify(recording)}}});
    }
    if (lookup.by !== 'title-artist') throw Error('Consulta inválida');
    return Response.json({status: 'ambiguous', incomplete: false, candidates: ${JSON.stringify(candidates)}});
  };`;
  const script = fileURLToPath(new URL('../scripts/musicbrainz-enrich.mjs', import.meta.url));
  const run = (...args: string[]) => spawnSync(process.execPath, ['--experimental-strip-types',
    '--import', 'data:text/javascript,' + encodeURIComponent(preloader), script, ...args, song.title, song.artist],
  {encoding: 'utf8', timeout: 5000, env: {...process.env,
    JAMHUB_ORIGIN: 'https://jamhub.example', MUSICBRAINZ_TOKEN: 'a'.repeat(64)}});
  const success = run('--mbid', mbid);
  assert.equal(success.status, 0, success.stderr);
  const result = prepareMetadataImport([song], success.stdout);
  assert.equal(result.updated, 1);
  assert.equal(result.songs[0].musicMetadata?.confirmation.by, 'user');
  assert.doesNotMatch(success.stdout, /mpb|communityGenres/);
  const ambiguous = run();
  assert.equal(ambiguous.status, 1);
  assert.equal(ambiguous.stdout, '');
  assert.match(ambiguous.stderr, /ambígua/);
  assert.ok(ambiguous.stderr.includes(anotherMbid));
});
