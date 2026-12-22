import {useEffect, useState} from 'react';
import {createRoot} from 'react-dom/client';
import App from '../src/App';
import {newSong, type Song} from '../src/domain';
import '../src/style.css';

// This page is a development-only test fixture. Vite's production entry is index.html.
const ALLOWED_ORIGIN = 'http://127.0.0.1:5180';
const KEY = 'jamhub:v1:songs';
const OWNER_KEY = 'jamhub:test-harness:owner';
const OWNER_VALUE = 'sprint-0-synthetic';
const EVENT = 'jamhub-validation-evidence';
const root = createRoot(document.getElementById('validation-root')!);

if (location.origin !== ALLOWED_ORIGIN) {
  root.render(<p role="alert">Validação recusada. Abra somente {ALLOWED_ORIGIN}/tests/browser-harness.html. Nenhum dado foi alterado.</p>);
} else {
  startHarness();
}

function startHarness() {
  const storage = window.localStorage;
  const originalGet = Storage.prototype.getItem;
  const originalSet = Storage.prototype.setItem;
  const originalFileText = File.prototype.text;
  const originalFetch = window.fetch;
  const originalOpen = XMLHttpRequest.prototype.open;
  const originalSend = XMLHttpRequest.prototype.send;
  const originalBeacon = navigator.sendBeacon;
  const beaconDescriptor = Object.getOwnPropertyDescriptor(navigator, 'sendBeacon');
  const owned = () => originalGet.call(storage, OWNER_KEY) === OWNER_VALUE;
  const existingLibrary = originalGet.call(storage, KEY);

  // Never take over a library that was not created by this test harness.
  if (existingLibrary !== null && !owned()) {
    root.render(<p role="alert">Validação recusada: esta origem já contém uma biblioteca sem a identificação sintética do teste. Nenhum dado foi exibido ou alterado. Use uma origem de teste vazia.</p>);
    return;
  }

  let blockRead = false;
  let blockWrite = false;
  let delayRead = false;
  let queued = false;
  let lastError = '';
  let reads = 0;
  let writes = 0;
  let successfulWrites = 0;
  let fixtureWrites = 0;
  let networkInstalled = false;
  const pending: Array<{name: string; release: () => void}> = [];
  const actions: string[] = [];
  const network: Array<{api: string; method: string; url: string; bytes: number | null}> = [];
  const xhrRequests = new WeakMap<XMLHttpRequest, {method: string; url: string}>();
  const fixture = newSong('Teste de persistência', 'Artista de teste', 'Cenário sintético');
  let lastValidRaw = JSON.stringify([fixture]);

  function notify() {
    if (queued) return;
    queued = true;
    queueMicrotask(() => {
      queued = false;
      window.dispatchEvent(new Event(EVENT));
    });
  }

  function recordAction(action: string) {
    actions.push(action);
    notify();
  }

  function rememberValid(raw: string) {
    try {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed) || ([2, 3].includes(parsed?.version) && Array.isArray(parsed.songs))) lastValidRaw = raw;
    } catch {
      // Keep the last valid synthetic snapshot when exercising corrupt data.
    }
  }

  Storage.prototype.getItem = function (key: string) {
    if (this === storage && key === KEY) {
      reads++;
      notify();
      if (blockRead) {
        lastError = 'SecurityError';
        throw new DOMException('Leitura sintética bloqueada pelo teste.', 'SecurityError');
      }
    }
    return originalGet.call(this, key);
  };

  Storage.prototype.setItem = function (key: string, value: string) {
    if (this === storage && key === KEY) {
      writes++;
      notify();
      if (blockWrite) {
        lastError = 'QuotaExceededError';
        throw new DOMException('Quota sintética excedida pelo teste.', 'QuotaExceededError');
      }
      originalSet.call(this, key, value);
      successfulWrites++;
      rememberValid(value);
      return;
    }
    originalSet.call(this, key, value);
  };

  File.prototype.text = function () {
    if (!delayRead) return originalFileText.call(this);
    return new Promise<string>((resolve, reject) => {
      pending.push({
        name: this.name,
        release: () => { void originalFileText.call(this).then(resolve, reject); },
      });
      recordAction('Leitura do CSV aguardando liberação.');
    });
  };

  function byteEstimate(body: unknown): number | null {
    if (body === null || body === undefined) return 0;
    if (typeof body === 'string') return new TextEncoder().encode(body).byteLength;
    if (body instanceof Blob) return body.size;
    if (body instanceof ArrayBuffer) return body.byteLength;
    if (ArrayBuffer.isView(body)) return body.byteLength;
    if (body instanceof URLSearchParams) return new TextEncoder().encode(body.toString()).byteLength;
    // Do not inspect or consume Request streams, Documents or FormData contents.
    return null;
  }

  function recordNetwork(api: string, method: string, url: string, body: unknown) {
    network.push({api, method: method.toUpperCase(), url, bytes: byteEstimate(body)});
    notify();
  }

  function installNetwork() {
    if (networkInstalled) return;
    networkInstalled = true;
    window.fetch = function (input: RequestInfo | URL, init?: RequestInit) {
      const request = input instanceof Request ? input : undefined;
      recordNetwork('fetch', init?.method ?? request?.method ?? 'GET', request?.url ?? String(input), init?.body ?? (request?.body ? undefined : null));
      // A Request body is deliberately not consumed; its byte size is unknown.
      if (request?.body && init?.body === undefined) network[network.length - 1].bytes = null;
      return originalFetch.call(window, input, init);
    };
    XMLHttpRequest.prototype.open = function (method: string, url: string | URL, async: boolean = true, username?: string | null, password?: string | null) {
      xhrRequests.set(this, {method, url: String(url)});
      return originalOpen.call(this, method, url, async, username, password);
    };
    XMLHttpRequest.prototype.send = function (body?: Document | XMLHttpRequestBodyInit | null) {
      const request = xhrRequests.get(this);
      recordNetwork('XMLHttpRequest', request?.method ?? 'UNKNOWN', request?.url ?? '(não informado)', body);
      return originalSend.call(this, body);
    };
    Object.defineProperty(navigator, 'sendBeacon', {
      configurable: true,
      value: function (url: string | URL, body?: BodyInit | null) {
        recordNetwork('sendBeacon', 'POST', String(url), body);
        return originalBeacon.call(navigator, url, body);
      },
    });
    recordAction('Instrumentação fetch/XHR/sendBeacon iniciada após carregar os módulos do App.');
  }

  function restoreMethods() {
    Storage.prototype.getItem = originalGet;
    Storage.prototype.setItem = originalSet;
    File.prototype.text = originalFileText;
    window.fetch = originalFetch;
    XMLHttpRequest.prototype.open = originalOpen;
    XMLHttpRequest.prototype.send = originalSend;
    if (beaconDescriptor) Object.defineProperty(navigator, 'sendBeacon', beaconDescriptor);
    else Reflect.deleteProperty(navigator, 'sendBeacon');
  }
  window.addEventListener('pagehide', restoreMethods, {once: true});

  function evidence() {
    // Read with the captured original method to check unchanged bytes even while
    // the App's getItem is intentionally blocked. Never print the raw JSON.
    const raw = originalGet.call(storage, KEY);
    let songs: Song[] = [];
    let parseState = raw === null ? 'ausente' : 'JSON inválido';
    if (raw !== null) {
      try {
        const parsed: unknown = JSON.parse(raw);
        if (Array.isArray(parsed)) {
          songs = parsed as Song[];
          parseState = 'array JSON';
        } else if (parsed && typeof parsed === 'object' && 'version' in parsed && (parsed.version === 2 || parsed.version === 3) &&
          'songs' in parsed && Array.isArray(parsed.songs)) {
          songs = parsed.songs as Song[];
          parseState = 'biblioteca v2';
        }
      } catch {
        // This is an expected test case.
      }
    }
    let fingerprint = 0;
    for (const char of raw ?? '') fingerprint = (Math.imul(fingerprint, 31) + char.charCodeAt(0)) >>> 0;
    return {
      origin: location.origin,
      synthetic: owned(),
      getItemBlocked: blockRead,
      setItemBlocked: blockWrite,
      fileReadDelayed: delayRead,
      pendingFiles: pending.map(item => item.name),
      lastError: lastError || 'nenhum',
      storage: {parseState, bytes: raw === null ? 0 : new TextEncoder().encode(raw).byteLength, fingerprint},
      counters: {reads, writeAttempts: writes, successfulWrites, fixtureWrites},
      songs: songs.map(song => ({
        title: song.title,
        artist: song.artist,
        status: song.status,
        groups: song.groups,
        lastPlayed: song.lastPlayed,
        hasFavorite: Boolean(song.favoriteUrl),
        playlists: song.playlists,
      })),
      networkInstalled,
      networkAttempts: network.length,
      network,
      actions,
    };
  }

  function Harness() {
    const [generation, setGeneration] = useState(0);
    const [snapshot, setSnapshot] = useState(evidence);
    const [operationError, setOperationError] = useState('');

    useEffect(() => {
      const refresh = () => setSnapshot(evidence());
      window.addEventListener(EVENT, refresh);
      installNetwork();
      refresh();
      return () => window.removeEventListener(EVENT, refresh);
    }, []);

    function act(action: () => void) {
      try {
        action();
        setOperationError('');
      } catch (error) {
        setOperationError(error instanceof Error ? `${error.name}: ${error.message}` : 'Falha no controle de teste.');
      }
      setSnapshot(evidence());
    }

    function prepare() {
      blockRead = false;
      blockWrite = false;
      lastError = '';
      const raw = JSON.stringify([fixture]);
      originalSet.call(storage, OWNER_KEY, OWNER_VALUE);
      originalSet.call(storage, KEY, raw);
      lastValidRaw = raw;
      fixtureWrites++;
      recordAction('Biblioteca sintética preparada com uma faixa.');
      setGeneration(value => value + 1);
    }

    function restoreSnapshot() {
      if (!owned()) throw new Error('Prepare primeiro a biblioteca sintética.');
      blockRead = false;
      blockWrite = false;
      originalSet.call(storage, KEY, lastValidRaw);
      fixtureWrites++;
      recordAction('Última biblioteca sintética válida restaurada.');
      setGeneration(value => value + 1);
    }

    function releaseReads() {
      delayRead = false;
      const waiting = pending.splice(0);
      for (const item of waiting) item.release();
      recordAction(`${waiting.length} leitura(s) liberada(s).`);
    }

    return <>
      <div className="validation-panel" style={{padding: 20, borderBottom: '3px solid #f0c674', background: '#242014'}}>
        <h1 style={{fontSize: 26}}>Validação sintética da Sprint 0</h1>
        <p>Somente nesta origem de teste: {ALLOWED_ORIGIN}. A biblioteca de 5173 não é acessada. Use apenas examples/playlist-demo.csv; não importe dados pessoais. Controles abaixo servem a testes e não fazem parte do produto.</p>
        <div className="controls">
          <button onClick={() => act(prepare)}>Preparar biblioteca sintética</button>
          <button onClick={() => act(() => setGeneration(value => value + 1))}>Remontar aplicativo</button>
          <button onClick={() => act(() => { blockRead = true; recordAction('getItem bloqueado.'); })}>Bloquear leitura do armazenamento</button>
          <button onClick={() => act(() => { blockWrite = true; recordAction('setItem bloqueado.'); })}>Bloquear gravação do armazenamento</button>
          <button onClick={() => act(() => { blockRead = false; blockWrite = false; recordAction('Acesso ao armazenamento restaurado.'); })}>Restaurar acesso ao armazenamento</button>
          <button onClick={() => act(() => {
            if (!owned()) throw new Error('Prepare primeiro a biblioteca sintética.');
            rememberValid(originalGet.call(storage, KEY) ?? lastValidRaw);
            originalSet.call(storage, KEY, '{');
            fixtureWrites++;
            recordAction('JSON sintético corrompido. Remonte o aplicativo para testar a leitura.');
          })}>Corromper armazenamento sintético</button>
          <button onClick={() => act(restoreSnapshot)}>Restaurar biblioteca sintética</button>
          <button onClick={() => act(() => { delayRead = true; recordAction('Atraso de File.text habilitado.'); })}>Habilitar atraso de leitura do CSV</button>
          <button onClick={() => act(releaseReads)}>Liberar leituras pendentes</button>
          <button onClick={() => act(() => { recordAction('Evidências atualizadas.'); })}>Atualizar evidências</button>
        </div>
        {operationError && <p role="alert">{operationError}</p>}
        <p role="status" aria-label="Resumo da validação">Rede: {snapshot.networkAttempts} tentativa(s). Leituras pendentes: {snapshot.pendingFiles.length}. Erro simulado: {snapshot.lastError}. Gravações do App: {snapshot.counters.successfulWrites}/{snapshot.counters.writeAttempts}.</p>
        <details open>
          <summary>Evidências sintéticas</summary>
          <pre aria-label="Evidências do teste" style={{whiteSpace: 'pre-wrap', overflowWrap: 'anywhere', fontSize: 12}}>{JSON.stringify(snapshot, null, 2)}</pre>
        </details>
        <p>A evidência usa o método original para conferir armazenamento mesmo durante falhas simuladas. A instrumentação registra tentativas de fetch, XMLHttpRequest e sendBeacon após carregar os módulos do App, sem conteúdo dos corpos; bytes nulos indicam tamanho desconhecido. Não captura navegações, recursos HTML/CSS, WebSocket, workers, extensões ou tráfego anterior. Não substitui o painel Network do DevTools.</p>
      </div>
      {snapshot.synthetic ? <App key={generation} /> : <p>Prepare a biblioteca sintética para carregar o aplicativo de teste.</p>}
    </>;
  }

  root.render(<Harness />);
}
