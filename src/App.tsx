import {Fragment, useEffect, useRef, useState} from 'react';
import {GROUPS, STATUSES, favoriteForSave, filterSongs, importCsv, isReviewEligible, links, listeningSearchLinks, mergeSongs, newSong, sourceLinks, suggest, type Group, type Song, type Status, type SuggestionMode} from './domain';
import {loadLibrary, recoverLibrary, saveLibrary, type Library, type LibraryRead} from './storage';
import {createRodaToken, discardRodaView, emptyRodaRevision, loadRoda, reconcileRoda, sameRodaRevision, saveRoda, type Roda, type RodaState} from './roda';
import {localDay, type PracticeEvent} from './practice';
import Evolution from './Evolution';
import BackupPanel from './BackupPanel';
import {AboutSong, MusicMetadataImport} from './MusicMetadataPanel';
import ChartSearchPilot from './ChartSearchPilot';
import SpotifyLibrary from './SpotifyLibrary';
import type {SpotifyLibrarySession} from './spotify';
import {chartSearchDemo} from './chart-candidates';
import demoBackup from '../examples/repertoire-default.json?raw';
import {parseBackup, removableDemoSongs} from './backup';
import brandIcon from './assets/ui/brand.svg';
import compassIcon from './assets/ui/compass.svg';
import externalIcon from './assets/ui/external.svg';
import favoriteIcon from './assets/ui/favorite.svg';
import reviewIcon from './assets/ui/review.svg';
import rodaIcon from './assets/ui/roda.svg';
import shuffleIcon from './assets/ui/shuffle.svg';
import cifraIcon from './assets/ui/source-cifra.svg';
import ultimateIcon from './assets/ui/source-ultimate.svg';
import trackIcon from './assets/ui/track.svg';

const labels = {cifra: 'Cifra Club', ultimate: 'Ultimate Guitar', youtube: 'YouTube', spotify: 'Spotify'};
const chartProviders = ['cifra', 'ultimate'] as const;
const listeningProviders = ['youtube', 'spotify'] as const;
const navigation = [
  {key: 'home', label: 'Início'},
  {key: 'search', label: 'Buscar'},
  {key: 'library', label: 'Biblioteca'},
  {key: 'evolution', label: 'Histórico'},
] as const;
type Page = typeof navigation[number]['key'];
type SuggestionNotice = {text: string; origin: 'track' | 'card'; scope: string};

function songCount(count: number) {
  return `${count} ${count === 1 ? 'música' : 'músicas'}`;
}

const practiceDate = new Intl.DateTimeFormat('pt-BR', {dateStyle: 'medium'});
const demoSongs = parseBackup(demoBackup);
const homePreviewSize = 5;
const emptyFilters = {query: '', group: 'Todos' as Group | 'Todos', status: 'Todos' as Status | 'Todos', playlist: '', onlySavedCharts: false};
const changedRodaLibrary = 'O repertório mudou em outra aba. Recarregue o JamHub antes de usar a roda.';
const decadeOf = (song: Song) => {
  const year = song.musicMetadata?.firstReleaseYear;
  return year == null ? '' : String(Math.floor(year / 10) * 10);
};

export default function App({showImport = false, initialLibrary = false, initialMessage, spotifySession, onOpenSpotify, onSpotifyDisconnect}: {
  showImport?: boolean;
  initialLibrary?: boolean;
  initialMessage?: string;
  spotifySession?: SpotifyLibrarySession;
  onOpenSpotify?: () => void;
  onSpotifyDisconnect?: () => void;
}) {
  const [library, setLibrary] = useState(loadLibrary);
  const {songs, events} = library;
  const libraryReady = library.status === 'ready';
  const rodaScope = libraryReady ? library.rodaScope : undefined;
  const [today, setToday] = useState(() => localDay(new Date()));
  const [trackWriteError, setTrackWriteError] = useState('');
  const [message, setMessage] = useState(initialMessage);
  const [tab, setTab] = useState<Page>(showImport || initialLibrary ? 'library' : 'home');
  const [focusTarget, setFocusTarget] = useState<string | undefined>(
    showImport && libraryReady ? 'playlist-import' : showImport || initialLibrary ? 'page-title' : undefined);
  const [showSpotify, setShowSpotify] = useState(Boolean(spotifySession));
  const [homeFilters, setHomeFilters] = useState(emptyFilters);
  const [libraryFilters, setLibraryFilters] = useState(emptyFilters);
  const [libraryDecade, setLibraryDecade] = useState('');
  const [spotifyQuery, setSpotifyQuery] = useState('');
  const [selected, setSelected] = useState<string>();
  const [suggestionMode, setSuggestionMode] = useState<SuggestionMode>();
  const [suggestionNotice, setSuggestionNotice] = useState<SuggestionNotice>();
  const [selectionRequest, setSelectionRequest] = useState<{openMobileTrack: boolean; rodaAdvance: boolean}>();
  const [title, setTitle] = useState('');
  const titleEdited = useRef(false);
  const [artist, setArtist] = useState('');
  const [url, setUrl] = useState('');
  const [favoriteFeedback, setFavoriteFeedback] = useState('');
  const [favoriteError, setFavoriteError] = useState(false);
  const [addError, setAddError] = useState('');
  const [playlist, setPlaylist] = useState('');
  const [importOpen, setImportOpen] = useState(showImport);
  const [dataToolsOpen, setDataToolsOpen] = useState(!libraryReady);
  const [reviewDemoRemoval, setReviewDemoRemoval] = useState(false);
  const [addTrackOpen, setAddTrackOpen] = useState(false);
  const file = useRef<HTMLInputElement>(null);
  const latestSongs = useRef(songs);
  const latestEvents = useRef(events);
  const suggestionRounds = useRef(new Map<SuggestionMode, {scope: string; shown: Set<string>}>());
  const [{roda, revision: rodaRevision, error: rodaError}, setRodaState] = useState<RodaState>(() => libraryReady ? loadRoda(songs, rodaScope) : {});
  const [rodaNotice, setRodaNotice] = useState('');
  const selectedHeading = useRef<HTMLHeadingElement>(null);
  const selectedTrackRow = useRef<HTMLButtonElement>(null);
  const rodaScroll = useRef<HTMLDivElement>(null);
  const trackDialog = useRef<HTMLDialogElement>(null);
  const mobileTrackButton = useRef<HTMLButtonElement>(null);
  const suggestionTrackTrigger = useRef<HTMLButtonElement | null>(null);
  const desktopTrackSummary = useRef<HTMLElement>(null);
  const favoriteDetails = useRef<HTMLDetailsElement>(null);
  const homeTrackDetails = useRef<HTMLDetailsElement>(null);
  const [mobile, setMobile] = useState(() => matchMedia('(max-width: 700px)').matches);
  const [compactDesktop, setCompactDesktop] = useState(() => matchMedia('(min-width: 701px) and (max-width: 1079px)').matches);
  const [dockOpen, setDockOpen] = useState(() => matchMedia('(min-width: 1080px)').matches);
  const active = songs.find(s => s.id === selected);
  const playlists = [...new Set(songs.flatMap(s => s.playlists))].sort((a, b) => a.localeCompare(b, 'pt-BR'));
  const filters = tab === 'home' ? homeFilters : libraryFilters;
  const setFilters = tab === 'home' ? setHomeFilters : setLibraryFilters;
  const {query, group, status, playlist: playlistFilter, onlySavedCharts} = filters;
  const localLibraryView = tab === 'library' && !(showSpotify && spotifySession);
  const decades = localLibraryView ? [...new Set(songs.map(decadeOf).filter(Boolean))].sort((a, b) => Number(b) - Number(a)) : [];
  const decade = decades.includes(libraryDecade) ? libraryDecade : '';
  const visible = filterSongs(songs, filters).filter(song => !decade || decadeOf(song) === decade);
  const lastPractice = active?.lastPlayed ? Date.parse(active.lastPlayed) : NaN;
  const practicedToday = new Set(events.flatMap(event => event.kind === 'practice' && event.localDate === today ? [event.songId] : []));
  const playedToday = Boolean(active && practicedToday.has(active.id));
  const advancedFilterCount = Number(Boolean(playlistFilter)) + Number(group !== 'Todos')
    + Number(status !== 'Todos') + Number(onlySavedCharts) + Number(Boolean(decade));
  const hasFilters = Boolean(query.trim() || advancedFilterCount);
  const isEmptyHome = tab === 'home' && songs.length === 0;
  const hasLibraryView = tab === 'search' || tab === 'library';
  const currentSession = hasLibraryView && showSpotify ? spotifySession : undefined;
  const songTotal = currentSession?.tracks.length ?? songs.length;
  const demoRemovals = tab === 'library' && !currentSession ? removableDemoSongs(songs, demoSongs) : undefined;
  if (demoRemovals?.size) for (const event of events) demoRemovals.delete(event.songId);
  const hasHomeTrack = tab === 'home' && Boolean(active);
  const showRodaErrorInTrack = active && (hasHomeTrack || (hasLibraryView && !currentSession && visible.includes(active)));

  useEffect(() => {
    const refresh = () => setToday(localDay(new Date()));
    const timer = window.setInterval(refresh, 30_000);
    document.addEventListener('visibilitychange', refresh);
    return () => {
      window.clearInterval(timer);
      document.removeEventListener('visibilitychange', refresh);
    };
  }, []);

  useEffect(() => {
    const screen = matchMedia('(max-width: 700px)');
    const compact = matchMedia('(min-width: 701px) and (max-width: 1079px)');
    const resize = () => {setMobile(screen.matches); setCompactDesktop(compact.matches);};
    screen.addEventListener('change', resize);
    compact.addEventListener('change', resize);
    return () => {screen.removeEventListener('change', resize); compact.removeEventListener('change', resize);};
  }, []);

  useEffect(() => {
    if (!selectionRequest) return;
    if (mobileTrackButton.current) {
      if (selectionRequest.openMobileTrack || trackDialog.current?.open) showTrackDialog();
      else mobileTrackButton.current.focus({preventScroll: true});
      return;
    }
    if (desktopTrackSummary.current) {
      const dock = desktopTrackSummary.current.parentElement;
      const heading = dock instanceof HTMLDetailsElement && dock.open ? selectedHeading.current : desktopTrackSummary.current;
      if (selectionRequest.rodaAdvance && dock) {
        dock.scrollTop = 0;
        if (rodaScroll.current) rodaScroll.current.scrollTop = 0;
        heading?.scrollIntoView({block: 'nearest'});
      }
      heading?.focus({preventScroll: true});
      return;
    }
    selectedHeading.current?.focus({preventScroll: true});
    selectedHeading.current?.closest('.selected')?.scrollIntoView({
      block: 'start',
      behavior: window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth',
    });
  }, [selectionRequest]);

  useEffect(() => {
    if (!focusTarget) return;
    const target = document.getElementById(focusTarget);
    target?.focus({preventScroll: true});
    if (focusTarget === 'page-title') window.scrollTo(0, 0);
    else target?.scrollIntoView({block: 'start'});
    setFocusTarget(undefined);
  }, [focusTarget]);

  function navigate(page: Page, target = 'page-title') {
    if (target === 'playlist-import') {
      setShowSpotify(false);
      setImportOpen(true);
    }
    if (target === 'repertoire-backup' || (page === 'library' && !libraryReady)) setDataToolsOpen(true);
    if (target === 'manual-track-title') setAddTrackOpen(true);
    setTab(page);
    setFocusTarget(target);
  }

  function openChartSearchFromResults() {
    const term = query.trim();
    if (term && !titleEdited.current) {
      setTitle(term);
      setAddError('');
    }
    setSelected(undefined);
    navigate('search', 'manual-track-title');
  }

  function showSavedLibrary(saved: Library & {rodaScope?: string}) {
    latestSongs.current = saved.songs;
    latestEvents.current = saved.events;
    setLibrary({...saved, status: 'ready', error: ''});
    setMessage('');
  }

  function commit(next: Song[], nextEvents = latestEvents.current, nextRodaScope = rodaScope) {
    if (!libraryReady) {
      setMessage(library.error);
      return false;
    }
    try {
      const current = loadLibrary();
      if (current.status !== 'ready' || current.rodaScope !== rodaScope || JSON.stringify(current.songs) !== JSON.stringify(latestSongs.current) ||
        JSON.stringify(current.events) !== JSON.stringify(latestEvents.current)) {
        setMessage('O repertório mudou em outra página. Recarregue antes de salvar.');
        return false;
      }
      const saved = {songs: next, events: nextEvents, rodaScope: nextRodaScope};
      saveLibrary(saved);
      showSavedLibrary(saved);
      return true;
    } catch {
      setMessage('Não foi possível salvar. Verifique o armazenamento do navegador.');
      return false;
    }
  }

  function showTrackDialog() {
    const dialog = trackDialog.current;
    if (!dialog) return;
    if (!dialog.open) dialog.showModal();
    dialog.scrollTop = 0;
    if (rodaScroll.current) rodaScroll.current.scrollTop = 0;
    selectedHeading.current?.focus({preventScroll: true});
  }

  function closeRodaTrack() {
    if (trackDialog.current?.open) {
      trackDialog.current.close();
    } else if (desktopTrackSummary.current) {
      setDockOpen(false);
      setFocusTarget('desktop-track-summary');
    } else {
      selectedTrackRow.current?.focus({preventScroll: true});
      setSelected(undefined);
    }
  }

  function openSuggestedTrack(trigger: HTMLButtonElement, editFavorite = false) {
    if (mobile) {
      suggestionTrackTrigger.current = trigger;
      showTrackDialog();
    } else setDockOpen(true);
    if (editFavorite) {
      if (homeTrackDetails.current) homeTrackDetails.current.open = true;
      if (favoriteDetails.current) favoriteDetails.current.open = true;
    }
    setFocusTarget(editFavorite ? 'favorite-url' : 'selected-track-title');
  }

  function choose(song: Song, {keepRoda = false, openMobileTrack = false, focusTrack = true, rodaAdvance = false} = {}) {
    if (!keepRoda && roda) storeRoda(undefined);
    setRodaNotice('');
    setSuggestionMode(undefined);
    setSuggestionNotice(undefined);
    setSelected(song.id);
    setUrl(song.favoriteUrl ?? '');
    setFavoriteFeedback('');
    setFavoriteError(false);
    setTrackWriteError('');
    setAddError('');
    if (focusTrack) setSelectionRequest({openMobileTrack, rodaAdvance});
  }

  function update(patch: Partial<Song>, event?: PracticeEvent) {
    const previous = latestSongs.current.find(song => song.id === active?.id);
    if (!previous) return false;
    const updated = {...previous, ...patch};
    const nextEvents = event ? [...latestEvents.current, event] : latestEvents.current;
    if (!commit(latestSongs.current.map(song => song.id === updated.id ? updated : song), nextEvents)) {
      setTrackWriteError('Não foi possível salvar a alteração. Recarregue a página e tente novamente.');
      return false;
    }
    setTrackWriteError('');
    if (tab !== 'home' && !filterSongs([updated], filters).length) setFocusTarget('repertoire-filter');
    return true;
  }

  function recordPractice() {
    if (!active) return;
    const now = new Date();
    const localDate = localDay(now);
    setToday(localDate);
    if (latestEvents.current.some(event => event.kind === 'practice' && event.songId === active.id && event.localDate === localDate)) return;
    const recordedAt = now.toISOString();
    const previous = latestSongs.current.find(song => song.id === active.id);
    const last = Date.parse(previous?.lastPlayed ?? '');
    const patch = last > now.getTime() ? {} : {lastPlayed: recordedAt};
    update(patch, {kind: 'practice', songId: active.id, localDate, recordedAt});
  }

  function changeStatus(to: Status) {
    const previous = latestSongs.current.find(song => song.id === active?.id);
    if (!previous || previous.status === to) return;
    const now = new Date();
    const id = Array.from(crypto.getRandomValues(new Uint8Array(16)), byte => byte.toString(16).padStart(2, '0')).join('');
    update({status: to}, {kind: 'status', id, songId: previous.id,
      localDate: localDay(now), recordedAt: now.toISOString(), from: previous.status, to});
  }

  async function handleFile(f: File) {
    try {
      if (f.size > 5 * 1024 * 1024) {
        setMessage('Arquivo acima de 5 MB. Divida a playlist.');
        return;
      }
      const result = addCsv(await f.text(), playlist.trim() || f.name.replace(/\.csv$/i, ''));
      if (result) setMessage(`${result.added} novas músicas; ${result.skipped} linhas sem título/artista ignoradas. ${result.songs.length} músicas únicas no arquivo.`);
    } catch (error) {
      setMessage(error instanceof Error ? error.message : 'Falha ao importar.');
    } finally {
      if (file.current) file.current.value = '';
    }
  }

  function addCsv(text: string, name: string) {
    const result = importCsv(text, name);
    const current = latestSongs.current;
    const next = mergeSongs(current, result.songs);
    return commit(next) ? {...result, added: next.length - current.length} : undefined;
  }

  function startDemo() {
    if (commit(mergeSongs(latestSongs.current, demoSongs))) {
      clearFilters();
      navigate('home');
      setMessage('Repertório de demonstração carregado. Experimente Tocar agora.');
    }
  }

  function removeDemo() {
    if (!demoRemovals?.size) return;
    const current = loadLibrary();
    if (current.status !== 'ready' || current.rodaScope !== rodaScope ||
      JSON.stringify(current.songs) !== JSON.stringify(latestSongs.current)) {
      setMessage('O repertório mudou. Recarregue antes de remover os exemplos.');
      return;
    }
    const remainingSongs = current.songs.filter(song => !demoRemovals.has(song.id));
    const saved = loadRoda(current.songs, rodaScope);
    const currentRoda = sameRodaRevision(saved.revision, rodaRevision) && roda ? roda : saved.roda;
    let remainingRoda = currentRoda && reconcileRoda(currentRoda, remainingSongs);
    const nextScope = createRodaToken();
    const keepsSession = Boolean(remainingRoda && saved.revision?.raw && remainingRoda.sessionId === saved.revision.sessionId);
    let nextRevision = emptyRodaRevision;
    if (remainingSongs.length > 0 && !saved.revision) {
      setMessage('Não foi possível conferir a roda salva. Verifique o armazenamento antes de remover os exemplos.');
      return;
    }
    if (remainingRoda) {
      if (!keepsSession) remainingRoda = {...remainingRoda, sessionId: createRodaToken()};
      const copied = saveRoda(remainingRoda, nextScope, emptyRodaRevision, keepsSession ? 'carry' : 'start');
      if (copied.status !== 'saved') {
        setMessage('Não foi possível preservar a roda antes de remover os exemplos. Verifique o armazenamento e tente novamente.');
        return;
      }
      nextRevision = copied.revision;
    }
    function discardStagedRoda() {
      if (!remainingRoda) return;
      if (keepsSession) discardRodaView(remainingRoda.sessionId, nextScope);
      else saveRoda(undefined, nextScope);
    }
    if (remainingSongs.length > 0 && !sameRodaRevision(loadRoda(current.songs, rodaScope).revision, saved.revision)) {
      discardStagedRoda();
      setMessage('A roda mudou em outra aba. Confirme a remoção novamente.');
      return;
    }
    // Rotate the scope with the library write, even if the old key cannot be removed.
    if (!commit(remainingSongs, latestEvents.current, nextScope)) {
      discardStagedRoda();
      return;
    }
    if (keepsSession && remainingRoda) discardRodaView(remainingRoda.sessionId, rodaScope);
    else saveRoda(undefined, rodaScope);
    const latest = loadRoda(remainingSongs, nextScope);
    setRodaState(latest.revision ? latest : {roda: remainingRoda, revision: nextRevision, error: latest.error});
    if (selected && demoRemovals.has(selected)) setSelected(undefined);
    suggestionRounds.current.clear();
    clearFilters();
    setReviewDemoRemoval(false);
    setMessage('Exemplos removidos. As músicas com alterações foram preservadas.');
    setFocusTarget('page-title');
  }

  function recommend(mode: SuggestionMode, from: 'home' | 'play-now' | 'track' | 'card' = 'home') {
    const scope = JSON.stringify(filters);
    const previous = suggestionRounds.current.get(mode);
    const shown = previous?.scope === scope ? previous.shown : new Set<string>();
    suggestionRounds.current.set(mode, {scope, shown});
    const song = suggest(visible, group, mode, selected, undefined, shown);
    const fromSuggestion = from === 'track' || from === 'card';
    if (fromSuggestion && song?.id === selected) {
      setSuggestionNotice({origin: from, scope, text: 'Esta é a única faixa elegível. Ajuste os filtros para ver outras opções.'});
      return;
    }
    if (song) {
      if (shown.has(song.id)) shown.clear();
      shown.add(song.id);
      choose(song, {openMobileTrack: from === 'play-now' && mobile && !song.favoriteUrl, focusTrack: from !== 'card'});
      setSuggestionMode(mode);
      setMessage('');
    } else if (mode === 'review' && !fromSuggestion) {
      setMessage(songs.some(isReviewEligible)
        ? 'Nenhuma faixa em Aprendendo ou Dominada nos filtros atuais. Ajuste os filtros para revisar.'
        : 'Seu repertório ainda não tem faixas em Aprendendo ou Dominada. Use Tocar agora ou altere o domínio de uma faixa.');
    } else {
      const target = group === 'Todos' ? 'nos filtros atuais' : `no grupo ${group} com os filtros atuais`;
      const eligible = mode === 'review' ? ' em Aprendendo ou Dominada' : mode === 'discover' ? ' para aprender' : '';
      const notice = `Nenhuma música${eligible} ${target}. Ajuste os filtros ou classifique seu repertório.`;
      if (fromSuggestion) setSuggestionNotice({origin: from, scope, text: notice});
      else setMessage(notice);
    }
  }

  function storeRoda(next: Roda | undefined) {
    const storedLibrary = loadLibrary();
    if (storedLibrary.status === 'ready' && storedLibrary.rodaScope !== rodaScope) {
      setRodaState({error: changedRodaLibrary});
      return false;
    }
    const expected = rodaRevision ?? emptyRodaRevision;
    const starting = Boolean(next && next.sessionId !== expected.sessionId);
    const saved = storedLibrary.status === 'ready' ? saveRoda(next, rodaScope, expected, starting ? 'start' : 'update') : undefined;
    if (saved?.status === 'changed') {
      const latestLibrary = loadLibrary();
      if (latestLibrary.status === 'ready' && latestLibrary.rodaScope !== rodaScope) {
        setRodaState({error: changedRodaLibrary});
        return false;
      }
      const latest = loadRoda(latestSongs.current, rodaScope);
      setRodaState({...latest, error: latest.error ?? (latest.roda
        ? 'A roda mudou em outra aba. Use Retomar roda para voltar à posição salva.'
        : 'A roda foi encerrada em outra aba. Use Modo roda para iniciar uma nova.')});
      return false;
    }
    if (saved?.status !== 'saved' && !next) {
      setRodaState({roda, revision: rodaRevision, error: 'Não foi possível apagar a roda salva. Verifique o armazenamento e tente encerrar novamente.'});
      return false;
    }
    setRodaState({roda: next, revision: saved?.status === 'saved' ? saved.revision : rodaRevision, error: saved?.status === 'saved' ? undefined :
      'Não foi possível salvar a posição da roda. Ela pode voltar à última posição salva ao reabrir o JamHub.'});
    return true;
  }

  function startRoda() {
    setTab('home');
    if (roda) {
      const song = songs.find(song => song.id === roda.ids[roda.index]);
      if (song) {
        if (storeRoda(roda)) choose(song, {keepRoda: true});
        return;
      }
    }
    const candidates = filterSongs(songs, homeFilters);
    const first = candidates[0];
    if (!first) {
      setMessage('Nenhuma música disponível para a roda. Ajuste os filtros.');
      if (tab !== 'home') setFocusTarget('page-title');
      return;
    }
    if (!storeRoda({ids: candidates.map(song => song.id), index: 0,
      label: homeFilters.group === 'Todos' ? 'Repertório' : homeFilters.group, sessionId: createRodaToken()})) return;
    setMessage('');
    choose(first, {keepRoda: true});
  }

  function advanceRoda() {
    if (!roda) return;
    const index = roda.index + 1;
    const next = latestSongs.current.find(song => song.id === roda.ids[index]);
    if (!next) {
      finishRoda('Roda concluída.');
      return;
    }
    if (!storeRoda({...roda, index})) {
      setFocusTarget('selected-track-title');
      return;
    }
    if (tab !== 'home') window.scrollTo(0, 0);
    setTab('home');
    if (!mobile) setDockOpen(true);
    choose(next, {keepRoda: true, openMobileTrack: mobile, rodaAdvance: true});
  }

  function finishRoda(notice: string) {
    if (storeRoda(undefined)) setRodaNotice(notice);
    setFocusTarget('selected-track-title');
  }

  function add() {
    if (!title.trim() || !artist.trim()) {
      setAddError('Informe música e artista.');
      setMessage('');
      return;
    }
    const song = newSong(title, artist, 'Cadastro manual');
    const next = mergeSongs(songs, [song]);
    if (commit(next)) {
      const saved = next.find(s => s.id === song.id)!;
      if (!filterSongs([saved], filters).length) clearFilters();
      choose(saved, {keepRoda: true});
      setMessage('Música disponível na biblioteca.');
      setTitle('');
      titleEdited.current = false;
      setArtist('');
      setAddTrackOpen(false);
    }
  }

  function saveFavorite(value = url) {
    const favorite = favoriteForSave(value);
    if ('error' in favorite) {
      setFavoriteFeedback(favorite.error === 'root'
        ? 'Cole o link da página da música.'
        : 'Use um endereço HTTPS do Cifra Club ou Ultimate Guitar.');
      setFavoriteError(true);
      setMessage('');
      return false;
    }
    if (update({favoriteUrl: favorite.url})) {
      setUrl(favorite.url ?? '');
      setFavoriteFeedback(favorite.url ? 'Cifra favorita salva.' : 'Cifra favorita removida.');
      setFavoriteError(false);
      return true;
    } else {
      setFavoriteFeedback('Não foi possível salvar a cifra. Verifique o armazenamento do navegador.');
      setFavoriteError(true);
      return false;
    }
  }

  function clearFilters() {
    setFilters(emptyFilters);
    if (tab === 'library') setLibraryDecade('');
  }

  function restoreBackup(replacement: Library, reviewed: LibraryRead) {
    if (reviewed !== library || reviewed.songs !== latestSongs.current || reviewed.events !== latestEvents.current) {
      return 'A biblioteca mudou desde a revisão. Recarregue o app e selecione o backup novamente.';
    }

    if (reviewed.status === 'unavailable') return reviewed.error;
    // A successful restore invalidates the previous queue in the same write as the library.
    const restored = {...replacement, rodaScope: createRodaToken()};
    if (reviewed.status === 'corrupt') {
      try {
        recoverLibrary(reviewed, restored);
        showSavedLibrary(restored);
      } catch (error) {
        return error instanceof Error ? error.message : 'Não foi possível recuperar a biblioteca. Recarregue e selecione o backup novamente.';
      }
    } else {
      const current = loadLibrary();
      if (current.status === 'unavailable') return current.error;
      if (current.status === 'corrupt') return 'A biblioteca ficou ilegível desde a prévia. Recarregue o JamHub para iniciar a recuperação.';
      if (current.rodaScope !== reviewed.rodaScope || JSON.stringify(current.songs) !== JSON.stringify(reviewed.songs) ||
        JSON.stringify(current.events) !== JSON.stringify(reviewed.events)) {
        return 'A biblioteca mudou desde a revisão. Recarregue o app e selecione o backup novamente.';
      }
      if (!commit(restored.songs, restored.events, restored.rodaScope)) {
        return 'Não foi possível gravar o backup. Verifique o armazenamento do navegador.';
      }
    }
    setSelected(undefined);
    setSuggestionMode(undefined);
    setSuggestionNotice(undefined);
    setUrl('');
    setFavoriteFeedback('');
    setFavoriteError(false);
    suggestionRounds.current.clear();
    saveRoda(undefined, rodaScope);
    setRodaState({revision: emptyRodaRevision});
    setRodaNotice('');
    setHomeFilters(emptyFilters);
    setLibraryFilters(emptyFilters);
    navigate('library', 'repertoire-backup');
  }

  const sources = sourceLinks(active?.title ?? title, active?.artist ?? artist);
  const externalSearches = links(active?.title ?? title, active?.artist ?? artist);
  const currentRoda = roda && roda.ids[roda.index] === active?.id ? roda : undefined;
  const fromPlayNow = hasHomeTrack && suggestionMode === 'any';
  const canSuggestAnother = hasHomeTrack && suggestionMode !== undefined && !currentRoda &&
    (!fromPlayNow || visible.some(song => song.id === active?.id));
  const currentSuggestionNotice = suggestionNotice?.scope === JSON.stringify(filters) ? suggestionNotice : undefined;
  const catalogProvider = chartProviders.find(key => sources[key].direct);
  const catalogChart = catalogProvider ? sources[catalogProvider].href : undefined;
  const suggestedChart = active?.favoriteUrl ?? catalogChart;
  const cardChart = mobile ? suggestedChart : undefined;
  const homeFicha = hasHomeTrack && !currentRoda;
  const savedProvider = active?.favoriteUrl && (new URL(active.favoriteUrl).hostname.endsWith('cifraclub.com.br') ? labels.cifra : labels.ultimate);
  const mobileCatalog = fromPlayNow && !active?.favoriteUrl && catalogChart ? catalogProvider : undefined;
  const mobileQuickChart = active?.favoriteUrl ?? (mobileCatalog && catalogChart);
  const mobileTrackLabel = mobileQuickChart ? 'Ver ficha' : 'Ver cifras';
  const highlightSearch = fromPlayNow && !suggestedChart;
  const alternateChartProviders = chartProviders.filter(key => sources[key].direct && sources[key].href !== active?.favoriteUrl);
  function chartLink(key: typeof chartProviders[number], href: string, direct: boolean, variant: 'featured' | 'source' | 'manual' = 'source') {
    const action = direct ? 'Abrir cifra' : 'Buscar no Google';
    if (variant === 'featured' && homeFicha) {
      return <a className="provider-chart featured-chart" key={key} href={href} target="_blank" rel="noopener noreferrer"
        aria-label={`Abrir cifra no ${labels[key]}`}>Abrir cifra <span aria-hidden="true">↗</span></a>;
    }
    return <a className={variant === 'featured' ? 'provider-chart featured-chart' : 'provider-chart'} key={key} href={href} target="_blank" rel="noopener noreferrer">
      {variant === 'manual' ? <>
        <strong>{action} <span aria-hidden="true">↗</span></strong>
        <span>{labels[key]}</span>
      </> : <>
        <span className="chart-source-icon"><img src={key === 'cifra' ? cifraIcon : ultimateIcon} alt="" /></span>
        <span className="chart-source-text"><strong>{labels[key]}</strong> <span>{action}</span></span>
        <img className="chart-external-icon" src={externalIcon} alt="" />
      </>}
    </a>;
  }
  const featuredProvider = active && !active.favoriteUrl ? catalogProvider ?? (currentRoda ? chartProviders[0] : undefined) : undefined;
  const providerOrder = featuredProvider ? [featuredProvider, ...chartProviders.filter(key => key !== featuredProvider)] : chartProviders;
  const chartButtons = providerOrder.map(key => {
    const repeatsFavorite = Boolean(active?.favoriteUrl && sources[key].href === active.favoriteUrl);
    const href = repeatsFavorite ? externalSearches[key] : sources[key].href;
    return chartLink(key, href, sources[key].direct && !repeatsFavorite, key === featuredProvider ? 'featured' : 'source');
  });
  const manualListeningButtons = listeningProviders.map(key =>
    <a key={key} href={sources[key].href} target="_blank" rel="noopener noreferrer">{labels[key]} ↗</a>);
  const trackListening = active && listeningSearchLinks(active.title, active.artist);

  const spotifyAvailable = Boolean(import.meta.env.VITE_SPOTIFY_CLIENT_ID?.trim());
  const lastInRoda = currentRoda && currentRoda.index + 1 === currentRoda.ids.length;
  const alternateCharts = active && alternateChartProviders.length > 0 && <details className="chart-alternatives" key={`chart-alternatives-${active.id}`}>
    <summary>Buscar outras versões</summary>
    <div className="sources chart-actions track-chart-actions" role="group" aria-label="Buscar outras versões">
      {alternateChartProviders.map(key => chartLink(key, externalSearches[key], false))}
    </div>
  </details>;
  const favoriteEditor = active && <details className="disclosure track-extras" key={`favorite-${active.id}`} ref={favoriteDetails}>
    <summary>{active.favoriteUrl ? 'Editar cifra favorita' : 'Salvar cifra favorita'}</summary>
    <form className="favorite-form" onSubmit={e => {e.preventDefault(); saveFavorite();}}>
      <label htmlFor="favorite-url">Link da cifra</label>
      <input id="favorite-url" aria-invalid={favoriteError} aria-describedby={favoriteFeedback ? 'favorite-help favorite-feedback' : 'favorite-help'} inputMode="url" autoCapitalize="none" spellCheck={false} placeholder="https://…" value={url} onChange={e => {setUrl(e.target.value); setFavoriteFeedback(''); setFavoriteError(false);}} />
      <p id="favorite-help" className="muted">Use um link HTTPS do Cifra Club ou Ultimate Guitar.</p>
      <div className="controls">
        <button type="submit" disabled={!url.trim()}>Salvar link</button>
        {active.favoriteUrl && <button type="button" onClick={() => saveFavorite('')}>Remover favorita</button>}
      </div>
      {favoriteFeedback && <p id="favorite-feedback" role={favoriteError ? 'alert' : 'status'} className={'form-feedback' + (favoriteError ? ' error' : '')}>{favoriteFeedback}</p>}
    </form>
  </details>;
  const practiceButton = <button className={playedToday ? 'practice-done' : currentRoda || homeFicha ? undefined : 'primary'}
    aria-disabled={playedToday || undefined} onClick={recordPractice}>
    {playedToday ? <>Tocada hoje <span aria-hidden="true">✓</span></> : 'Toquei hoje'}
  </button>;
  const performanceActions = !currentRoda && <div className="performance-actions">
    {homeFicha && <span className="home-practice-label">Prática</span>}
    {practiceButton}
    {mobile && canSuggestAnother && suggestionMode && <button onClick={() => recommend(suggestionMode, 'track')}>Sugerir outra</button>}
  </div>;
  const practiceHistory = <p className="muted practice-date" aria-live="polite">
    {playedToday ? 'Última prática: hoje' : Number.isFinite(lastPractice) ? `Última prática: ${practiceDate.format(lastPractice)}` : 'Nenhuma prática registrada.'}
  </p>;
  const trackBody = active && <>
    {currentRoda ? <div className="roda-progress">
      <div className="roda-header-row">
        <p role="status">
          <span className="roda-context"><strong>Modo roda</strong><span>{currentRoda.label}</span></span>
          <strong>{currentRoda.index + 1} de {currentRoda.ids.length}</strong>
        </p>
        <button className="roda-close" onClick={closeRodaTrack}>Fechar<span className="sr-only"> ficha</span></button>
      </div>
      <progress value={currentRoda.index + 1} max={currentRoda.ids.length} aria-label="Posição na roda" />
    </div> : null}
    {rodaError && showRodaErrorInTrack && <p className="form-feedback error" role="status">{rodaError}</p>}
    <div className="selected-meta">
      <h2 id="selected-track-title" ref={selectedHeading} tabIndex={-1}>{active.title}</h2>
      <p className="selected-artist">{active.artist}</p>
      {!hasHomeTrack && !currentRoda && <span className="tag">{active.status}</span>}
    </div>
    {homeFicha && <div className="home-chart-context">
      {active.favoriteUrl ? <p>Link salvo · {savedProvider}</p>
        : catalogProvider ? <p>Catálogo · {labels[catalogProvider]}</p>
          : <><h3>Buscar cifra</h3><p>Confira a versão nos resultados da busca.</p></>}
    </div>}
    <div className="sources chart-actions track-chart-actions" role="group" aria-label={highlightSearch ? 'Fontes para buscar no Google' : 'Cifras'}>
      {active.favoriteUrl && <a className="saved-chart" href={active.favoriteUrl} target="_blank" rel="noopener noreferrer">Minha cifra <span aria-hidden="true">↗</span></a>}
      {chartButtons}
    </div>
    {alternateCharts}
    {homeFicha && performanceActions}
    {trackListening && <div className="track-listening">
      <div role="group" aria-labelledby="track-listen-title">
        <p id="track-listen-title">Ouvir a música</p>
        <div className="sources">
          {listeningProviders.map(key => <a key={key} href={trackListening[key]} target="_blank" rel="noopener noreferrer"
            aria-label={currentRoda || homeFicha ? `Buscar no ${labels[key]}` : undefined}>
            {currentRoda || homeFicha ? labels[key] : `Buscar no ${labels[key]}`} <span aria-hidden="true">↗</span>
          </a>)}
        </div>
      </div>
      <div role="group" aria-labelledby="track-karaoke-title">
        <p id="track-karaoke-title">Tocar junto</p>
        <div className="sources">
          <a href={trackListening.karaoke} target="_blank" rel="noopener noreferrer"
            aria-label={currentRoda ? 'Buscar karaokê no YouTube' : undefined}>
            {currentRoda ? 'Karaokê no YouTube' : 'Buscar karaokê no YouTube'} <span aria-hidden="true">↗</span>
          </a>
        </div>
      </div>
    </div>}
    {!homeFicha && performanceActions}
    {trackWriteError && <p className="form-feedback error" role="alert">{trackWriteError}</p>}
    {mobile && canSuggestAnother && currentSuggestionNotice?.origin === 'track' && <p className="form-feedback" role="status">{currentSuggestionNotice.text}</p>}
    {!currentRoda && !(hasHomeTrack && playedToday) && practiceHistory}
    {rodaNotice && <p className="form-feedback" role="status">{rodaNotice}</p>}
    {import.meta.env.DEV && import.meta.env.MODE === 'chart-pilot' && location.hostname === '127.0.0.1' && !currentRoda && chartSearchDemo.has(active.id) &&
      <ChartSearchPilot key={active.id} song={active} onSave={saveFavorite} />}
    <div className="track-tools">
      {!hasHomeTrack && !currentRoda && favoriteEditor}
      <details className="disclosure track-extras" key={`details-${active.id}`} ref={hasHomeTrack ? homeTrackDetails : undefined}>
        <summary>{hasHomeTrack || currentRoda ? 'Detalhes da faixa' : 'Domínio e grupos'}</summary>
        {currentRoda && practiceHistory}
        {(hasHomeTrack || currentRoda) && favoriteEditor}
        {(hasHomeTrack || currentRoda) && active.playlists.length > 0 && <p className="muted track-details-playlists">Playlists · {active.playlists.join(' · ')}</p>}
        <div className="controls">
          <label>Domínio <select value={active.status} onChange={e => changeStatus(e.target.value as Status)}>{STATUSES.map(s => <option key={s}>{s}</option>)}</select></label>
        </div>
        <div className="groups" role="group" aria-label="Grupos da música">{GROUPS.map(g => <label key={g}><input type="checkbox" checked={active.groups.includes(g)} onChange={e => update({groups: e.target.checked ? [...active.groups, g] : active.groups.filter(x => x !== g)})} />{g}</label>)}</div>
      </details>
      <AboutSong key={active.id} metadata={active.musicMetadata} />
    </div>
    {currentRoda && !lastInRoda && <button className="end-roda" onClick={() => finishRoda('Roda encerrada.')}>Encerrar roda</button>}
  </>;
  const trackPanel = active && <section className={`panel selected${currentRoda ? ' with-roda-footer' : ''}`} aria-labelledby="selected-track-title">
    {currentRoda ? <div className="roda-scroll" ref={rodaScroll}>{trackBody}</div> : trackBody}
    {currentRoda && <div className="roda-footer">
      {practiceButton}
      <button className="primary" onClick={advanceRoda}>
        <span>{lastInRoda ? 'Concluir roda' : 'Próxima música'}</span>
        {!lastInRoda && <span aria-hidden="true">→</span>}
      </button>
    </div>}
  </section>;

  const recent = tab === 'home' ? visible.flatMap(song => {
    const time = Date.parse(song.lastPlayed ?? '');
    return Number.isFinite(time) ? [{song, time}] : [];
  })
    .sort((a, b) => b.time - a.time).slice(0, 3).map(({song}) => song) : [];
  const recentIds = new Set(recent.map(song => song.id));
  const homeRepertoire = tab === 'home' ? visible.filter(song => !recentIds.has(song.id)).slice(0, homePreviewSize) : [];
  const renderTracks = (tracks: Song[], showPractice = false) => <div className="tracks">{tracks.map(s => <Fragment key={s.id}>
    <div className="track-row">
      <button ref={tab !== 'home' && s.id === selected ? selectedTrackRow : undefined}
        className={'track ' + (s.id === selected ? 'chosen' : '')} aria-expanded={tab !== 'home' ? s.id === selected : undefined}
        aria-pressed={tab === 'home' ? s.id === selected : undefined} onClick={() => {
          if (tab !== 'home' && s.id === selected) setSelected(undefined);
          else choose(s, {keepRoda: tab !== 'home'});
        }}>
        <span className="art" aria-hidden="true">{tab === 'home' ? <img src={trackIcon} alt="" /> : '♫'}</span>
        <span className="track-text">
          <strong>{s.title}</strong>
          <small>{s.artist}</small>
          {showPractice && practicedToday.has(s.id) && <small className="home-track-practice">Tocada hoje</small>}
          {tab !== 'home' && s.playlists.length > 0 && <small className="track-playlists">{s.playlists.join(' · ')}</small>}
        </span>
        {tab !== 'home' && <span className="tag">{s.status}</span>}
      </button>
      {s.favoriteUrl ? <a className="track-favorite" href={s.favoriteUrl} target="_blank" rel="noopener noreferrer" aria-label={`Abrir Minha cifra de ${s.title} — ${s.artist}`}>Cifra <span aria-hidden="true">↗</span></a>
        : tab === 'home' && <button className="home-row-ficha" aria-label={`Ver ficha de ${s.title}`} onClick={event => {
          if (mobile) suggestionTrackTrigger.current = event.currentTarget;
          else setDockOpen(true);
          choose(s, {openMobileTrack: true});
        }}>Ficha</button>}
    </div>
    {tab !== 'home' && s.id === selected && trackPanel}
  </Fragment>)}</div>;
  const results = !(tab === 'home' && recent.length > 0 && homeRepertoire.length === 0) && <section aria-label="Resultados do repertório">
    {tab === 'home' && <div className="home-repertoire-heading"><h2>Do seu repertório</h2><button aria-label={`Ver biblioteca, ${songCount(songs.length)}`} onClick={() => navigate('library')}>{songCount(songs.length)}</button></div>}
    {tab === 'search' && <h2>Resultados do repertório</h2>}
    {visible.length === 0 ? <div className="empty empty-results">
      <p>{songs.length ? 'Nenhuma música com os filtros atuais.' : 'Seu repertório está vazio.'}</p>
      {tab === 'search' && <button onClick={openChartSearchFromResults}>Buscar cifra de outra música</button>}
    </div> : renderTracks(tab === 'home' ? homeRepertoire : visible)}
  </section>;

  const desktopDock = hasHomeTrack && active && <details className="home-track-dock" open={dockOpen} onToggle={event => setDockOpen(event.currentTarget.open)}>
    <summary id="desktop-track-summary" ref={desktopTrackSummary}><span>{currentRoda ? 'Modo roda' : 'Sua música'}</span><strong>{active.title}</strong><span className="dock-close">Fechar</span></summary>
    {trackPanel}
  </details>;
  const brand = <div className="brand"><span className="brand-mark"><img src={brandIcon} alt="" /></span>JamHub</div>;

  return <div className={`shell${tab === 'home' ? ' is-home' : ''}${hasHomeTrack ? ' has-home-track' : ''}`}>
    <aside>
      {brand}
      <nav aria-label="Navegação principal">{navigation.map(({key, label}) =>
        <button key={key} className={tab === key ? 'nav active' : 'nav'} aria-current={tab === key ? 'page' : undefined} onClick={() => navigate(key)}>
          <span className={`nav-icon nav-icon-${key}`} aria-hidden="true" />
          <span className="nav-label">{label}</span>
        </button>)}
        {songs.length > 0 && <button className="nav" onClick={startRoda} aria-label={roda ? 'Retomar roda na navegação' : 'Abrir roda'}>
          <span className="nav-icon nav-icon-roda" aria-hidden="true" /><span className="nav-label">Roda</span>
        </button>}
      </nav>
      {tab === 'home' && libraryReady && <div className="home-sidebar-tools">
        {songs.length > 0 && <div role="group" aria-label="Filtrar sugestões por grupo">
          <p>Seus grupos</p>
          {GROUPS.map(name => <button key={name} aria-pressed={group === name} onClick={() => {
            setHomeFilters(previous => ({...previous, group: previous.group === name ? 'Todos' : name}));
          }}>{name}</button>)}
        </div>}
        <button className="home-sidebar-import" onClick={() => navigate('library', 'playlist-import')}>Importar playlists</button>
      </div>}
    </aside>
    <main>
      {tab === 'home' && <div className="home-mobile-brand">{brand}</div>}
      <header>
        <div><h1 id="page-title" tabIndex={-1}>{tab === 'home' ? 'O que vamos tocar hoje?' : tab === 'search' ? 'Buscar música' : tab === 'evolution' ? 'Sua evolução' : 'Meu repertório'}</h1>
        </div>
        {hasLibraryView && songTotal > 0 && <span className="pill">{songCount(songTotal)}</span>}
      </header>
      {message && <div role="status" className="message">{message}<button className="message-dismiss" aria-label="Fechar aviso" onClick={() => setMessage('')}>×</button></div>}
      {rodaError && (!showRodaErrorInTrack || (hasHomeTrack && (mobile || !dockOpen))) &&
        <p className="form-feedback error" role="status">{rodaError}</p>}
      {!libraryReady && (tab !== 'library' || currentSession) && <section className="panel">
        <h2>Biblioteca local indisponível</h2>
        <p>{library.error}</p>
        {library.status === 'corrupt' && <div className="backup-controls">
          <button onClick={() => {setShowSpotify(false); navigate('library', 'repertoire-backup');}}>Abrir restauração de backup</button>
        </div>}
      </section>}
      {libraryReady && tab === 'home' && (isEmptyHome ? <section className="hero">
        <h2>Monte seu repertório</h2><p>Experimente sugestões e cifras com um repertório de exemplo, ou traga suas próprias faixas.</p>
        <div className="controls onboarding-actions">
          <button className="primary" onClick={startDemo}>Experimentar com músicas de exemplo</button>
          <button onClick={() => navigate('library', 'playlist-import')}>Importar playlist</button>
          {spotifySession && <button onClick={() => {setShowSpotify(true); navigate('library');}}>Ver sessão Spotify</button>}
          <button onClick={() => navigate('search', 'manual-track-title')}>Adicionar música</button>
          <button onClick={() => navigate('library', 'repertoire-backup')}>Restaurar backup</button>
        </div>
      </section> : <section className="home-actions" aria-label="Escolher o que tocar">
        {hasFilters && <div className="suggestion-scope">
          <p id="suggestion-scope" aria-live="polite">Sugestões filtradas · {songCount(visible.length)} no repertório filtrado</p>
          <button onClick={() => {clearFilters(); document.getElementById('play-now')?.focus();}}>Limpar filtros de sugestão</button>
        </div>}
        {active && canSuggestAnother && suggestionMode ? <section className="home-suggestion" aria-labelledby="home-suggestion-title">
          <div className="home-suggestion-meta">
            <p className="home-suggestion-label">Sua próxima música</p>
            <h2 id="home-suggestion-title" aria-live="polite">{active.title}</h2>
            <p>{[active.artist, ...active.groups].join(' · ')}</p>
          </div>
          <div className="home-suggestion-tools">
            {(cardChart || !mobile) && <button className="home-suggestion-view" aria-haspopup={mobile ? 'dialog' : undefined} onClick={event => openSuggestedTrack(event.currentTarget)}>Ver ficha <span aria-hidden="true">›</span></button>}
            <button className="home-suggestion-favorite" aria-label={active.favoriteUrl ? 'Editar cifra favorita' : 'Salvar cifra favorita'} onClick={event => openSuggestedTrack(event.currentTarget, true)}><img src={favoriteIcon} alt="" /></button>
          </div>
          <div className="home-suggestion-actions">
            {cardChart ? <a className="home-suggestion-primary" href={cardChart} target="_blank" rel="noopener noreferrer"
              aria-label={active.favoriteUrl ? undefined : catalogProvider && `Abrir cifra no ${labels[catalogProvider]}`}>
              {active.favoriteUrl ? 'Minha cifra' : 'Abrir cifra'} <span aria-hidden="true">↗</span>
            </a> : mobile && <button className="home-suggestion-primary" aria-haspopup="dialog" onClick={event => openSuggestedTrack(event.currentTarget)}>Ver opções de busca</button>}
            <button className="home-suggestion-next" onClick={() => recommend(suggestionMode, 'card')}>
              {!mobile && <img src={shuffleIcon} alt="" />}Outra música
            </button>
          </div>
          {currentSuggestionNotice?.origin === 'card' && <p className="home-suggestion-notice" role="status">{currentSuggestionNotice.text}</p>}
        </section> : <div className="home-play-intro">
          <div className="home-play-copy"><h2>Uma música do seu repertório</h2>
            <p>Receba uma sugestão para começar a tocar.</p></div>
          <button id="play-now" className="home-action home-action-play primary" aria-describedby={hasFilters ? 'suggestion-scope' : undefined} onClick={() => recommend('any', 'play-now')}>
            <img src={shuffleIcon} alt="" />Tocar agora
          </button>
        </div>}
        <div className="home-modes">
          <button className="home-action home-action-learn" aria-label="Descobrir músicas para aprender" onClick={() => recommend('discover')}>
            <img src={compassIcon} alt="" />Aprender
          </button>
          <button className="home-action home-action-review" aria-label="Revisar músicas em estudo ou dominadas" onClick={() => recommend('review')}>
            <img src={reviewIcon} alt="" />Revisar
          </button>
          <button className="home-action home-action-roda" onClick={startRoda}>
            <img src={rodaIcon} alt="" /><span>{roda ? 'Retomar roda' : 'Modo roda'}{roda && <small>Faixa {roda.index + 1} de {roda.ids.length}</small>}</span>
          </button>
        </div>
      </section>)}
      {compactDesktop && desktopDock}
      {tab !== 'home' && roda && <button className="resume-roda" onClick={startRoda}>Retomar roda · faixa {roda.index + 1} de {roda.ids.length}</button>}
      {hasLibraryView && spotifySession && <div className="library-scopes" role="group" aria-label="Origem das músicas">
        <button aria-pressed={!showSpotify} onClick={() => setShowSpotify(false)}>Repertório salvo</button>
        <button aria-pressed={showSpotify} onClick={() => setShowSpotify(true)}>Sessão Spotify</button>
      </div>}
      {currentSession && <details className="disclosure session-options">
        <summary>Opções da sessão Spotify</summary>
        <p>As faixas ficam disponíveis até você sair, recarregar ou desconectar.</p>
        <div className="controls">
          <button onClick={onOpenSpotify}>Trocar playlist</button>
            <button onClick={() => {
              setShowSpotify(false);
              setSpotifyQuery('');
              onSpotifyDisconnect?.();
              setMessage('Sessão Spotify encerrada.');
              setFocusTarget('page-title');
            }}>Desconectar Spotify</button>
        </div>
      </details>}
      {recent.length > 0 && <section className="home-recent" aria-labelledby="home-recent-title">
        <h2 id="home-recent-title">Continue praticando</h2>{renderTracks(recent, true)}
      </section>}
      {tab === 'home' && libraryReady && !isEmptyHome && results}
      {localLibraryView && libraryReady && <p className="muted metadata-coverage" role="status">
        {songs.filter(song => song.musicMetadata).length} de {songCount(songs.length)} com metadados
      </p>}
      {tab !== 'evolution' && (songs.length > 0 || currentSession) && <section className="library-filters" aria-label="Filtros do repertório">
        <label className="search-label">{currentSession ? 'Buscar na playlist' : 'Buscar no repertório'}
          <input id="repertoire-filter" className="filter-input" type="search" placeholder={currentSession ? 'Música ou artista…' : 'Música, artista ou playlist…'}
            value={currentSession ? spotifyQuery : query} onChange={e => {
              const value = e.target.value;
              if (currentSession) setSpotifyQuery(value);
              else setFilters(previous => ({...previous, query: value}));
            }} />
        </label>
        {!currentSession && <details className="disclosure">
          <summary>Filtros avançados{advancedFilterCount > 0 && <span className="filter-badge">{advancedFilterCount} {advancedFilterCount === 1 ? 'ativo' : 'ativos'}</span>}</summary>
          <div className="controls filters">
            <label>Playlist <select value={playlistFilter} onChange={e => setFilters({...filters, playlist: e.target.value})}>
              <option value="">Todas as playlists</option>{playlists.map(p => <option key={p} value={p}>{p}</option>)}
            </select></label>
            <label>Grupo <select value={group} onChange={e => setFilters({...filters, group: e.target.value as Group | 'Todos'})}>
              <option>Todos</option>{GROUPS.map(g => <option key={g}>{g}</option>)}
            </select></label>
            <label>Domínio <select value={status} onChange={e => setFilters({...filters, status: e.target.value as Status | 'Todos'})}>
              <option>Todos</option>{STATUSES.map(s => <option key={s}>{s}</option>)}
            </select></label>
            {decades.length > 0 && <label>Década <select value={decade} onChange={e => setLibraryDecade(e.target.value)}>
              <option value="">Todas as décadas</option>
              {decades.map(value => <option key={value} value={value}>Anos {value}</option>)}
            </select></label>}
            <label><input type="checkbox" checked={onlySavedCharts} onChange={e => setFilters({...filters, onlySavedCharts: e.target.checked})} />Só com cifra salva</label>
          </div>
        </details>}
        {tab === 'home' && canSuggestAnother && <button id="play-now" className="home-action home-action-restart"
          aria-describedby={hasFilters ? 'suggestion-scope' : undefined} onClick={() => recommend('any', 'play-now')}>Tocar agora</button>}
        {!currentSession && (hasFilters || tab === 'home') && <div className="filter-result">
          <p className="muted filter-count" aria-live="polite">{visible.length} de {songCount(songs.length)} nos filtros{tab === 'home' ? ' · As sugestões usam estes filtros.' : '.'}</p>
          {hasFilters && <button className="clear-filters" onClick={clearFilters}>Limpar filtros</button>}
        </div>}
      </section>}
      {tab === 'library' && !currentSession && <>
        {libraryReady && <details className="disclosure data-tools" open={importOpen} onToggle={event => setImportOpen(event.currentTarget.open)}>
        <summary>Importar playlist</summary>
        <div className="data-tools-content">
          <section className="panel import" id="playlist-import" tabIndex={-1} aria-labelledby="playlist-import-heading">
            {spotifyAvailable && <div className="import-source">
              <h2>Spotify</h2>
              {onOpenSpotify ? <button className="spotify-action" onClick={onOpenSpotify}>Escolher playlist do Spotify</button>
                : <a className="spotify-action import-spotify" href="/spotify?from=import">Escolher playlist do Spotify</a>}
            </div>}
            <h2 id="playlist-import-heading">Importar arquivo CSV</h2>
            <p>Use um CSV com título e artista. O arquivo fica no dispositivo.</p>
            <div className="import-fields">
              <label htmlFor="playlist-name">Nome da playlist <span>(opcional)</span></label>
              <input id="playlist-name" value={playlist} onChange={e => setPlaylist(e.target.value)} />
              <label className="file-action primary-file-action">
                Escolher CSV
                <input ref={file} aria-label="Arquivo CSV da playlist" aria-describedby="csv-import-help"
                  type="file" accept=".csv,text/csv" onChange={e => {const f = e.target.files?.[0]; if (f) void handleFile(f);}} />
              </label>
              <p id="csv-import-help" className="muted">A importação adiciona faixas e preserva as músicas anteriores e seu progresso.</p>
            </div>
          </section>
        </div>
        </details>}
        {libraryReady && <MusicMetadataImport songs={songs} onApply={(next, reviewed) =>
          reviewed === latestSongs.current && commit(next)} />}
        <details className="disclosure data-tools" open={dataToolsOpen} onToggle={event => setDataToolsOpen(event.currentTarget.open)}>
        <summary>Backup e repertório de exemplo</summary>
        <div className="data-tools-content">
          <BackupPanel library={library} onRestore={restoreBackup} />
          {Boolean(demoRemovals?.size) && <section className="panel demo-management">
            <h2>Repertório de exemplo</h2>
            {reviewDemoRemoval ? <>
              <p role="status">Remover {songCount(demoRemovals?.size ?? 0)} de exemplo? Faixas editadas ou presentes em outras playlists serão mantidas.</p>
              <div className="controls"><button onClick={() => setReviewDemoRemoval(false)}>Cancelar</button><button onClick={removeDemo}>Confirmar remoção</button></div>
            </> : <button onClick={() => setReviewDemoRemoval(true)}>Remover músicas de exemplo</button>}
          </section>}
        </div>
        </details>
      </>}
      {currentSession ? <SpotifyLibrary session={currentSession} songs={songs} query={spotifyQuery} /> : libraryReady &&
        (tab === 'evolution' ? <Evolution songs={songs} events={events} today={today} /> : tab !== 'home' && results)}
      {tab === 'search' && !currentSession && libraryReady && <details className="disclosure add-track" open={addTrackOpen}
        onToggle={event => setAddTrackOpen(event.currentTarget.open)}>
        <summary>Adicionar música ou buscar cifra</summary>
        <div className="add-track-content">
          <form className="add-track-form" onSubmit={e => {e.preventDefault(); add();}}>
            <label>Música<input id="manual-track-title" aria-invalid={Boolean(addError) && !title.trim()} aria-describedby={addError ? 'add-error' : undefined} value={title} onChange={e => {
              titleEdited.current = Boolean(e.target.value.trim());
              setTitle(e.target.value);
              setSelected(undefined);
              setAddError('');
            }} /></label>
            <label>Artista<input aria-invalid={Boolean(addError) && !artist.trim()} aria-describedby={addError ? 'add-error' : undefined} value={artist} onChange={e => {setArtist(e.target.value); setSelected(undefined); setAddError('');}} /></label>
            <button type="submit" className="primary">Salvar música</button>
          </form>
          {addError && <p id="add-error" role="alert" className="form-feedback error">{addError}</p>}
          {!active && title.trim() && artist.trim() && <>
            <div className="sources chart-actions" role="group" aria-label="Cifras">
              {chartProviders.map(key => chartLink(key, sources[key].href, sources[key].direct, 'manual'))}
            </div>
            <div className="sources" role="group" aria-label="Ouvir música">{manualListeningButtons}</div>
          </>}
        </div>
      </details>}
      <footer>
        Projeto pessoal · Cifras hospedadas em suas fontes originais · Não afiliado ao Spotify, Cifra Club ou Ultimate Guitar.
        {import.meta.env.VITE_JAMHUB_REVISION && <span className="app-version">Versão {import.meta.env.VITE_JAMHUB_REVISION.slice(0, 7)}</span>}
      </footer>
    </main>
    {hasHomeTrack && active && (mobile ? <>
      <div className={`mobile-track-bar${highlightSearch ? ' mobile-track-search' : ''}`}>
        <button ref={mobileTrackButton} className="mobile-track-open" aria-haspopup="dialog" aria-controls="home-track-dialog"
          aria-label={`${mobileTrackLabel} de ${active.title} — ${active.artist}`} onClick={showTrackDialog}>
          <span className="track-text"><strong>{active.title}</strong><small>{active.artist}</small></span>
          {mobileQuickChart ? <span className="track-open-chevron" aria-hidden="true" /> : <span className="track-open-label">{mobileTrackLabel}</span>}
        </button>
        {active.favoriteUrl && <a className="mobile-track-favorite" href={active.favoriteUrl} target="_blank" rel="noopener noreferrer"
          aria-label={`Minha cifra de ${active.title} — ${active.artist}`}>Minha cifra <span aria-hidden="true">↗</span></a>}
        {mobileCatalog && catalogChart && <a className="mobile-track-favorite mobile-track-catalog" href={catalogChart} target="_blank" rel="noopener noreferrer"
          aria-label={`Abrir cifra no ${labels[mobileCatalog]} de ${active.title} — ${active.artist}`}>
          <span>Abrir cifra <span aria-hidden="true">↗</span></span>
          <small>{labels[mobileCatalog]}</small>
        </a>}
      </div>
      <dialog id="home-track-dialog" className="track-dialog" ref={trackDialog} aria-labelledby="selected-track-title" onClose={() => {
        const trigger = suggestionTrackTrigger.current;
        suggestionTrackTrigger.current = null;
        (trigger?.isConnected ? trigger : mobileTrackButton.current)?.focus({preventScroll: true});
      }}>
        {!currentRoda && <div className="track-dialog-top"><span>Sua música</span><button aria-label="Fechar faixa" onClick={() => trackDialog.current?.close()}>Fechar</button></div>}
        {trackPanel}
      </dialog>
    </> : !compactDesktop && desktopDock)}
  </div>;
}
