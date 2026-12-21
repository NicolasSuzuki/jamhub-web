import {test, type TestContext} from 'node:test';
import assert from 'node:assert/strict';
import {listRecoveryCopies, loadLibrary, readRecoveryCopy, recoverLibrary, saveLibrary} from '../src/storage.ts';
import {legacyGroups} from '../src/groups.ts';
import {newSong} from '../src/domain.ts';
import {parseLibraryBackup} from '../src/backup.ts';
import {emptyRodaRevision, loadRoda, reconcileRoda, saveRoda, type Roda} from '../src/roda.ts';

const key='jamhub:v1:songs';
const rodaKey = 'jamhub:v1:roda';
function storage(t:TestContext){
 const original=Object.getOwnPropertyDescriptor(globalThis,'localStorage');
 const data=new Map<string,string>();
 const fake={
  getItem:(k:string)=>data.get(k)??null,
  setItem:(k:string,v:string)=>{data.set(k,v);},
  removeItem:(k:string)=>{data.delete(k);},
  key:(index:number)=>[...data.keys()][index]??null,
  get length(){return data.size;},
 };
 const value = new Proxy(fake, {
  ownKeys: target => [...Reflect.ownKeys(target), ...data.keys()],
  getOwnPropertyDescriptor: (target, property) => Reflect.getOwnPropertyDescriptor(target, property) ??
   (typeof property === 'string' && data.has(property) ? {configurable:true, enumerable:true} : undefined),
 });
 Object.defineProperty(globalThis,'localStorage',{configurable:true,value});
 t.after(()=>{if(original)Object.defineProperty(globalThis,'localStorage',original);else Reflect.deleteProperty(globalThis,'localStorage');});
 return {data,fake};
}

const rodaSongs = ['A', 'B', 'C', 'D', 'E'].map(title => newSong(title, 'Artista', 'Teste'));
const session: Roda = {ids: rodaSongs.map(song => song.id), index: 2, positions: [0, 1, 2, 3, 4],
  label: 'Emo e Rock', sessionId: 'a'.repeat(32)};
const markerKey = `${rodaKey}:ativa:${session.sessionId}`;
const progressKey = `${rodaKey}:progresso:${session.sessionId}:2`;
const viewKey = `${rodaKey}:fila:${session.sessionId}`;

test('roda salva, carrega e apaga a posição em uma chave separada da biblioteca', t => {
  const {data} = storage(t);
  saveLibrary({songs: rodaSongs, events: []});
  const library = data.get(key);
  assert.equal(loadRoda(rodaSongs).roda, undefined);
  assert.equal(saveRoda(session, undefined, emptyRodaRevision, 'start').status, 'saved');
  assert.deepEqual(loadRoda([...rodaSongs].reverse()).roda, session);
  assert.equal(saveRoda(undefined).status, 'saved');
  assert.equal(loadRoda(rodaSongs).roda, undefined);
  assert.equal(data.get(markerKey), undefined);
  assert.equal(data.get(progressKey), undefined);
  assert.equal(data.get(key), library);
});

test('roda pula IDs ausentes sem reordenar nem voltar a faixas anteriores', t => {
  const {data} = storage(t);
  assert.equal(saveRoda(session, undefined, emptyRodaRevision, 'start').status, 'saved');
  const [a, b, c, d, e] = rodaSongs;
  const raw = data.get(progressKey);
  assert.deepEqual(loadRoda([e, c, b]).roda, {...session, ids: [b.id, c.id, e.id], positions: [1, 2, 4], index: 1});
  assert.deepEqual(loadRoda([e, d, a]).roda, {...session, ids: [a.id, d.id, e.id], positions: [0, 3, 4], index: 1});
  assert.equal(reconcileRoda(session, [a, b]), undefined);
  assert.equal(data.get(progressKey), raw);
});

test('roda ignora snapshots inválidos e lida com leitura, quota e remoção bloqueadas', t => {
  const {data, fake} = storage(t);
  assert.equal(saveRoda(session, undefined, emptyRodaRevision, 'start').status, 'saved');
  const view = data.get(viewKey)!;
  const valid = JSON.parse(view);
  for (const raw of ['{', 'null', JSON.stringify({...valid, version: 5}),
    JSON.stringify({...valid, ids: ['']}),
    JSON.stringify({...valid, index: 2.5}),
    JSON.stringify({...valid, index: rodaSongs.length}),
    JSON.stringify({...valid, positions: [0, 1, 1, 2, 3]}),
    JSON.stringify({...valid, label: ''})]) {
    data.set(viewKey, raw);
    assert.equal(loadRoda(rodaSongs).roda, undefined);
    assert.equal(data.get(viewKey), raw);
  }
  data.set(viewKey, view);
  const originalGet = fake.getItem;
  fake.getItem = () => {throw new Error('SecurityError');};
  assert.match(loadRoda(rodaSongs).error ?? '', /Não foi possível ler a roda salva/);
  fake.getItem = originalGet;
  fake.setItem = () => {throw new Error('QuotaExceededError');};
  assert.equal(saveRoda({...session, index: 3}).status, 'blocked');
  fake.removeItem = () => {throw new Error('SecurityError');};
  assert.equal(saveRoda(undefined).status, 'blocked');
  assert.equal(JSON.parse(data.get(viewKey)!).index, session.index);
  assert.equal(data.get(progressKey), '1');
});

test('cada restauração tem uma chave de roda própria e mantém compatibilidade da biblioteca', t => {
  storage(t);
  const scope = '0123456789abcdef'.repeat(2);
  assert.equal(saveRoda(session, undefined, emptyRodaRevision, 'start').status, 'saved');
  saveLibrary({songs: rodaSongs, events: [], rodaScope: scope});
  assert.deepEqual(loadLibrary(), {songs: rodaSongs, events: [], groups: legacyGroups(), status: 'ready', error: '', rodaScope: scope});
  assert.equal(loadRoda(rodaSongs, scope).roda, undefined);
  assert.equal(saveRoda({...session, sessionId: 'b'.repeat(32), index: 3}, scope, emptyRodaRevision, 'start').status, 'saved');
  assert.equal(loadRoda(rodaSongs, scope).roda?.index, 3);
  assert.equal(loadRoda(rodaSongs).roda?.index, 2);
});

test('gravação de uma roda desatualizada é recusada após avanço, encerramento ou início de outra roda', t => {
  storage(t);
  const first = session;
  assert.equal(saveRoda(first, undefined, emptyRodaRevision, 'start').status, 'saved');
  const {revision} = loadRoda(rodaSongs);
  assert.equal(saveRoda({...first, index: 3}, undefined, revision).status, 'saved');
  assert.equal(saveRoda(undefined, undefined, revision).status, 'changed');
  const advanced = loadRoda(rodaSongs);
  assert.equal(advanced.roda?.index, 3);
  assert.equal(saveRoda(undefined, undefined, advanced.revision).status, 'saved');
  assert.equal(saveRoda(first, undefined, revision).status, 'changed');
  const ended = loadRoda(rodaSongs);
  assert.equal(ended.roda, undefined);
  const second = {...first, sessionId: 'b'.repeat(32)};
  assert.equal(saveRoda(second, undefined, ended.revision, 'start').status, 'saved');
  assert.equal(saveRoda(first, undefined, revision).status, 'changed');
  assert.deepEqual(loadRoda(rodaSongs).roda, second);
});

test('biblioteca ausente é vazia e sem erro',t=>{
 const {data}=storage(t);
 assert.deepEqual(loadLibrary(),{status:'ready',songs:[],events:[],groups:legacyGroups(),error:''});
 data.set(key,'[]');
 assert.deepEqual(loadLibrary(),{status:'ready',songs:[],events:[],groups:legacyGroups(),error:''});
});

test('persistência v1 recupera músicas e todo o progresso',t=>{
 const {data}=storage(t);
 const songs=[{...newSong('Coração','João','P'),status:'Dominada' as const,groups:['Clássicos e MPB' as const,'Emo e Rock' as const],favoriteUrl:'https://www.cifraclub.com.br/a/b/',lastPlayed:'2026-11-30T12:00:00.000Z'},newSong('Sem favorito','A','P')];
 data.set(key,JSON.stringify(songs));
 assert.deepEqual(loadLibrary(),{status:'ready',songs,events:[],groups:legacyGroups(),error:''});
 const events = [{kind:'practice' as const,songId:songs[0].id,localDate:'2026-12-02',recordedAt:'2026-12-02T12:00:00.000Z'}];
 saveLibrary({songs,events});
 assert.equal(JSON.parse(data.get(key)!).version,3);
 assert.deepEqual(loadLibrary(),{status:'ready',songs,events,groups:legacyGroups(),error:''});
});

test('biblioteca antiga com link da raiz continua legível em v1 e v2', t => {
  const {data} = storage(t);
  const songs = [{...newSong('Faixa legada', 'Artista', 'Playlist'), favoriteUrl: 'https://tabs.ultimate-guitar.com/'}];
  data.set(key, JSON.stringify(songs));
  assert.deepEqual(loadLibrary(), {status: 'ready', songs, events: [], groups: legacyGroups(), error: ''});
  saveLibrary({songs, events: []});
  assert.deepEqual(loadLibrary(), {status: 'ready', songs, events: [], groups: legacyGroups(), error: ''});
});

test('dados corrompidos não são apagados durante leitura',t=>{
 const {data}=storage(t);
 const valid=newSong('A','B','P');
 for(const raw of ['', '{','{}',JSON.stringify([{...valid,id:'inválido'}]),JSON.stringify([{...valid,groups:['Outro']}]),JSON.stringify([{...valid,favoriteUrl:'https://evil.com'}]),JSON.stringify([{...valid,status:'Outro'}])]){
  data.set(key,raw);
  const result=loadLibrary();
  assert.equal(result.status,'corrupt');
  assert.equal(result.original,raw);
  assert.equal(data.get(key),raw);
  assert.deepEqual(listRecoveryCopies(), []);
 }
});

test('armazenamento bloqueado ou cheio é sinalizado e preserva dados',t=>{
 const {data,fake}=storage(t);data.set(key,'[]');
 fake.getItem=()=>{throw new Error('SecurityError');};
 const blocked=loadLibrary();
 assert.equal(blocked.status,'unavailable');
 assert.match(blocked.error,/Permita que o navegador salve dados deste site e recarregue/);
 fake.setItem=()=>{throw new Error('QuotaExceededError');};
 assert.throws(()=>saveLibrary({songs:[newSong('A','B','P')],events:[]}),/QuotaExceededError/);
 assert.equal(data.get(key),'[]');
});

function corrupted(data: Map<string, string>, original: string) {
  data.set(key, original);
  const reviewed = loadLibrary();
  assert.equal(reviewed.status, 'corrupt');
  return reviewed;
}

const song = {...newSong('Faixa recuperada', 'Artista sintético', 'Cenário'), status: 'Dominada',
  lastPlayed: '2026-12-02T10:00:00.000Z', favoriteUrl: 'https://www.cifraclub.com.br/artista/faixa/'};
const event = {kind: 'practice', songId: song.id, localDate: '2026-12-02', recordedAt: '2026-12-02T10:00:00.000Z'};
const backup = (version: number) => parseLibraryBackup(JSON.stringify({format: 'jamhub-backup', version,
  songs: [song], ...(version === 2 ? {events: [event]} : {})}));

test('recuperação copia o valor bruto antes de restaurar v1 ou v2 e preserva todas as cópias', t => {
  const {data, fake} = storage(t);
  const setItem = fake.setItem;
  const originals = ['', '\uFEFF{\r\n inválido ' + String.fromCharCode(0xd800)];
  for (const [index, original] of originals.entries()) {
    const reviewed = corrupted(data, original);
    const replacement = backup(index + 1);
    fake.setItem = (target, value) => {
      if (target === key) assert.ok(listRecoveryCopies().some(id => readRecoveryCopy(id) === original));
      setItem(target, value);
    };
    recoverLibrary(reviewed, replacement);
    assert.deepEqual(loadLibrary(), {...replacement, status: 'ready', error: ''});
  }
  assert.deepEqual(new Set(listRecoveryCopies().map(readRecoveryCopy)), new Set(originals));
});

test('recuperação recusa alterações no valor original antes e durante a cópia', t => {
  const {data, fake} = storage(t);
  const reviewed = corrupted(data, '{antigo');
  data.set(key, '{mais recente');
  assert.throws(() => recoverLibrary(reviewed, backup(1)), /mudaram desde a prévia/);
  assert.equal(data.get(key), '{mais recente');
  assert.deepEqual(listRecoveryCopies(), []);

  data.set(key, reviewed.original);
  const setItem = fake.setItem;
  fake.setItem = (target, value) => {
    setItem(target, value);
    if (target !== key) data.set(key, '{editado durante a cópia');
  };
  assert.throws(() => recoverLibrary(reviewed, backup(2)), /mudaram desde a prévia/);
  assert.equal(data.get(key), '{editado durante a cópia');
  assert.deepEqual(listRecoveryCopies().map(readRecoveryCopy), [reviewed.original]);
});

test('recuperação preserva o original se a cópia falhar ou não puder ser conferida', t => {
  const {data, fake} = storage(t);
  const reviewed = corrupted(data, '{incompleto');
  let replacements = 0;
  for (const simulateFailure of [() => {throw new Error('QuotaExceededError');}, () => {}]) {
    fake.setItem = target => {
      if (target === key) replacements++;
      simulateFailure();
    };
    assert.throws(() => recoverLibrary(reviewed, backup(2)), /guardar e conferir uma cópia/);
    assert.equal(data.get(key), reviewed.original);
  }
  assert.equal(replacements, 0);
  assert.deepEqual(listRecoveryCopies(), []);
});

test('recuperação bloqueia gravação se perder acesso após a prévia', t => {
  const {data, fake} = storage(t);
  const reviewed = corrupted(data, '{incompleto');
  fake.getItem = () => {throw new Error('SecurityError');};
  assert.throws(() => recoverLibrary(reviewed, backup(2)), /armazenamento do JamHub está inacessível/);
  assert.equal(data.get(key), reviewed.original);
  assert.deepEqual(listRecoveryCopies(), []);
});

test('recuperação mantém uma cópia se a gravação falhar e a reutiliza na nova tentativa', t => {
  const {data, fake} = storage(t);
  const reviewed = corrupted(data, '{incompleto');
  const setItem = fake.setItem;
  fake.setItem = (target, value) => {
    if (target === key) throw new Error('QuotaExceededError');
    setItem(target, value);
  };
  assert.throws(() => recoverLibrary(reviewed, backup(2)), /A cópia dos dados originais foi guardada/);
  assert.equal(data.get(key), reviewed.original);
  const copies = listRecoveryCopies();
  assert.deepEqual(copies.map(readRecoveryCopy), [reviewed.original]);
  fake.setItem = setItem;
  recoverLibrary(reviewed, backup(2));
  assert.deepEqual(listRecoveryCopies(), copies);
  assert.deepEqual(loadLibrary(), {...backup(2), status: 'ready', error: ''});
});

test('catálogo legado deduplica vínculos, preserva progresso e não recria catálogo vazio v3', t => {
  const {data} = storage(t);
  const original = {...newSong('A', 'B', 'P'), groups: ['Emo e Rock', 'Emo e Rock'], status: 'Dominada' as const};
  data.set(key, JSON.stringify({version: 2, songs: [original], events: []}));
  const migrated = loadLibrary();
  assert.equal(migrated.status, 'ready');
  assert.deepEqual(migrated.groups, legacyGroups());
  assert.deepEqual(migrated.songs, [{...original, groups: ['Emo e Rock']}]);
  assert.equal(JSON.parse(data.get(key)!).version, 2);
  saveLibrary(migrated);
  assert.deepEqual(loadLibrary(), migrated);
  saveLibrary({songs: [{...original, groups: []}], events: [], groups: []});
  assert.deepEqual(loadLibrary().groups, []);
  assert.equal(loadLibrary().songs[0].status, 'Dominada');
  const before = data.get(key);
  assert.throws(() => saveLibrary({songs: [original], events: [], groups: []}), /inválidos/);
  assert.equal(data.get(key), before);
});
