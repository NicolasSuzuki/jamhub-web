import {test, type TestContext} from 'node:test';
import assert from 'node:assert/strict';
import {loadLibrary,saveLibrary} from '../src/storage.ts';
import {newSong} from '../src/domain.ts';

const key='jamhub:v1:songs';
function storage(t:TestContext){
 const original=Object.getOwnPropertyDescriptor(globalThis,'localStorage');
 const data=new Map<string,string>();
 const fake={getItem:(k:string)=>data.get(k)??null,setItem:(k:string,v:string)=>{data.set(k,v);}};
 Object.defineProperty(globalThis,'localStorage',{configurable:true,value:fake});
 t.after(()=>{if(original)Object.defineProperty(globalThis,'localStorage',original);else Reflect.deleteProperty(globalThis,'localStorage');});
 return {data,fake};
}

test('biblioteca ausente é vazia e sem erro',t=>{
 storage(t);assert.deepEqual(loadLibrary(),{songs:[],events:[],error:''});
});

test('persistência v1 recupera músicas e todo o progresso',t=>{
 const {data}=storage(t);
 const songs=[{...newSong('Coração','João','P'),status:'Dominada' as const,groups:['Clássicos e MPB' as const,'Emo e Rock' as const],favoriteUrl:'https://www.cifraclub.com.br/a/b/',lastPlayed:'2026-11-30T12:00:00.000Z'},newSong('Sem favorito','A','P')];
 data.set(key,JSON.stringify(songs));
 assert.deepEqual(loadLibrary(),{songs,events:[],error:''});
 const events = [{kind:'practice' as const,songId:songs[0].id,localDate:'2026-12-02',recordedAt:'2026-12-02T12:00:00.000Z'}];
 saveLibrary({songs,events});
 assert.equal(JSON.parse(data.get(key)!).version,2);
 assert.deepEqual(loadLibrary(),{songs,events,error:''});
});

test('biblioteca antiga com link da raiz continua legível em v1 e v2', t => {
  const {data} = storage(t);
  const songs = [{...newSong('Faixa legada', 'Artista', 'Playlist'), favoriteUrl: 'https://tabs.ultimate-guitar.com/'}];
  data.set(key, JSON.stringify(songs));
  assert.deepEqual(loadLibrary(), {songs, events: [], error: ''});
  saveLibrary({songs, events: []});
  assert.deepEqual(loadLibrary(), {songs, events: [], error: ''});
});

test('dados corrompidos não são apagados durante leitura',t=>{
 const {data}=storage(t);
 const valid=newSong('A','B','P');
 for(const raw of ['{','{}',JSON.stringify([{...valid,id:'inválido'}]),JSON.stringify([{...valid,groups:['Outro']}]),JSON.stringify([{...valid,favoriteUrl:'https://evil.com'}]),JSON.stringify([{...valid,status:'Outro'}])]){
  data.set(key,raw);const result=loadLibrary();
  assert.deepEqual(result.songs,[]);assert.match(result.error,/ler a biblioteca/);assert.equal(data.get(key),raw);
 }
});

test('armazenamento bloqueado ou cheio é sinalizado e preserva dados',t=>{
 const {data,fake}=storage(t);data.set(key,'[]');
 fake.getItem=()=>{throw new Error('SecurityError');};
 assert.match(loadLibrary().error,/ler a biblioteca/);
 fake.setItem=()=>{throw new Error('QuotaExceededError');};
 assert.throws(()=>saveLibrary({songs:[newSong('A','B','P')],events:[]}),/QuotaExceededError/);
 assert.equal(data.get(key),'[]');
});
