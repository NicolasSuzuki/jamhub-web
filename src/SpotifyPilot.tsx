import {useCallback, useEffect, useRef, useState} from 'react';
import {links, normalize, sourceLinks, type Song} from './domain';
import {spotifyPlaylistId, startSpotify, type SpotifyPlaylist, type SpotifyReader} from './spotify';
import {loadSongs} from './storage';

type PlaylistResult = {
  id: string;
  name?: string;
  read: Awaited<ReturnType<SpotifyReader['playlistPreview']>>;
  tracks: Song[];
};

const pageSize = 10;
const importHref = '/?view=import';
const message = (error: unknown) => error instanceof Error ? error.message : 'A leitura do Spotify falhou.';

export default function SpotifyPilot({clientId, connection}: {
  clientId: string;
  connection?: Promise<SpotifyReader>;
}) {
  const [reader, setReader] = useState<SpotifyReader>();
  const [playlists, setPlaylists] = useState<SpotifyPlaylist[]>();
  const [query, setQuery] = useState('');
  const [page, setPage] = useState(0);
  const [playlistLink, setPlaylistLink] = useState('');
  const [result, setResult] = useState<PlaylistResult>();
  const [notice, setNotice] = useState(connection ? 'Conectando ao Spotify…' : '');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(Boolean(connection));
  const request = useRef<AbortController>(null);
  const activeReader = useRef<SpotifyReader | undefined>(undefined);
  const leftPage = useRef(false);
  const resultHeading = useRef<HTMLHeadingElement>(null);
  const pickerHeading = useRef<HTMLHeadingElement>(null);
  const returnToPicker = useRef(false);

  useEffect(() => {
    if (result) resultHeading.current?.focus();
    else if (returnToPicker.current) pickerHeading.current?.focus();
    returnToPicker.current = false;
  }, [result]);

  const disconnect = useCallback(() => {
    request.current?.abort();
    request.current = null;
    activeReader.current?.disconnect();
    activeReader.current = undefined;
    setReader(undefined);
    setPlaylists(undefined);
    setQuery('');
    setPage(0);
    setPlaylistLink('');
    setResult(undefined);
    setError('');
    setNotice('Spotify desconectado.');
    setBusy(false);
  }, []);

  const run = useCallback(async (currentReader: SpotifyReader, label: string, action: (signal: AbortSignal) => Promise<void>) => {
    if (request.current) return;
    const controller = new AbortController();
    request.current = controller;
    setBusy(true);
    setError('');
    setNotice(label);
    try {
      await action(controller.signal);
    } catch (failure) {
      if (!controller.signal.aborted) {
        if (!currentReader.connected) disconnect();
        setError(message(failure));
        setNotice('');
      }
    } finally {
      if (request.current === controller) {
        request.current = null;
        setBusy(false);
      }
    }
  }, [disconnect]);

  const listPlaylists = useCallback((currentReader: SpotifyReader) => run(currentReader, 'Carregando playlists…', async signal => {
    const list = await currentReader.playlists(signal);
    signal.throwIfAborted();
    setPlaylists(list);
    setPage(0);
    setNotice('');
  }), [run]);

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
      void listPlaylists(value);
    }, failure => {
      if (ignore || leftPage.current) return;
      setError(message(failure));
      setNotice('');
      setBusy(false);
    });
    return () => { ignore = true; };
  }, [connection, listPlaylists]);

  useEffect(() => () => request.current?.abort(), []);

  useEffect(() => {
    const leave = () => {
      leftPage.current = true;
      disconnect();
    };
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

  function preview(selected?: SpotifyPlaylist) {
    if (!reader || busy) return;
    void run(reader, 'Consultando faixas…', async signal => {
      const id = selected?.id ?? spotifyPlaylistId(playlistLink);
      const name = selected?.name ?? playlists?.find(playlist => playlist.id === id)?.name;
      const library = loadSongs();
      const libraryById = new Map(library.songs.map(song => [song.id, song]));
      const ids = library.error ? undefined : new Set(libraryById.keys());
      const read = await reader.playlistPreview(id, signal, count => setNotice(`Itens lidos: ${count}…`), ids, true);
      signal.throwIfAborted();
      const tracks = read.comparison?.matchedIds.flatMap(match => {
        const song = libraryById.get(match);
        return song ? [song] : [];
      }) ?? [];
      setResult({id, name, read, tracks});
      setNotice('');
    });
  }

  const search = normalize(query);
  const matching = playlists?.filter(playlist => normalize(playlist.name).includes(search)) ?? [];
  const pageCount = Math.ceil(matching.length / pageSize);
  const comparison = result?.read.comparison;
  const newTracks = comparison?.newTracks ?? 0;

  return <main className="spotify-pilot">
    <a className="spotify-action" href={importHref}>← Voltar ao JamHub</a>
    <header className="spotify-header">
      <h1>{reader ? 'Playlists do Spotify' : 'Conectar Spotify'}</h1>
      {reader && <img className="spotify-attribution" src="/spotify-full-logo-white.svg" alt="Spotify" width="80" />}
    </header>

    {!reader && <section className="spotify-panel" aria-label="Conexão Spotify">
      <p>{clientId ? 'Conecte sua conta para encontrar as músicas das suas playlists que já estão no JamHub.'
        : 'A conexão Spotify está indisponível nesta versão.'}</p>
      {clientId && <button className="primary spotify-action" disabled={busy} onClick={() => void connect()}>Conectar minha conta</button>}
      <a className="spotify-action" href={importHref}>Importar arquivo CSV</a>
    </section>}

    <div role="status" className="spotify-status">{notice}</div>
    {error && <p role="alert" className="spotify-error">{error}</p>}

    {reader && !result && <>
      <section className="spotify-panel" aria-labelledby="spotify-picker">
        <h2 id="spotify-picker" tabIndex={-1} ref={pickerHeading}>Escolha uma playlist</h2>
        {playlists && playlists.length > 0 && <>
          {playlists.length > pageSize && <label className="spotify-search">Buscar playlist pelo nome
            <input type="search" value={query} onChange={event => {setQuery(event.target.value); setPage(0);}} />
          </label>}
          {matching.length ? <ul className="spotify-playlists">
            {matching.slice(page * pageSize, (page + 1) * pageSize).map(playlist => <li key={playlist.id}>
              <button disabled={busy} onClick={() => preview(playlist)}>{playlist.name}<span aria-hidden="true">→</span></button>
            </li>)}
          </ul> : <p>Nenhuma playlist com esse nome.</p>}
          {pageCount > 1 && <div className="spotify-pagination" aria-label="Páginas das playlists">
            <button onClick={() => setPage(page - 1)} disabled={!page}>Anterior</button>
            <p aria-live="polite">{page + 1} de {pageCount}</p>
            <button onClick={() => setPage(page + 1)} disabled={page + 1 === pageCount}>Próxima</button>
          </div>}
        </>}
        {playlists?.length === 0 && <p>Nenhuma playlist encontrada. Se você tiver o endereço, consulte por link.</p>}
        {!playlists && !busy && <button className="spotify-action" onClick={() => void listPlaylists(reader)}>Tentar listar novamente</button>}
      </section>
      <details className="spotify-panel spotify-link-form">
        <summary>Consultar por link</summary>
        <form onSubmit={event => {event.preventDefault(); if (playlistLink.trim()) preview();}}>
          <label htmlFor="spotify-playlist">Link de uma playlist sua ou colaborativa</label>
          <input id="spotify-playlist" type="url" inputMode="url" placeholder="https://open.spotify.com/playlist/…" disabled={busy} value={playlistLink}
            onChange={event => setPlaylistLink(event.target.value)} />
          <button className="spotify-action" disabled={busy || !playlistLink.trim()}>Consultar link</button>
        </form>
      </details>
    </>}

    {result && <section className="spotify-panel" aria-labelledby="spotify-result">
      <div className="spotify-result-intro">
        <h2 id="spotify-result" tabIndex={-1} ref={resultHeading}>{result.name ?? 'Playlist consultada'}</h2>
        <button className="spotify-action" onClick={() => {returnToPicker.current = true; setResult(undefined);}}>Outra playlist</button>
      </div>
      {result.tracks.length > 0 && <>
        <h3>Prontas para tocar nesta sessão</h3>
        <ol className="spotify-session-tracks">
          {result.tracks.map(song => {
            const charts = sourceLinks(song.title, song.artist);
            return <li key={song.id}>
              <strong>{song.title}</strong>
              <p>{song.artist}</p>
              <div className="sources">
                {song.favoriteUrl && <a className="favorite" href={song.favoriteUrl} target="_blank" rel="noreferrer">Minha cifra ↗</a>}
                <a href={charts.cifra.href} target="_blank" rel="noreferrer">Cifra Club ↗</a>
                <a href={charts.ultimate.href} target="_blank" rel="noreferrer">Ultimate Guitar ↗</a>
              </div>
              {(charts.cifra.direct || charts.ultimate.direct) && <details className="chart-alternatives">
                <summary>Buscar outras versões</summary>
                <div className="sources">
                  {charts.cifra.direct && <a href={links(song.title, song.artist).cifra} target="_blank" rel="noreferrer">Buscar no Cifra Club ↗</a>}
                  {charts.ultimate.direct && <a href={links(song.title, song.artist).ultimate} target="_blank" rel="noreferrer">Buscar no Ultimate Guitar ↗</a>}
                </div>
              </details>}
            </li>;
          })}
        </ol>
      </>}
      {!comparison && <p>O repertório local está indisponível para comparação.</p>}
      {comparison && !result.tracks.length && <p>Nenhuma faixa desta playlist já está no seu repertório.</p>}
      {Boolean(result.read.sessionTracks?.length) && <>
        <h3>Faixas novas nesta sessão</h3>
        <p>Disponíveis até você sair ou desconectar.</p>
        <ol className="spotify-session-tracks">
          {result.read.sessionTracks?.map(track => {
            const charts = sourceLinks(track.title, track.artist);
            return <li key={track.key}>
              <strong>{track.title}</strong>
              <p>{track.artist}</p>
              <div className="sources">
                <a href={charts.cifra.href} target="_blank" rel="noreferrer">Cifra Club ↗</a>
                <a href={charts.ultimate.href} target="_blank" rel="noreferrer">Ultimate Guitar ↗</a>
                <a href={track.url} target="_blank" rel="noreferrer">Abrir faixa no Spotify ↗</a>
              </div>
            </li>;
          })}
        </ol>
      </>}
      {newTracks > 0 && <div className="spotify-csv-recovery">
        <p>{newTracks === 1 ? '1 faixa nova. Para adicioná-la ao repertório, importe um CSV.'
          : `${newTracks} faixas novas. Para adicioná-las ao repertório, importe um CSV.`}</p>
        <a className="spotify-action" href={importHref}>Ir para importação CSV</a>
      </div>}
      <a className="spotify-action" href={`https://open.spotify.com/playlist/${result.id}`} target="_blank" rel="noreferrer">Abrir no Spotify ↗</a>
      <details className="disclosure spotify-details">
        <summary>Detalhes da leitura</summary>
        <p>Itens lidos: {result.read.processed} · Faixas com metadados: {result.read.valid} · Itens ignorados: {result.read.skipped}</p>
        {comparison && <p>Já no repertório: {comparison.alreadyInLibrary} · Faixas novas: {comparison.newTracks} · Repetidas: {result.read.duplicates}</p>}
      </details>
    </section>}

    <details className="disclosure spotify-details">
      <summary>{reader ? 'Conexão e privacidade' : 'O que o JamHub acessa?'}</summary>
      {reader && <div className="controls">
        {!result && playlists && <button className="spotify-action" disabled={busy} onClick={() => void listPlaylists(reader)}>Atualizar playlists</button>}
        <button className="spotify-action" onClick={disconnect}>Desconectar</button>
      </div>}
      <p>O JamHub consulta as playlists com permissão de leitura. A sessão e a prévia ficam em memória e são descartadas ao desconectar ou sair. Você pode revogar a permissão nos <a href="https://www.spotify.com/account/apps/" target="_blank" rel="noreferrer">apps da sua conta Spotify</a>.</p>
    </details>
  </main>;
}
