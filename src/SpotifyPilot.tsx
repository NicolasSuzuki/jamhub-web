import {useCallback, useEffect, useRef, useState} from 'react';
import {spotifyPlaylistId, startSpotify, type SpotifyReader} from './spotify';
import {loadSongs} from './storage';
import {sourceLinks, type Song} from './domain';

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
  const [sessionTracks, setSessionTracks] = useState<Song[]>([]);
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
    setSessionTracks([]);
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
    setSessionTracks([]);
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

  function importSession() {
    const matchedIds = result?.read.comparison?.matchedIds;
    if (!reader?.connected || !matchedIds?.length) return;
    const library = loadSongs();
    if (library.error) {
      setError(library.error);
      return;
    }
    const libraryById = new Map(library.songs.map(song => [song.id, song]));
    const tracks = matchedIds.flatMap(id => {
      const song = libraryById.get(id);
      return song ? [song] : [];
    });
    setSessionTracks(tracks);
    setError('');
    setNotice(tracks.length ? `${tracks.length} ${tracks.length === 1 ? 'faixa disponível' : 'faixas disponíveis'} nesta sessão.`
      : 'As faixas já não estão no repertório. Consulte a playlist novamente.');
  }

  return <main className="spotify-pilot">
    <a className="spotify-action" href="/">Voltar ao JamHub · Importar CSV</a>
    <section className="spotify-panel" aria-labelledby="spotify-pilot-title">
      <h1 id="spotify-pilot-title">Conectar Spotify</h1>
      <p>Consulte uma playlist do Spotify e organize as faixas que você já tem em uma lista temporária, sem CSV.</p>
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
        const library = loadSongs();
        const libraryIds = library.error ? undefined : new Set(library.songs.map(song => song.id));
        const read = await reader.playlistPreview(id, signal, count => setNotice(`${count} itens lidos…`), libraryIds);
        setResult({read, listed: playlists.has(id)});
        setNotice('Prévia concluída.');
      });
    }}>
      <label htmlFor="spotify-playlist">Link de uma playlist sua ou colaborativa</label>
      <input id="spotify-playlist" type="url" inputMode="url" placeholder="https://open.spotify.com/playlist/…" disabled={busy} value={selected} onChange={event => {
        setSelected(event.target.value); setResult(undefined); setSessionTracks([]); setNotice(''); setError('');
      }} />
      <button className="primary spotify-action" disabled={busy || !selected}>Prévia da importação</button>
    </form>}
    <div aria-live="polite" role="status" className="spotify-status">{notice}</div>
    {error && <p role="alert" className="spotify-error">{error}</p>}
    {result && <section className="spotify-panel" aria-labelledby="spotify-result">
      <h2 id="spotify-result">Resumo da playlist</h2>
      <p>{result.read.processed} itens lidos · {result.read.valid} faixas com metadados · {result.read.skipped} itens ignorados</p>
      {result.read.comparison ? <p>{result.read.comparison.newTracks} faixas novas · {result.read.comparison.alreadyInLibrary} já no repertório · {result.read.duplicates} repetidas na playlist</p>
        : <p>Biblioteca indisponível para comparar. {result.read.duplicates} repetidas na playlist.</p>}
      <p>{result.listed ? 'A playlist aparece na listagem da conta.' : 'A playlist foi consultada por link.'}</p>
      <p>Você pode usar nesta sessão as faixas que já tem no JamHub. As faixas novas ficam na prévia.</p>
      {Boolean(result.read.comparison?.matchedIds.length) && sessionTracks.length === 0 &&
        <button className="primary spotify-action" onClick={importSession}>Importar faixas do repertório para a sessão</button>}
    </section>}
    {sessionTracks.length > 0 && <section className="spotify-panel" aria-labelledby="spotify-session-tracks">
      <h2 id="spotify-session-tracks">Repertório desta sessão</h2>
      <ol className="spotify-session-tracks">
        {sessionTracks.map(song => {
          const charts = sourceLinks(song.title, song.artist);
          return <li key={song.id}>
            <strong>{song.title}</strong>
            <p>{song.artist}</p>
            <div className="sources">
              {song.favoriteUrl && <a className="favorite" href={song.favoriteUrl} target="_blank" rel="noreferrer">Minha cifra ↗</a>}
              <a href={charts.cifra.href} target="_blank" rel="noreferrer">Cifra Club ↗</a>
              <a href={charts.ultimate.href} target="_blank" rel="noreferrer">Ultimate Guitar ↗</a>
            </div>
          </li>;
        })}
      </ol>
    </section>}
  </main>;
}
