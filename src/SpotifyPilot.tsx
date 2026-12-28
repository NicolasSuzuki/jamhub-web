import {useCallback, useEffect, useRef, useState} from 'react';
import App from './App';
import {normalize} from './domain';
import {groupUsage, orderGroups} from './groups';
import {GroupBadge} from './GroupControls';
import {compareSpotifyTracks, mergeSpotifyTracks, spotifyPlaylistId, startSpotify, type SpotifyLibrarySession, type SpotifyPlaylist, type SpotifyReader} from './spotify';
import {loadLibrary, saveLibrary, type LibraryRead} from './storage';

type PlaylistResult = {
  id: string;
  name?: string;
  read: Awaited<ReturnType<SpotifyReader['playlistPreview']>>;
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
  const [localPlaylistName, setLocalPlaylistName] = useState('');
  const [result, setResult] = useState<PlaylistResult>();
  const [importReview, setImportReview] = useState<LibraryRead>();
  const [selectedGroups, setSelectedGroups] = useState<string[]>([]);
  const [libraryView, setLibraryView] = useState(false);
  const [importMessage, setImportMessage] = useState<string>();
  const [session, setSession] = useState<SpotifyLibrarySession>();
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
    else if (!libraryView && returnToPicker.current) pickerHeading.current?.focus();
    returnToPicker.current = false;
  }, [result, libraryView]);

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
    setLocalPlaylistName('');
    setResult(undefined);
    setImportReview(undefined);
    setSelectedGroups([]);
    setSession(undefined);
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
      const library = loadLibrary();
      const ids = library.error ? undefined : new Set(library.songs.map(song => song.id));
      const read = await reader.playlistPreview(id, signal, count => setNotice(`Itens lidos: ${count}…`), ids, true);
      signal.throwIfAborted();
      const names = new Set(library.songs.flatMap(song => song.playlists));
      let number = 1;
      while (names.has(`Importação Spotify ${number}`)) number++;
      setLocalPlaylistName(`Importação Spotify ${number}`);
      setImportReview(library);
      setSelectedGroups([]);
      setResult({id, name, read});
      setNotice('');
    });
  }

  const search = normalize(query);
  const matching = playlists?.filter(playlist => normalize(playlist.name).includes(search)) ?? [];
  const pageCount = Math.ceil(matching.length / pageSize);
  const comparison = result?.read.comparison;
  const sessionTracks = result?.read.sessionTracks ?? [];

  function openLibrary() {
    history.replaceState(history.state, '', '/?view=library');
    setResult(undefined);
    setImportReview(undefined);
    setSelectedGroups([]);
    setLibraryView(true);
  }

  function saveToLibrary() {
    const library = loadLibrary();
    if (library.status !== 'ready') {
      setError(library.error);
      return;
    }
    if (importReview?.status !== 'ready' || library.rodaScope !== importReview.rodaScope ||
      JSON.stringify(library.songs) !== JSON.stringify(importReview.songs) ||
      JSON.stringify(library.events) !== JSON.stringify(importReview.events) ||
      JSON.stringify(library.groups) !== JSON.stringify(importReview.groups)) {
      setImportReview(library);
      const comparison = compareSpotifyTracks(new Set(sessionTracks.map(track => track.key)), new Set(library.songs.map(song => song.id)));
      setResult(previous => previous && {...previous, read: {...previous.read, comparison}});
      setSelectedGroups([]);
      setError('O repertório mudou desde a prévia. Revise os grupos e confirme novamente.');
      return;
    }
    try {
      const availableGroups = new Set(library.groups.map(group => group.id));
      const associations = selectedGroups.filter(id => availableGroups.has(id));
      const next = mergeSpotifyTracks(library.songs, sessionTracks, localPlaylistName, associations);
      saveLibrary({...library, songs: next});
      setImportMessage(`Importação concluída. Músicas novas: ${next.length - library.songs.length}.`);
      setSession(undefined);
      openLibrary();
    } catch {
      setError('Não foi possível salvar a importação. Verifique o armazenamento do navegador.');
    }
  }

  if (libraryView) return <App initialLibrary initialMessage={importMessage} spotifySession={session} onSpotifyDisconnect={disconnect} onOpenSpotify={() => {
    history.replaceState(history.state, '', '/spotify?from=import');
    returnToPicker.current = true;
    setNotice('');
    setError('');
    setResult(undefined);
    setImportMessage(undefined);
    setLibraryView(false);
  }} />;

  return <main className="spotify-pilot">
    {session ? <button className="spotify-action" onClick={openLibrary}>← Voltar à Biblioteca</button>
      : <a className="spotify-action" href={importHref}>← Voltar ao JamHub</a>}
    <header className="spotify-header">
      <h1>{reader ? 'Playlists do Spotify' : 'Conectar Spotify'}</h1>
      {reader && <img className="spotify-attribution" src="/spotify-full-logo-white.svg" alt="Spotify" width="80" />}
    </header>

    {!reader && <section className="spotify-panel" aria-label="Conexão Spotify">
      <p>{clientId ? 'Traga uma playlist para a Biblioteca e abra as cifras durante esta sessão.'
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
      {sessionTracks.length > 0 ? <>
        <p>{sessionTracks.length} {sessionTracks.length === 1 ? 'faixa disponível' : 'faixas disponíveis'}.</p>
        <label className="spotify-search">Nome no JamHub
          <input value={localPlaylistName} maxLength={100} onChange={event => setLocalPlaylistName(event.target.value)} />
        </label>
        <fieldset className="spotify-group-selection"><legend>Grupos da importação (opcional)</legend>
          {importReview?.status === 'ready' && importReview.groups.length > 0
            ? orderGroups(importReview.groups, groupUsage(importReview.songs, importReview.groups)).map(group => <label key={group.id}>
              <input type="checkbox" checked={selectedGroups.includes(group.id)} onChange={event => {
                const checked = event.target.checked;
                setSelectedGroups(previous => checked ? [...previous, group.id] : previous.filter(id => id !== group.id));
              }} /><GroupBadge group={group} />
            </label>) : <p className="muted">Nenhum grupo disponível para associar.</p>}
          <p className="muted">Os grupos selecionados serão associados ao salvar no repertório.</p>
        </fieldset>
        <button className="primary spotify-action spotify-import-button" aria-describedby="spotify-save-help" onClick={saveToLibrary}>Salvar no repertório</button>
        <p id="spotify-save-help">Guarda título e artista neste aparelho e inclui as faixas no próximo backup.</p>
        <button className="spotify-action" aria-describedby="spotify-session-help" onClick={() => {
          setSession({name: result.name ?? 'Playlist do Spotify', url: `https://open.spotify.com/playlist/${result.id}`, tracks: sessionTracks});
          openLibrary();
        }}>Usar só nesta sessão</button>
        <p id="spotify-session-help">Disponível até sair, recarregar ou desconectar. As faixas da sessão ficam fora do backup.</p>
      </> : <p>O Spotify não retornou faixas disponíveis para esta playlist.</p>}
      <details className="disclosure spotify-details">
        <summary>Detalhes da leitura</summary>
        <p>Itens lidos: {result.read.processed} · Faixas com metadados: {result.read.valid} · Itens ignorados: {result.read.skipped}</p>
        {comparison && <p>Já no repertório: {comparison.alreadyInLibrary} · Faixas novas: {comparison.newTracks} · Repetidas: {result.read.duplicates}</p>}
        <div className="controls"><a className="spotify-action" href={`https://open.spotify.com/playlist/${result.id}`} target="_blank" rel="noreferrer">Abrir playlist no Spotify ↗</a></div>
      </details>
    </section>}

    <details className="disclosure spotify-details">
      <summary>{reader ? 'Conexão e privacidade' : 'O que o JamHub acessa?'}</summary>
      {reader && <div className="controls">
        {!result && playlists && <button className="spotify-action" disabled={busy} onClick={() => void listPlaylists(reader)}>Atualizar playlists</button>}
        <button className="spotify-action" onClick={disconnect}>Desconectar</button>
      </div>}
      <p>O JamHub consulta as playlists com permissão de leitura. A sessão e a prévia são descartadas ao sair. Se você escolher salvar no repertório, os títulos e artistas passam a fazer parte da biblioteca local e dos backups. Você pode revogar a permissão nos <a href="https://www.spotify.com/account/apps/" target="_blank" rel="noreferrer">apps da sua conta Spotify</a>.</p>
    </details>
  </main>;
}
