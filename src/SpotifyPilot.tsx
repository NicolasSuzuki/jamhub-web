import {useCallback, useEffect, useRef, useState} from 'react';
import {spotifyPlaylistId, startSpotify, type SpotifyReader} from './spotify';

type Result = Awaited<ReturnType<SpotifyReader['playlistPreview']>>;
const message = (error: unknown) => error instanceof Error ? error.message : 'A leitura do Spotify falhou.';

export default function SpotifyPilot({clientId, connection}: {
  clientId: string;
  connection?: Promise<SpotifyReader>;
}) {
  const [reader, setReader] = useState<SpotifyReader>();
  const [playlists, setPlaylists] = useState<Set<string>>();
  const [selected, setSelected] = useState('');
  const [result, setResult] = useState<{read: Result; listed: boolean}>();
  const [notice, setNotice] = useState(connection ? 'Conectando ao Spotify…' : '');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(Boolean(connection));
  const request = useRef<AbortController>(null);
  const activeReader = useRef<SpotifyReader | undefined>(undefined);
  const leftPage = useRef(false);

  useEffect(() => {
    if (!connection) return;
    let ignore = false;
    void connection.then(value => {
      if (ignore) return;
      if (leftPage.current) {
        value.disconnect();
        return;
      }
      activeReader.current = value;
      setReader(value);
      setNotice('Spotify conectado. Liste suas playlists para consultar uma delas.');
    }, failure => {
      if (ignore || leftPage.current) return;
      setError(message(failure));
      setNotice('');
    }).finally(() => { if (!ignore && !leftPage.current) setBusy(false); });
    return () => { ignore = true; };
  }, [connection]);

  useEffect(() => () => request.current?.abort(), []);

  async function connect() {
    setBusy(true);
    setError('');
    setNotice('Abrindo a autorização do Spotify…');
    try { await startSpotify(clientId); } catch (failure) {
      setError(message(failure));
      setNotice('');
      setBusy(false);
    }
  }

  async function run(label: string, action: (signal: AbortSignal) => Promise<void>) {
    const controller = new AbortController();
    request.current = controller;
    setBusy(true);
    setResult(undefined);
    setError('');
    setNotice(label);
    try { await action(controller.signal); } catch (failure) {
      if (!controller.signal.aborted) {
        if (reader && !reader.connected) disconnect();
        setError(message(failure));
        setNotice('');
      }
    } finally {
      if (request.current === controller) {
        request.current = null;
        setBusy(false);
      }
    }
  }

  const disconnect = useCallback(() => {
    request.current?.abort();
    request.current = null;
    activeReader.current?.disconnect();
    activeReader.current = undefined;
    setReader(undefined);
    setPlaylists(undefined);
    setSelected('');
    setResult(undefined);
    setError('');
    setNotice('Spotify desconectado.');
    setBusy(false);
  }, []);

  useEffect(() => {
    const leave = () => {
      leftPage.current = true;
      disconnect();
    };
    // A restored history entry can reuse this document instead of remounting React.
    const restore = (event: PageTransitionEvent) => {
      if (event.persisted) disconnect();
    };
    window.addEventListener('pagehide', leave);
    window.addEventListener('pageshow', restore);
    return () => {
      window.removeEventListener('pagehide', leave);
      window.removeEventListener('pageshow', restore);
    };
  }, [disconnect]);

  return <main className="spotify-pilot">
    <a className="spotify-action" href="/">Voltar ao JamHub · Importar CSV</a>
    <section className="spotify-panel" aria-labelledby="spotify-pilot-title">
      <h1 id="spotify-pilot-title">Conectar Spotify</h1>
      <p>Teste a leitura de uma playlist do Spotify. O resultado mostra os totais e fica apenas nesta sessão.</p>
      <details className="disclosure">
        <summary>Privacidade do piloto</summary>
        <p>O navegador usa a autorização para consultar suas playlists nos servidores do Spotify. A sessão e os resultados ficam em memória. O JamHub mantém o repertório e o backup separados e não coleta telemetria. Use Desconectar para apagar a sessão ou gerencie a permissão nos apps da sua conta Spotify.</p>
      </details>
      {!clientId && <p>O piloto precisa de um Client ID configurado no build.</p>}
      {clientId && !reader && <button className="primary spotify-action" disabled={busy} onClick={() => void connect()}>
        Conectar minha conta
      </button>}
      {reader && <div className="spotify-controls">
        <button className="primary spotify-action" disabled={busy} onClick={() => void run('Carregando playlists…', async signal => {
          setPlaylists(undefined);
          setSelected('');
          const list = await reader.playlists(signal);
          setPlaylists(list);
          setNotice(list.size ? `${list.size} ${list.size === 1 ? 'playlist encontrada' : 'playlists encontradas'}.` : 'Nenhuma playlist listada na conta.');
        })}>Listar playlists</button>
        <button className="spotify-action" onClick={disconnect}>Desconectar</button>
      </div>}
      {reader && <p className="spotify-revoke">Para revogar a permissão, remova o JamHub nos <a href="https://www.spotify.com/account/apps/" target="_blank" rel="noreferrer">apps da sua conta Spotify</a>.</p>}
    </section>

    {reader && playlists && <form className="spotify-panel" onSubmit={event => {
      event.preventDefault();
      if (!selected || busy) return;
      void run('Consultando faixas…', async signal => {
        const id = spotifyPlaylistId(selected);
        const read = await reader.playlistPreview(id, signal, count => setNotice(`${count} itens lidos…`));
        setResult({read, listed: playlists.has(id)});
        setNotice('Consulta concluída.');
      });
    }}>
      <label htmlFor="spotify-playlist">Link de uma playlist sua ou colaborativa</label>
      <input id="spotify-playlist" type="url" inputMode="url" placeholder="https://open.spotify.com/playlist/…" disabled={busy} value={selected} onChange={event => {
        setSelected(event.target.value); setResult(undefined); setNotice(''); setError('');
      }} />
      <button className="primary spotify-action" disabled={busy || !selected}>Consultar faixas</button>
    </form>}
    <div aria-live="polite" role="status" className="spotify-status">{notice}</div>
    {error && <p role="alert" className="spotify-error">{error}</p>}
    {result && <section className="spotify-panel" aria-labelledby="spotify-result">
      <h2 id="spotify-result">Resultado da leitura</h2>
      <p>{result.read.processed} itens lidos · {result.read.valid} faixas com metadados · {result.read.skipped} itens ignorados</p>
      <p>{result.listed ? 'A playlist aparece na listagem da conta.' : 'A playlist foi consultada por link.'}</p>
    </section>}
  </main>;
}
