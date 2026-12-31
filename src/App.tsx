import {Fragment, useMemo, useEffect, useRef, useState} from 'react';
import {SmartCollectionsPanel} from './SmartCollectionsPanel';
import {PracticeTimer} from './PracticeTimer';
import {STATUSES, favoriteForSave, filterSongs, isReviewEligible, links, listeningSearchLinks, mergeSongs, newSong, sourceLinks, suggest, type Song, type Status, type SuggestionMode} from './domain';
import {PartialRecovery} from './PartialRecovery';
import {loadLibrary, recoverLibrary, saveLibrary, type Library, type LibraryRead} from './storage';
import {createRodaToken, deferRodaSong, discardRodaView, emptyRodaRevision, loadRoda, reconcileRoda, sameRodaRevision, saveRoda, type Roda, type RodaState} from './roda';
import './roda-defer.css';
import {dueReviews, localDay, shiftDay, type PracticeEvent, type ReviewDays} from './practice';
import './review-rating.css';
import {RodaPlanner} from './RodaPlanner';
import {RodaPedal} from './RodaPedal';
import {readingSize, readingSizes} from './roda-reading';
import './roda-reading.css';
import {orderRoda, recommendSongs, rodaCandidates, rodaDuration, type RodaOrder} from './roda-queue';
import {RodaSetlist} from './RodaSetlist';
import {SavedSetlists} from './SavedSetlists';
import {SetlistShare} from './SetlistShare';
import {dailySetlist, resolveSetlist} from './roda-setlist';
import {analyzeGroupCsv, csvIdentity, prepareGroupCsvImport, type GroupCsvAnalysis} from './csv-group-import';
import './csv-diagnostics.css';
import {GroupBadge, GroupManagement, GroupPicker, SongGroupEditor} from './GroupControls';
import {applyGroupAssociation, groupUsage, orderGroups, removeGroup, visibleSelection, type CustomGroup} from './groups';
import Evolution from './Evolution';
import RodaWakeLock from './RodaWakeLock';
import BackupPanel from './BackupPanel';
import {AboutSong, MusicMetadataImport} from './MusicMetadataPanel';
import {Discovery} from './Discovery';
import ChartSearchPilot from './ChartSearchPilot';
import SpotifyLibrary from './SpotifyLibrary';
import type {SpotifyLibrarySession} from './spotify';
import {chartSearchDemo} from './chart-candidates';
import demoBackup from '../examples/repertoire-default.json?raw';
import {finishGuide, guideFinished, isDemoSuggestion} from './first-practice';
import './first-practice.css';
import {parseBackup, removableDemoSongs} from './backup';
import brandIcon from './assets/ui/brand.svg';
const coverArt = Object.values(import.meta.glob('./assets/art/cover-*.jpg', {eager: true, query: '?url', import: 'default'})) as string[];
function artFor(id: string) { return coverArt[Array.from(id).reduce((hash, char) => (Math.imul(hash, 31) + char.charCodeAt(0)) >>> 0, 0) % coverArt.length]; }
import compassIcon from './assets/ui/compass.svg';
import externalIcon from './assets/ui/external.svg';
import favoriteIcon from './assets/ui/favorite.svg';
import reviewIcon from './assets/ui/review.svg';
import rodaIcon from './assets/ui/roda.svg';
import {PreparationEditor, RodaPreparation} from './PreparationPanel';
import shuffleIcon from './assets/ui/shuffle.svg';
import cifraIcon from './assets/ui/source-cifra.svg';
import ultimateIcon from './assets/ui/source-ultimate.svg';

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

function importSummary(unique: number, skipped: number) {
  const ignored = skipped === 1 ? '1 linha ignorada' : `${skipped} linhas ignoradas`;
  const summary = `${songCount(unique)} ${unique === 1 ? 'única' : 'únicas'} no arquivo.`;
  return skipped ? `${summary} ${ignored} por falta de título ou artista.` : summary;
}

const practiceDate = new Intl.DateTimeFormat('pt-BR', {dateStyle: 'medium'});
const demoSongs = parseBackup(demoBackup);
const homePreviewSize = 5;
const repertoirePageSize = 100;
const emptyFilters = {query: '', groupIds: [] as string[], includeUngrouped: false, status: 'Todos' as Status | 'Todos', playlist: '', onlySavedCharts: false};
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
  const {songs, events, groups} = library;
  const groupCounts = useMemo(() => groupUsage(songs, groups), [songs, groups]);
  const orderedGroups = useMemo(() => orderGroups(groups, groupCounts), [groups, groupCounts]);
  const groupNameById = (id: string) => groups.find(group => group.id === id)?.name ?? id;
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
  const [searchFilters, setSearchFilters] = useState(emptyFilters);
  const [resultPage, setResultPage] = useState<{scope: string; index: number; selected?: string}>();
  const resultPageHeading = useRef<HTMLParagraphElement>(null);
  const [bulkMode, setBulkMode] = useState(false);
  const [bulkSelected, setBulkSelected] = useState<Set<string>>(() => new Set());
  const [bulkGroup, setBulkGroup] = useState('');
  const [bulkReview, setBulkReview] = useState<'add' | 'remove'>();
  const [bulkFeedback, setBulkFeedback] = useState('');
  const bulkReviewButton = useRef<HTMLButtonElement>(null);
  const bulkActionButton = useRef<HTMLButtonElement | null>(null);
  const bulkToolbar = useRef<HTMLElement>(null);
  const bulkStartButton = useRef<HTMLButtonElement>(null);
  const bulkSelectVisibleButton = useRef<HTMLButtonElement>(null);
  const bulkModeFocusRequested = useRef(false);
  useEffect(() => {
    if (!bulkModeFocusRequested.current) return;
    bulkModeFocusRequested.current = false;
    (bulkMode ? bulkSelectVisibleButton.current : bulkStartButton.current)?.focus();
  }, [bulkMode]);
  useEffect(() => {
    if (bulkReview) bulkReviewButton.current?.focus();
  }, [bulkReview]);
  const [libraryDecade, setLibraryDecade] = useState('');
  const [spotifyQuery, setSpotifyQuery] = useState('');
  const [selected, setSelected] = useState<string>();
  const [suggestionMode, setSuggestionMode] = useState<SuggestionMode>();
  const [guideDone, setGuideDone] = useState(() => guideFinished());
  const practiceTrigger = useRef<HTMLButtonElement>(null);
  const [suggestionNotice, setSuggestionNotice] = useState<SuggestionNotice>();
  const [selectionRequest, setSelectionRequest] = useState<{openMobileTrack: boolean; rodaAdvance: boolean}>();
  const [title, setTitle] = useState('');
  const titleEdited = useRef(false);
  const [artist, setArtist] = useState('');
  const [url, setUrl] = useState('');
  const [favoriteFeedback, setFavoriteFeedback] = useState('');
  const [favoriteError, setFavoriteError] = useState(false);
  const [addGroups, setAddGroups] = useState<string[]>([]);
  const [addError, setAddError] = useState('');
  const [playlist, setPlaylist] = useState('');
  const [libraryToolsOpen, setLibraryToolsOpen] = useState(showImport || !libraryReady);
  const [importOpen, setImportOpen] = useState(showImport);
  const [dataToolsOpen, setDataToolsOpen] = useState(!libraryReady);
  const [partialRecovered, setPartialRecovered] = useState(false);
  const [reviewDemoRemoval, setReviewDemoRemoval] = useState(false);
  const [addTrackOpen, setAddTrackOpen] = useState(false);
  const file = useRef<HTMLInputElement>(null);
  const csvRequest = useRef(0);
  const csvReviewHeading = useRef<HTMLHeadingElement>(null);
  const [csvReading, setCsvReading] = useState(false);
  const [csvReview, setCsvReview] = useState<{filename: string; analysis: GroupCsvAnalysis; reviewed: LibraryRead}>();
  const [csvApproved, setCsvApproved] = useState<Set<string>>(() => new Set());
  const [csvError, setCsvError] = useState('');
  useEffect(() => {
    if (csvReview) csvReviewHeading.current?.focus();
  }, [csvReview]);
  const latestSongs = useRef(songs);
  const latestEvents = useRef(events);
  const suggestionRounds = useRef(new Map<SuggestionMode, {scope: string; shown: Set<string>}>());
  const [{roda, revision: rodaRevision, error: rodaError}, setRodaState] = useState<RodaState>(() => libraryReady ? loadRoda(songs, rodaScope) : {});
  const [rodaNotice, setRodaNotice] = useState('');
  const [pedalEnabled, setPedalEnabled] = useState(false);
  useEffect(() => {if (!roda) setPedalEnabled(false);}, [roda]);
  const [rodaConfig, setRodaConfig] = useState<{filters: typeof emptyFilters; order: RodaOrder; ids?: string[]; name?: string}>();
  const rodaConfigDialog = useRef<HTMLDialogElement>(null);
  const rodaConfigTrigger = useRef<HTMLElement | null>(null);
  useEffect(() => {
    if (rodaConfig && !rodaConfigDialog.current?.open) rodaConfigDialog.current?.showModal();
  }, [rodaConfig]);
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
  const filters = tab === 'home' ? homeFilters : tab === 'library' ? libraryFilters : searchFilters;
  const {filters: rodaFilters, order: rodaOrder, ids: editedIds} = rodaConfig ?? {};
  const orderedPool = useMemo(() => rodaFilters && rodaOrder
    ? orderRoda(rodaCandidates(songs, rodaFilters), rodaOrder) : [], [songs, rodaFilters, rodaOrder]);
  const rodaPool = useMemo(() => resolveSetlist(orderedPool, editedIds), [orderedPool, editedIds]);
  const setFilters = tab === 'home' ? setHomeFilters : tab === 'library' ? setLibraryFilters : setSearchFilters;
  const {query, groupIds, includeUngrouped, status, playlist: playlistFilter, onlySavedCharts} = filters;
  const localLibraryView = tab === 'library' && !(showSpotify && spotifySession);
  const decades = localLibraryView ? [...new Set(songs.map(decadeOf).filter(Boolean))].sort((a, b) => Number(b) - Number(a)) : [];
  const decade = localLibraryView ? libraryDecade : '';
  if (decade && !decades.includes(decade)) decades.push(decade);
  const visible = useMemo(() => filterSongs(songs, filters).filter(song => !decade || decadeOf(song) === decade), [songs, filters, decade]);
  const related = useMemo(() => active && !roda ? recommendSongs(active, visible) : [], [active, roda, visible]);
  const duration = useMemo(() => rodaDuration(rodaPool), [rodaPool]);
  const resultScope = JSON.stringify([tab, filters, decade]);
  const totalResultPages = Math.max(1, Math.ceil(visible.length / repertoirePageSize));
  const selectedResultIndex = tab !== 'home' && selected ? visible.findIndex(song => song.id === selected) : -1;
  const selectedPage = selectedResultIndex < 0 ? 0 : Math.floor(selectedResultIndex / repertoirePageSize);
  const requestedPage = resultPage?.scope === resultScope && resultPage.selected === selected
    ? resultPage.index : selectedPage;
  const currentResultPage = Math.min(requestedPage, totalResultPages - 1);
  const resultStart = currentResultPage * repertoirePageSize;
  const pageTracks = visible.slice(resultStart, resultStart + repertoirePageSize);
  const selectedVisible = bulkMode && localLibraryView ? visibleSelection(visible, bulkSelected) : [];
  const bulkTargetName = groups.find(group => group.id === bulkGroup)?.name;
  const lastPractice = active?.lastPlayed ? Date.parse(active.lastPlayed) : NaN;
  const practicedToday = new Set(events.flatMap(event => event.kind === 'practice' && event.localDate === today ? [event.songId] : []));
  const playedToday = Boolean(active && practicedToday.has(active.id));
  const todayPractice = playedToday && events.find(event =>
    event.kind === 'practice' && event.songId === active?.id && event.localDate === today);
  const rating = todayPractice && todayPractice.kind === 'practice' ? todayPractice.reviewDays : undefined;

  function ratePractice(reviewDays: ReviewDays) {
    if (!todayPractice) return;
    const next = latestEvents.current.map(event => event === todayPractice ? {...event, reviewDays} : event);
    setTrackWriteError(commit(latestSongs.current, next) ? '' : 'Não foi possível salvar a avaliação. Tente novamente.');
  }
  const advancedFilterCount = Number(Boolean(playlistFilter)) + Number(groupIds.length > 0 || includeUngrouped)
    + Number(status !== 'Todos') + Number(onlySavedCharts) + Number(Boolean(decade));
  const hasFilters = Boolean(query.trim() || advancedFilterCount);
  const isEmptyHome = tab === 'home' && songs.length === 0;
  const hasLibraryView = tab === 'search' || tab === 'library';
  const currentSession = hasLibraryView && showSpotify ? spotifySession : undefined;
  const songTotal = currentSession?.tracks.length ?? songs.length;
  const demoRemovals = tab === 'library' && !currentSession ? removableDemoSongs(songs, demoSongs) : undefined;
  if (demoRemovals?.size) for (const event of events) demoRemovals.delete(event.songId);
  const hasHomeTrack = tab === 'home' && Boolean(active);
  const hasLibraryTrack = localLibraryView && Boolean(active && visible.includes(active));
  const hasDockTrack = hasHomeTrack || hasLibraryTrack;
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
      } else if (tab === 'library' && compactDesktop) {
        heading?.scrollIntoView({block: 'nearest', behavior: 'instant'});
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
    if (page === 'library' && (target === 'playlist-import' || target === 'repertoire-backup' || !libraryReady)) setLibraryToolsOpen(true);
    if (target === 'playlist-import') {
      setShowSpotify(false);
      setImportOpen(true);
    }
    if (target === 'repertoire-backup' || (page === 'library' && !libraryReady)) setDataToolsOpen(true);
    if (target === 'manual-track-title') setAddTrackOpen(true);
    setTab(page);
    setBulkReview(undefined);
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

  function commit(next: Song[], nextEvents = latestEvents.current, nextRodaScope = rodaScope, nextGroups = groups) {
    if (!libraryReady) {
      setMessage(library.error);
      return false;
    }
    try {
      const current = loadLibrary();
      if (current.status !== 'ready' || current.rodaScope !== rodaScope || JSON.stringify(current.songs) !== JSON.stringify(latestSongs.current) ||
        JSON.stringify(current.events) !== JSON.stringify(latestEvents.current) || JSON.stringify(current.groups) !== JSON.stringify(groups)) {
        setMessage('O repertório mudou em outra página. Recarregue antes de salvar.');
        return false;
      }
      const saved = {songs: next, groups: nextGroups, events: nextEvents, rodaScope: nextRodaScope};
      saveLibrary(saved);
      showSavedLibrary(saved);
      return true;
    } catch {
      setMessage('Não foi possível salvar. Verifique o armazenamento do navegador.');
      return false;
    }
  }

  function saveGroup(group: CustomGroup) {
    const nextGroups = groups.some(existing => existing.id === group.id)
      ? groups.map(existing => existing.id === group.id ? group : existing)
      : [...groups, group];
    return commit(latestSongs.current, latestEvents.current, rodaScope, nextGroups);
  }

  function deleteGroup(id: string) {
    if (!commit(removeGroup(latestSongs.current, id), latestEvents.current, rodaScope, groups.filter(group => group.id !== id))) return false;
    const withoutGroup = (previous: typeof emptyFilters) => ({...previous, groupIds: previous.groupIds.filter(groupId => groupId !== id)});
    setHomeFilters(withoutGroup);
    setLibraryFilters(withoutGroup);
    setSearchFilters(withoutGroup);
    if (bulkGroup === id) {setBulkGroup(''); setBulkReview(undefined);}
    setAddGroups(previous => previous.filter(groupId => groupId !== id));
    return true;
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
      setResultPage({scope: resultScope, index: currentResultPage});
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

  function dismissPracticeGuide() {
    finishGuide();
    setGuideDone(true);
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
    if (update(patch, {kind: 'practice', songId: active.id, localDate, recordedAt}) && !guideDone) {
      dismissPracticeGuide();
    }
  }

  function changeStatus(to: Status) {
    const previous = latestSongs.current.find(song => song.id === active?.id);
    if (!previous || previous.status === to) return;
    const now = new Date();
    const id = Array.from(crypto.getRandomValues(new Uint8Array(16)), byte => byte.toString(16).padStart(2, '0')).join('');
    update({status: to}, {kind: 'status', id, songId: previous.id,
      localDate: localDay(now), recordedAt: now.toISOString(), from: previous.status, to});
  }

  function clearCsvReview() {
    csvRequest.current++;
    setCsvReading(false);
    setCsvReview(undefined);
    setCsvApproved(new Set());
    setCsvError('');
    if (file.current) file.current.value = '';
  }

  function cancelCsvReview() {
    clearCsvReview();
    file.current?.focus();
  }

  async function handleFile(f: File) {
    clearCsvReview();
    const request = csvRequest.current;
    setCsvReading(true);
    const reviewed = library;
    try {
      if (f.size > 5 * 1024 * 1024) throw new Error('Arquivo acima de 5 MB. Divida a playlist.');
      const text = await f.text();
      if (request !== csvRequest.current) return;
      const analysis = analyzeGroupCsv(text, playlist.trim() || f.name.replace(/\.csv$/i, ''), reviewed.groups);
      setCsvReview({filename: f.name, analysis, reviewed});
    } catch (error) {
      if (request === csvRequest.current) setCsvError(error instanceof Error ? error.message : 'Falha ao importar.');
    } finally {
      if (request === csvRequest.current) {
        setCsvReading(false);
        if (file.current) file.current.value = '';
      }
    }
  }

  function confirmCsvImport() {
    if (!csvReview) return;
    const {analysis, reviewed} = csvReview;
    const current = loadLibrary();
    if (reviewed !== library || reviewed.status !== 'ready' || current.status !== 'ready' ||
      reviewed.rodaScope !== current.rodaScope || JSON.stringify(reviewed.groups) !== JSON.stringify(current.groups) ||
      JSON.stringify(reviewed.songs) !== JSON.stringify(current.songs) || JSON.stringify(reviewed.events) !== JSON.stringify(current.events)) {
      clearCsvReview();
      setCsvError('O repertório ou os grupos mudaram desde a prévia. Recarregue o JamHub, escolha o CSV novamente e revise os grupos.');
      file.current?.focus();
      return;
    }
    try {
      const result = prepareGroupCsvImport(analysis, reviewed.songs, reviewed.groups, csvApproved);
      if (!commit(result.songs, reviewed.events, reviewed.rodaScope, result.groups)) {
        setCsvError('Não foi possível salvar a importação. Nenhuma alteração foi aplicada.');
        return;
      }
      clearCsvReview();
      const added = result.songs.length - reviewed.songs.length;
      const unique = new Set(analysis.tracks.map(track => csvIdentity(track.song))).size;
      const merged = analysis.tracks.length - added;
      setMessage(`${songCount(added)} ${added === 1 ? 'adicionada' : 'adicionadas'}. ${importSummary(unique, analysis.skipped)}` +
        (merged ? ` Registros repetidos mesclados: ${merged}.` : ''));
      file.current?.focus();
    } catch (error) {
      setCsvError(error instanceof Error ? error.message : 'Não foi possível preparar a importação.');
    }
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
    const song = suggest(visible, 'Todos', mode, selected, undefined, shown,
      mode === 'review' ? dueReviews(events, localDay(new Date())) : undefined);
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
      const filterNames = [...groupIds.map(groupNameById), ...(includeUngrouped ? ['Sem grupo'] : [])];
      const target = filterNames.length ? `nos grupos ${filterNames.join(', ')} com os filtros atuais` : 'nos filtros atuais';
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
    if (roda) {
      const song = songs.find(song => song.id === roda.ids[roda.index]);
      if (song) {
        if (storeRoda(roda)) {
          setTab('home');
          if (!mobile) setDockOpen(true);
          choose(song, {keepRoda: true, openMobileTrack: mobile, rodaAdvance: true});
        }
        return;
      }
      setMessage('A faixa da roda salva não está mais disponível. Recarregue o JamHub para conferir a fila.');
      return;
    }
    rodaConfigTrigger.current = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    setRodaConfig({filters: {...(tab === 'evolution' || currentSession ? homeFilters : filters)}, order: 'original'});
  }

  function changeRodaFilters(patch: Partial<typeof emptyFilters>) {
    setRodaConfig(previous => previous && {order: previous.order, filters: {...previous.filters, ...patch}});
  }

  function beginConfiguredRoda() {
    if (roda || !rodaConfig || !rodaPool.length) return;
    const groupNames = [...rodaConfig.filters.groupIds.map(groupNameById), ...(rodaConfig.filters.includeUngrouped ? ['Sem grupo'] : [])];
    if (!storeRoda({ids: rodaPool.map(song => song.id), index: 0,
      label: rodaConfig.name || groupNames.join(', ') || rodaConfig.filters.playlist || 'Repertório', sessionId: createRodaToken()})) return;
    rodaConfigTrigger.current = null;
    rodaConfigDialog.current?.close();
    setRodaConfig(undefined);
    setMessage('');
    setTab('home');
    if (!mobile) setDockOpen(true);
    choose(rodaPool[0], {keepRoda: true, openMobileTrack: mobile, rodaAdvance: true});
  }

  function deferCurrentSong() {
    if (!currentRoda || !nextRodaSong) return;
    showRodaSong(deferRodaSong(currentRoda), nextRodaSong);
  }

  function previousRodaSong() {
    if (!currentRoda || !currentRoda.index) return;
    const index = currentRoda.index - 1;
    const previous = songs.find(song => song.id === currentRoda.ids[index]);
    // Progress markers only advance within a session. Restart at the earlier position.
    if (previous) showRodaSong({...currentRoda, index, sessionId: createRodaToken()}, previous);
  }

  function advanceRoda(allowFinish = true) {
    if (!roda) return;
    const index = roda.index + 1;
    const next = latestSongs.current.find(song => song.id === roda.ids[index]);
    if (!next) {
      if (allowFinish) finishRoda('Roda concluída.');
      return;
    }
    showRodaSong({...roda, index}, next);
  }

  function showRodaSong(queue: Roda, next: Song) {
    if (!storeRoda(queue)) {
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
    const song = {...newSong(title, artist, 'Cadastro manual'), groups: addGroups.filter(id => groups.some(group => group.id === id))};
    const next = mergeSongs(songs, [song]).map(saved => saved.id === song.id
      ? {...saved, groups: [...new Set([...saved.groups, ...song.groups])]} : saved);
    if (commit(next)) {
      const saved = next.find(s => s.id === song.id)!;
      if (!filterSongs([saved], filters).length) clearFilters();
      choose(saved, {keepRoda: true});
      setMessage('Música disponível na biblioteca.');
      setTitle('');
      titleEdited.current = false;
      setArtist('');
      setAddGroups([]);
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
        JSON.stringify(current.events) !== JSON.stringify(reviewed.events) || JSON.stringify(current.groups) !== JSON.stringify(reviewed.groups)) {
        return 'A biblioteca mudou desde a revisão. Recarregue o app e selecione o backup novamente.';
      }
      if (!commit(restored.songs, restored.events, restored.rodaScope, restored.groups)) {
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
    setLibraryDecade('');
    setSearchFilters(emptyFilters);
    setResultPage(undefined);
    setAddGroups([]);
    setBulkSelected(new Set());
    setBulkGroup('');
    setBulkReview(undefined);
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
  const [reading, setReading] = useState(100);
  const enlarged = currentRoda && reading > 100;
  const nextRodaSong = currentRoda && !lastInRoda ? songs.find(song => song.id === currentRoda.ids[currentRoda.index + 1]) : undefined;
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
  const showGuide = !guideDone && canSuggestAnother && active && isDemoSuggestion(active, demoSongs) &&
    !events.some(event => event.kind === 'practice');
  const practiceButton = <button ref={practiceTrigger} aria-describedby={showGuide ? 'first-practice-tip' : undefined}
    className={playedToday ? 'practice-done' : undefined}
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
      {hasHomeTrack && !mobile && !compactDesktop && <span className="ac-roda-brand"><img src={brandIcon} alt="" />JamHub</span>}
      <div className="roda-header-row">
        <p role="status">
          <span className="roda-context"><strong>Modo roda</strong><span>{currentRoda.label}</span></span>
          <strong>{currentRoda.index + 1} de {currentRoda.ids.length}</strong>
        </p>
        <RodaWakeLock />
        <button className="roda-close" onClick={closeRodaTrack}>Fechar<span className="sr-only"> ficha</span></button>
      </div>
      <progress value={currentRoda.index + 1} max={currentRoda.ids.length} aria-label="Posição na roda" />
    </div> : null}
    {currentRoda && nextRodaSong && <RodaPedal enabled={pedalEnabled} onChange={setPedalEnabled} onAdvance={() => advanceRoda(false)} />}
    {rodaError && showRodaErrorInTrack && <p className="form-feedback error" role="status">{rodaError}</p>}
    {currentRoda && <label className="roda-reading">Leitura ampliada
      <select value={reading} onChange={event => setReading(readingSize(event.target.value))}>
        {readingSizes.map(size => <option key={size} value={size}>{size}%</option>)}
      </select>
    </label>}
    <div className={enlarged ? 'selected-meta roda-large' : 'selected-meta'}><img className="ac-track-cover" src={artFor(active.id)} alt="" />
      <h2 id="selected-track-title" ref={selectedHeading} tabIndex={-1}>{enlarged ? <span style={{fontSize: reading + '%'}}>{active.title}</span> : active.title}</h2>
      <p className="selected-artist">{enlarged ? <span style={{fontSize: reading + '%'}}>{active.artist}</span> : active.artist}</p>
      {enlarged && nextRodaSong && <div className="roda-reading-next" style={{fontSize: 16 * reading / 100}}>
        <small>A seguir</small><strong>{nextRodaSong.title}</strong><span>{nextRodaSong.artist}</span>
      </div>}
      {!hasHomeTrack && !currentRoda && <span className="tag">{active.status}</span>}
    </div>
    {homeFicha && <div className="home-chart-context">
      {active.favoriteUrl ? <p>Link salvo · {savedProvider}</p>
        : catalogProvider ? <p>Catálogo · {labels[catalogProvider]}</p>
          : <><h3>Buscar cifra</h3><p>Confira a versão nos resultados da busca.</p></>}
    </div>}
    <div className="sources chart-actions track-chart-actions" role="group" aria-label={highlightSearch ? 'Fontes para buscar no Google' : 'Cifras'}>
      {active.favoriteUrl && <a className="saved-chart" href={active.favoriteUrl} target="_blank" rel="noopener noreferrer">{currentRoda ? 'Minha cifra' : 'Abrir minha cifra'}{!homeFicha && ` · ${savedProvider}`} <span aria-hidden="true">↗</span></a>}
      {chartButtons}
    </div>
    {alternateCharts}
    {performanceActions}
    {showGuide && <div className="first-practice">
      <span id="first-practice-tip">Depois de tocar, selecione “Toquei hoje” para registrar a prática e escolher quando revisar.</span>
      <button type="button" onClick={() => {
        dismissPracticeGuide();
        practiceTrigger.current?.focus();
      }}>Dispensar dica</button>
    </div>}
    {!currentRoda && todayPractice && <div className="review-rating" role="group" aria-label="Avaliação opcional da prática">
      <span>Como foi tocar hoje? (opcional)</span>
      {([1, 3, 7] as const).map(days => <button key={days} type="button" aria-pressed={rating === days}
        onClick={() => ratePractice(days)}>
        {days === 1 ? 'Difícil' : days === 3 ? 'Boa' : 'Fácil'} · {days === 1 ? '1 dia' : days + ' dias'}
      </button>)}
      <span role="status">{rating && 'Revisar em ' + practiceDate.format(new Date(shiftDay(today, rating) + 'T12:00:00'))}</span>
    </div>}
    {trackWriteError && <p className="form-feedback error" role="alert">{trackWriteError}</p>}
    {mobile && canSuggestAnother && currentSuggestionNotice?.origin === 'track' && <p className="form-feedback" role="status">{currentSuggestionNotice.text}</p>}
    {!currentRoda && !(hasHomeTrack && playedToday) && practiceHistory}
    {related.length > 0 && <div className="related-tracks" role="group" aria-label="Próxima música">
      <strong>Próxima música</strong>
      {related.map(({song, reason}) => <button type="button" key={song.id}
        onClick={() => choose(song, {openMobileTrack: true})}>
        <strong>{song.title} · {song.artist}</strong>
        <small>{reason}{song.favoriteUrl && ' · Cifra salva'}</small>
      </button>)}
    </div>}
    {!currentRoda && <h3 className="track-secondary-title">Ouvir, cantar e editar</h3>}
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
        <p id="track-karaoke-title">{currentRoda ? 'Tocar junto' : 'Karaokê'}</p>
        <div className="sources">
          <a href={trackListening.karaoke} target="_blank" rel="noopener noreferrer"
            aria-label={currentRoda ? 'Buscar karaokê no YouTube' : undefined}>
            {currentRoda ? 'Karaokê no YouTube' : 'Buscar karaokê no YouTube'} <span aria-hidden="true">↗</span>
          </a>
        </div>
      </div>
    </div>}
    {rodaNotice && <p className="form-feedback" role="status">{rodaNotice}</p>}
    {import.meta.env.DEV && import.meta.env.MODE === 'chart-pilot' && location.hostname === '127.0.0.1' && !currentRoda && chartSearchDemo.has(active.id) &&
      <ChartSearchPilot key={active.id} song={active} onSave={saveFavorite} />}
    <div className="track-tools">
      {!hasHomeTrack && !currentRoda && favoriteEditor}
      <details className="disclosure track-extras" key={`details-${active.id}`} ref={hasHomeTrack ? homeTrackDetails : undefined}>
        <summary>{currentRoda ? 'Detalhes da faixa' : hasHomeTrack ? 'Editar cifra e detalhes da faixa' : 'Domínio e grupos'}</summary>
        {currentRoda && practiceHistory}
        {(hasHomeTrack || currentRoda) && favoriteEditor}
        {(hasHomeTrack || currentRoda) && active.playlists.length > 0 && <p className="muted track-details-playlists">Playlists · {active.playlists.join(' · ')}</p>}
        <div className="controls">
          <label>Domínio <select value={active.status} onChange={e => changeStatus(e.target.value as Status)}>{STATUSES.map(s => <option key={s}>{s}</option>)}</select></label>
        </div>
        <PreparationEditor key={active.id} value={active.preparation} onSave={preparation => update({preparation})} />
        <SongGroupEditor key={active.id} groups={orderedGroups} selected={active.groups} onCreate={saveGroup}
          onSave={ids => update({groups: ids})} />
        <AboutSong key={active.id} song={active} onSave={musicMetadata =>
          latestSongs.current.find(song => song.id === active.id)?.musicMetadata === active.musicMetadata &&
          update({musicMetadata})} />
      </details>
    </div>
    {currentRoda && <RodaPreparation current={active.preparation} next={nextRodaSong?.preparation} />}
    {currentRoda && !lastInRoda && <button className="end-roda" onClick={() => finishRoda('Roda encerrada.')}>Encerrar roda</button>}
  </>;
  const trackPanel = active && <section className={`panel selected${currentRoda ? ' with-roda-footer' : ''}`} aria-labelledby="selected-track-title">
    {currentRoda ? <div className="roda-scroll" ref={rodaScroll}>{trackBody}</div> : trackBody}
    {currentRoda && <div className="roda-footer">
      {practiceButton}
      <button className="primary" onClick={() => advanceRoda()}>
        <span>{lastInRoda ? 'Concluir roda' : 'Próxima música'}</span>
        {!lastInRoda && <span aria-hidden="true">→</span>}
      </button>
      <div className="roda-navigation">
        {currentRoda.index > 0 && <button type="button" onClick={previousRodaSong}>← Música anterior</button>}
        {nextRodaSong && <button type="button" className="roda-defer" onClick={deferCurrentSong}>Deixar para o final</button>}
      </div>
      {!enlarged && hasDockTrack && nextRodaSong && <div className="ac-next-roda"><img src={artFor(nextRodaSong.id)} alt="" /><span><small>A seguir</small><strong>{nextRodaSong.title}</strong><span>{nextRodaSong.artist}</span></span></div>}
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
      {bulkMode && localLibraryView && <label className="bulk-row-check"><input type="checkbox" checked={bulkSelected.has(s.id)}
        aria-label={'Selecionar ' + s.title + ' — ' + s.artist} onChange={event => {
          const checked = event.target.checked;
          setBulkSelected(previous => {const next = new Set(previous); if (checked) next.add(s.id); else next.delete(s.id); return next;});
        }} /></label>}
      <button ref={tab !== 'home' && s.id === selected ? selectedTrackRow : undefined}
        className={'track ' + (s.id === selected ? 'chosen' : '')} aria-expanded={tab !== 'home' && !localLibraryView ? s.id === selected : undefined}
        aria-pressed={tab === 'home' || localLibraryView ? s.id === selected : undefined} onClick={event => {
          if (localLibraryView) {
            if (mobile) suggestionTrackTrigger.current = event.currentTarget;
            else setDockOpen(true);
            choose(s, {keepRoda: true, openMobileTrack: mobile});
          } else if (tab !== 'home' && s.id === selected) {
            setResultPage({scope: resultScope, index: currentResultPage});
            setSelected(undefined);
          } else choose(s, {keepRoda: tab !== 'home'});
        }}>
        <span className="art" aria-hidden="true"><img src={artFor(s.id)} alt="" /></span>
        <span className="track-text">
          <strong>{s.title}</strong>
          <small>{s.artist}</small>
          {showPractice && practicedToday.has(s.id) && <small className="home-track-practice">Tocada hoje</small>}
          {s.groups.length > 0 && <span className="group-labels">{orderedGroups.filter(group => s.groups.includes(group.id)).map(group => <GroupBadge key={group.id} group={group} />)}</span>}
          {tab !== 'home' && s.playlists.length > 0 && <small className="track-playlists" title={s.playlists.join(' · ')}>
            {s.playlists.length === 1 ? s.playlists[0] : `${s.playlists.length} playlists`}
          </small>}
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
    {tab !== 'home' && !localLibraryView && s.id === selected && trackPanel}
  </Fragment>)}</div>;
  function changeResultPage(index: number, returnToResults = false) {
    setResultPage({scope: resultScope, index, selected});
    if (returnToResults) {
      resultPageHeading.current?.focus({preventScroll: true});
      resultPageHeading.current?.scrollIntoView({block: 'start'});
    }
  }

  function resultPagination(bottom = false) {
    return totalResultPages > 1 && <div className="result-pagination" role="group" aria-label={bottom ? 'Paginação após resultados' : 'Paginação do repertório'}>
      <button type="button" disabled={currentResultPage === 0} onClick={() => changeResultPage(currentResultPage - 1, true)}>Página anterior</button>
      <label>Página <select value={currentResultPage} onChange={event => changeResultPage(Number(event.target.value), bottom)}>
        {Array.from({length: totalResultPages}, (_, index) => <option key={index} value={index}>{index + 1} de {totalResultPages}</option>)}
      </select></label>
      <button type="button" disabled={currentResultPage + 1 === totalResultPages} onClick={() => changeResultPage(currentResultPage + 1, true)}>Próxima página</button>
    </div>;
  }

  const results = !(tab === 'home' && recent.length > 0 && homeRepertoire.length === 0) && <section className={hasLibraryView ? 'repertoire-results' : undefined} aria-label="Resultados do repertório">
    {tab === 'home' && <div className="home-repertoire-heading"><h2>Do seu repertório</h2><button aria-label={`Ver biblioteca, ${songCount(songs.length)}`} onClick={() => navigate('library')}>{songCount(songs.length)}</button></div>}
    {tab === 'search' && <h2>Resultados do repertório</h2>}
    {visible.length === 0 ? <div className="empty empty-results">
      <p>{songs.length ? 'Nenhuma música com os filtros atuais.' : 'Seu repertório está vazio.'}</p>
      {tab === 'search' && <button onClick={openChartSearchFromResults}>Buscar cifra de outra música</button>}
    </div> : tab === 'home' ? renderTracks(homeRepertoire) : <>
      {totalResultPages > 1 && <>
        <p className="muted result-page-count" ref={resultPageHeading} tabIndex={-1} aria-live="polite">
          Exibindo {resultStart + 1}–{resultStart + pageTracks.length} de {songCount(visible.length)}.
        </p>
        {resultPagination()}
      </>}
      {renderTracks(pageTracks)}
      {resultPagination(true)}
    </>}
  </section>;

  const desktopRodaMode = Boolean(hasHomeTrack && currentRoda && dockOpen && !mobile && !compactDesktop);
  const desktopDock = hasDockTrack && active && <details onKeyDown={event => {if (desktopRodaMode && event.key === 'Escape') {event.preventDefault(); closeRodaTrack();}}} className={'home-track-dock' + (desktopRodaMode ? ' ac-immersive-roda' : '')} open={dockOpen} onToggle={event => setDockOpen(event.currentTarget.open)}>
    <summary id="desktop-track-summary" ref={desktopTrackSummary}><span>{currentRoda ? 'Modo roda' : 'Sua música'}</span><strong>{active.title}</strong><span className="dock-close">Fechar</span></summary>
    {trackPanel}
  </details>;
  const brand = <div className="brand"><span className="brand-mark"><img src={brandIcon} alt="" /></span>JamHub</div>;

  return <div className={`shell${tab === 'home' ? ' is-home' : ''}${hasDockTrack ? ' has-home-track' : ''}${hasLibraryTrack ? ' ac-library-dock' : ''}`}>
    <aside inert={desktopRodaMode}>
      {brand}
      <nav aria-label="Navegação principal">{navigation.map(({key, label}) =>
        <button key={key} className={tab === key ? 'nav active' : 'nav'} aria-current={tab === key ? 'page' : undefined} onClick={() => navigate(key)}>
          <span className={`nav-icon nav-icon-${key}`} aria-hidden="true" />
          <span className="nav-label">{label}</span>
        </button>)}
        {songs.length > 0 && <button className="nav" onClick={startRoda} aria-label={roda ? 'Retomar roda na navegação' : 'Abrir roda'}>
          <span className="nav-icon nav-icon-roda" aria-hidden="true" /><span className="nav-label">{roda && !mobile ? 'Retomar roda' : 'Roda'}</span>
        </button>}
      </nav>
      {tab === 'home' && libraryReady && <div className="home-sidebar-tools">
        {songs.length > 0 && <div role="group" aria-label="Filtrar sugestões por grupo">
          <p>Seus grupos</p>
          {orderedGroups.map(({id, name}) => <button key={id} aria-pressed={groupIds.includes(id)} onClick={() => {
            setHomeFilters(previous => ({...previous, groupIds: previous.groupIds.includes(id)
              ? previous.groupIds.filter(value => value !== id) : [...previous.groupIds, id]}));
          }}>{name}</button>)}
          <button aria-pressed={includeUngrouped} onClick={() => setHomeFilters(previous => ({...previous, includeUngrouped: !previous.includeUngrouped}))}>Sem grupo</button>
        </div>}
        <button className="home-sidebar-import" onClick={() => navigate('library', 'playlist-import')}>Importar playlists</button>
      </div>}
    </aside>
    <main inert={desktopRodaMode}>
      {tab === 'home' && <div className="home-mobile-brand">{brand}</div>}
      <header className="page-header">
        <div><h1 id="page-title" tabIndex={-1}>{tab === 'home' ? 'O que vamos tocar hoje?' : tab === 'search' ? 'Buscar música' : tab === 'evolution' ? 'Sua evolução' : 'Meu repertório'}</h1>
        </div>
        {localLibraryView
          ? <button type="button" className="library-tools-toggle" aria-expanded={libraryToolsOpen} aria-controls="library-tools" onClick={() => setLibraryToolsOpen(open => !open)}>Ferramentas</button>
          : hasLibraryView && songTotal > 0 && <span className="pill">{songCount(songTotal)}</span>}
      </header>
      {localLibraryView && libraryReady && songs.length > 0 && <section className="ac-library-cover" aria-label="Resumo do repertório"><img src={artFor('repertorio')} alt="" /><div><h2>Todas as músicas</h2><p>{songCount(songs.length)} · {groups.length} {groups.length === 1 ? 'grupo' : 'grupos'}</p></div></section>}
      {message && <div role="status" className="message">{message}<button className="message-dismiss" aria-label="Fechar aviso" onClick={() => setMessage('')}>×</button></div>}
      {rodaError && (!showRodaErrorInTrack || (hasHomeTrack && (mobile || !dockOpen))) &&
        <p className="form-feedback error" role="status">{rodaError}</p>}
      {!libraryReady && (tab !== 'library' || currentSession) && <section className="panel">
        <h2>Biblioteca local indisponível</h2>
        <p>{library.error}</p>
        {library.status === 'corrupt' && <div className="backup-controls">
          <button onClick={() => {setShowSpotify(false); navigate('library', 'partial-recovery');}}>Abrir recuperação e backup</button>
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
            <p>{[active.artist, ...orderedGroups.filter(group => active.groups.includes(group.id)).map(group => group.name)].join(' · ')}</p>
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
          <div className="home-play-copy">{roda && <small className="ac-roda-eyebrow">Roda em andamento</small>}<h2>{roda ? roda.label : 'Uma música do seu repertório'}</h2>
            <p>{roda ? 'Faixa ' + (roda.index + 1) + ' de ' + roda.ids.length : 'Receba uma sugestão para começar a tocar.'}</p></div>
          {roda && <button className="home-action ac-resume-hero" onClick={startRoda}>Retomar roda →</button>}
          <button id="play-now" className={'home-action home-action-play' + (roda ? ' ac-play-secondary' : ' primary')} aria-describedby={hasFilters ? 'suggestion-scope' : undefined} onClick={() => recommend('any', 'play-now')}>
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
            <img src={rodaIcon} alt="" /><span>{roda ? 'Retomar roda' : 'Modo roda'}{roda ? <small>Faixa {roda.index + 1} de {roda.ids.length}</small> : <small>Ensaio e treino diário</small>}</span>
          </button>
        </div>
      </section>)}
      <PracticeTimer visible={tab === 'home' && libraryReady} />
      {tab === 'home' && libraryReady && songs.length > 0 && !roda &&
        <Discovery songs={songs} save={(target, musicMetadata) => {
          const current = latestSongs.current.find(song => song.id === target.id);
          if (!current || current.musicMetadata || current.title !== target.title || current.artist !== target.artist) return false;
          return commit(latestSongs.current.map(song => song === current ? {...song, musicMetadata} : song));
        }} open={(song, trigger) => {
          if (mobile) suggestionTrackTrigger.current = trigger;
          else setDockOpen(true);
          choose(song, {openMobileTrack: true});
        }} />}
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
      {tab === 'home' && libraryReady && groups.length > 0 && songs.length > 0 && <section className="ac-home-groups"><div className="ac-group-heading"><h2>Seus grupos</h2><button onClick={() => navigate('library')}>Ver biblioteca</button></div><div className="ac-group-grid">{orderedGroups.map(group => <button key={group.id} aria-pressed={groupIds.includes(group.id)} onClick={() => setHomeFilters(previous => ({...previous, groupIds: previous.groupIds.includes(group.id) ? previous.groupIds.filter(id => id !== group.id) : [...previous.groupIds, group.id]}))}><img src={artFor(group.id)} alt="" /><span>{group.name}<small>{songCount(groupCounts.get(group.id) ?? 0)}</small></span></button>)}</div></section>}
      {recent.length > 0 && <section className="home-recent" aria-labelledby="home-recent-title">
        <h2 id="home-recent-title">Continue praticando</h2>{renderTracks(recent, true)}
      </section>}
      {tab === 'home' && libraryReady && !isEmptyHome && results}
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
              {localLibraryView && playlistFilter && !playlists.includes(playlistFilter) && <option>{playlistFilter}</option>}
            </select></label>
            <fieldset className="group-filter"><legend>Grupos</legend>
              {localLibraryView && groupIds.filter(id => !groups.some(group => group.id === id)).map(id =>
                <label key={id}><input type="checkbox" checked onChange={() => setLibraryFilters({...filters, groupIds: groupIds.filter(value => value !== id)})} />Grupo indisponível</label>)}
              {orderedGroups.map(({id, name}) => <label key={id}><input type="checkbox" checked={groupIds.includes(id)}
                onChange={event => setFilters(previous => ({...previous, groupIds: event.target.checked
                  ? [...previous.groupIds, id] : previous.groupIds.filter(value => value !== id)}))} />{name}</label>)}
              <label><input type="checkbox" checked={includeUngrouped} onChange={event => setFilters(previous => ({...previous, includeUngrouped: event.target.checked}))} />Sem grupo</label>
            </fieldset>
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
        {localLibraryView && <SmartCollectionsPanel filters={{...libraryFilters, decade}} apply={({decade, ...criteria}) => {
          setLibraryFilters(criteria);
          setLibraryDecade(decade);
        }} />}
        {!currentSession && (hasFilters || tab === 'home') && <div className="filter-result">
          <p className="muted filter-count" aria-live="polite">{visible.length} de {songCount(songs.length)} nos filtros{tab === 'home' ? ' · As sugestões usam estes filtros.' : '.'}</p>
          {hasFilters && <button className="clear-filters" onClick={clearFilters}>Limpar filtros</button>}
        </div>}
      </section>}
      {tab === 'library' && !currentSession && <section id="library-tools" className="ac-library-tools" hidden={!libraryToolsOpen} aria-label="Ferramentas do repertório">
        {libraryReady && <GroupManagement groups={orderedGroups} counts={groupCounts} onSave={saveGroup} onDelete={deleteGroup} />}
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
              <p id="csv-import-help" className="muted">A importação adiciona faixas e preserva as músicas anteriores e seu progresso. Use a coluna opcional grupos (ou groups) para informar associações, separadas por |. Use uma barra invertida antes de | ou de outra barra invertida para incluir esse caractere no nome.</p>
              {csvReading && <div className="controls"><p role="status">Lendo CSV…</p><button type="button" onClick={cancelCsvReview}>Cancelar importação</button></div>}
              {csvReview && <div className="csv-review" aria-labelledby="csv-review-title">
                <h3 id="csv-review-title" ref={csvReviewHeading} tabIndex={-1}>Revise a importação</h3>
                <p>{csvReview.filename} · {importSummary(new Set(csvReview.analysis.tracks.map(track => csvIdentity(track.song))).size, csvReview.analysis.skipped)}</p>
                {csvReview.analysis.skipped > 0 && <div className="csv-diagnostics">
                  <h4 id="csv-skipped-heading">Linhas ignoradas</h4>
                  <ul tabIndex={0} aria-labelledby="csv-skipped-heading">
                    {csvReview.analysis.diagnostics.map(({line, reason}) =>
                      <li key={line}><strong>Linha {line}</strong> — {reason}</li>)}
                  </ul>
                </div>}
                <div className="csv-known-groups"><h4>Grupos reconhecidos</h4>
                  {csvReview.analysis.known.length ? <div className="group-labels">{csvReview.analysis.known.map(group => <GroupBadge key={group.id} group={group} />)}</div> : <p className="muted">Nenhum grupo reconhecido.</p>}
                </div>
                {csvReview.analysis.unknown.length > 0 && <fieldset className="csv-unknown-groups"><legend>Autorizar criação de novos grupos</legend>
                  <p>Marque os grupos que deseja criar. Os demais serão ignorados, mantendo as músicas e as associações reconhecidas.</p>
                  {csvReview.analysis.unknown.map(group => <label key={group.key}><input type="checkbox" checked={csvApproved.has(group.key)} onChange={event => {
                    const checked = event.target.checked;
                    setCsvApproved(previous => {const next = new Set(previous); if (checked) next.add(group.key); else next.delete(group.key); return next;});
                  }} />{group.name}</label>)}
                </fieldset>}
                {csvReview.analysis.invalid.length > 0 && <div className="csv-invalid-groups">
                  <h4>Grupos inválidos</h4><p>Estas associações serão ignoradas. As músicas válidas serão importadas.</p>
                  <ul>{csvReview.analysis.invalid.map(name => <li key={name}>{name || '(nome vazio)'}</li>)}</ul>
                </div>}
                <div className="controls"><button className="primary" type="button" onClick={confirmCsvImport}>Confirmar importação</button>
                  <button type="button" onClick={cancelCsvReview}>Cancelar importação</button></div>
              </div>}
              {csvError && <p role="alert" className="form-feedback error">{csvError}</p>}
            </div>
          </section>
        </div>
        </details>}
        {libraryReady && <MusicMetadataImport songs={songs} onApply={(next, reviewed) =>
          reviewed === latestSongs.current && commit(next)} />}
        <details className="disclosure data-tools" open={dataToolsOpen} onToggle={event => setDataToolsOpen(event.currentTarget.open)}>
        <summary>Backup e repertório de exemplo</summary>
        <div className="data-tools-content">
          {library.status === 'corrupt' && <PartialRecovery original={library.original} onConfirm={replacement => {
            const failure = restoreBackup(replacement, library);
            if (!failure) {
              setPartialRecovered(true);
              setMessage('Biblioteca recuperada parcialmente. A cópia original foi guardada neste navegador.');
            }
            return failure;
          }} />}
          <BackupPanel key={String(partialRecovered)} library={library} onRestore={restoreBackup} />
          {Boolean(demoRemovals?.size) && <section className="panel demo-management">
            <h2>Repertório de exemplo</h2>
            {reviewDemoRemoval ? <>
              <p role="status">Remover {songCount(demoRemovals?.size ?? 0)} de exemplo? Faixas editadas ou presentes em outras playlists serão mantidas.</p>
              <div className="controls"><button onClick={() => setReviewDemoRemoval(false)}>Cancelar</button><button onClick={removeDemo}>Confirmar remoção</button></div>
            </> : <button onClick={() => setReviewDemoRemoval(true)}>Remover músicas de exemplo</button>}
          </section>}
        </div>
        </details>
      </section>}
      {localLibraryView && libraryReady && songs.length > 0 && <section ref={bulkToolbar} className="bulk-toolbar" tabIndex={-1} aria-label="Operações em massa">
        {!bulkMode ? <button ref={bulkStartButton} type="button" onClick={() => {bulkModeFocusRequested.current = true; setBulkMode(true); setBulkFeedback('');}}>Selecionar músicas</button> : <>
          <div className="controls">
            <button ref={bulkSelectVisibleButton} type="button" onClick={() => setBulkSelected(previous => new Set([...previous, ...visible.map(song => song.id)]))}>Selecionar visíveis</button>
            <button type="button" onClick={() => setBulkSelected(new Set())}>Limpar seleção</button>
            <button type="button" onClick={() => {bulkModeFocusRequested.current = true; setBulkMode(false); setBulkSelected(new Set()); setBulkReview(undefined);}}>Sair da seleção</button>
          </div>
          <p role="status">{songCount(bulkSelected.size)} {bulkSelected.size === 1 ? 'selecionada' : 'selecionadas'} · {selectedVisible.length} nos filtros atuais. A alteração inclui todas as páginas filtradas.</p>
          {groups.length === 0 ? <p className="muted">Crie um grupo para realizar operações em massa.</p> :
            <div className="controls bulk-group-actions">
              <label>Grupo da operação<select value={bulkGroup} onChange={event => {setBulkGroup(event.target.value); setBulkReview(undefined);}}>
                <option value="">Escolher grupo</option>{orderedGroups.map(group => <option key={group.id} value={group.id}>{group.name}</option>)}
              </select></label>
              <button type="button" disabled={!selectedVisible.length || !bulkTargetName} onClick={event => {bulkActionButton.current = event.currentTarget; setBulkReview('add');}}>Adicionar grupo</button>
              <button type="button" disabled={!selectedVisible.length || !bulkTargetName} onClick={event => {bulkActionButton.current = event.currentTarget; setBulkReview('remove');}}>Remover grupo</button>
            </div>}
          {bulkReview && <div className="bulk-confirm" role="group" aria-label="Confirmar operação em massa">
            <p>{bulkReview === 'add' ? 'Adicionar' : 'Remover'} {bulkTargetName} em {songCount(selectedVisible.length)} nos filtros atuais?</p>
            <div className="controls"><button ref={bulkReviewButton} type="button" className="primary" disabled={!selectedVisible.length || !bulkTargetName} onClick={() => {
              const ids = new Set(selectedVisible);
              if (commit(applyGroupAssociation(latestSongs.current, ids, bulkGroup, bulkReview))) {
                setBulkFeedback(`Associações atualizadas em ${songCount(ids.size)}.`);
                setBulkSelected(previous => new Set([...previous].filter(id => !ids.has(id))));
              } else setBulkFeedback('Não foi possível concluir a operação. Nenhuma associação foi modificada.');
              setBulkReview(undefined);
              bulkToolbar.current?.focus();
            }}>Confirmar operação</button>
            <button type="button" onClick={() => {setBulkReview(undefined); bulkActionButton.current?.focus();}}>Cancelar operação</button></div>
          </div>}
        </>}
        {bulkFeedback && <p role="status">{bulkFeedback}</p>}
      </section>}
      {currentSession ? <SpotifyLibrary session={currentSession} songs={songs} query={spotifyQuery} /> : libraryReady &&
        (tab === 'evolution' ? <Evolution songs={songs} events={events} today={today} /> : tab !== 'home' && results)}
      {tab === 'search' && !currentSession && libraryReady && <details className="disclosure add-track" open={addTrackOpen}
        onToggle={event => setAddTrackOpen(event.currentTarget.open)}>
        <summary id="manual-track-summary">Adicionar música ou buscar cifra</summary>
        <div className="add-track-content">
          <form className="add-track-form" onSubmit={e => {e.preventDefault(); add();}}>
            <label>Música<input id="manual-track-title" aria-invalid={Boolean(addError) && !title.trim()} aria-describedby={addError ? 'add-error' : undefined} value={title} onChange={e => {
              titleEdited.current = Boolean(e.target.value.trim());
              setTitle(e.target.value);
              setSelected(undefined);
              setAddError('');
            }} /></label>
            <label>Artista<input aria-invalid={Boolean(addError) && !artist.trim()} aria-describedby={addError ? 'add-error' : undefined} value={artist} onChange={e => {setArtist(e.target.value); setSelected(undefined); setAddError('');}} /></label>
            <div className="manual-group-picker">{addTrackOpen && <GroupPicker groups={orderedGroups} selected={addGroups} onChange={setAddGroups} onCreate={saveGroup} />}</div>
            <button type="submit" className="primary">Salvar música</button>
            <button type="button" onClick={() => {
              setTitle(''); titleEdited.current = false; setArtist(''); setAddGroups([]); setAddError(''); setAddTrackOpen(false); setFocusTarget('manual-track-summary');
            }}>Cancelar cadastro</button>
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
    <dialog ref={rodaConfigDialog} className="roda-config-dialog" aria-labelledby="roda-config-title" onClose={() => {
      setRodaConfig(undefined);
      if (rodaConfigTrigger.current?.isConnected) rodaConfigTrigger.current.focus();
      rodaConfigTrigger.current = null;
    }}>
      {rodaConfig && <>
        <header><h2 id="roda-config-title">Preparar roda</h2><button onClick={() => rodaConfigDialog.current?.close()}>Cancelar</button></header>
        <div className="roda-config-fields">
          <label>Buscar músicas<input type="search" value={rodaConfig.filters.query} onChange={event => changeRodaFilters({query: event.target.value})} /></label>
          <fieldset className="group-filter"><legend>Grupos</legend>
            {orderedGroups.map(group => <label key={group.id}><input type="checkbox" checked={rodaConfig.filters.groupIds.includes(group.id)}
              onChange={event => changeRodaFilters({groupIds: event.target.checked ? [...rodaConfig.filters.groupIds, group.id] : rodaConfig.filters.groupIds.filter(id => id !== group.id)})}/>{group.name}</label>)}
            <label><input type="checkbox" checked={rodaConfig.filters.includeUngrouped} onChange={event => changeRodaFilters({includeUngrouped: event.target.checked})}/>Sem grupo</label>
          </fieldset>
          <label>Playlist<select value={rodaConfig.filters.playlist} onChange={event => changeRodaFilters({playlist: event.target.value})}><option value="">Todas as playlists</option>{playlists.map(name => <option key={name}>{name}</option>)}</select></label>
          <label>Domínio<select value={rodaConfig.filters.status} onChange={event => changeRodaFilters({status: event.target.value as Status | 'Todos'})}><option>Todos</option>{STATUSES.map(value => <option key={value}>{value}</option>)}</select></label>
          <label className="roda-config-checkbox"><input type="checkbox" checked={rodaConfig.filters.onlySavedCharts} onChange={event => changeRodaFilters({onlySavedCharts: event.target.checked})}/>Só com cifra salva</label>
          <label>Ordem<select value={rodaConfig.order} onChange={event => setRodaConfig({filters: rodaConfig.filters, order: event.target.value as RodaOrder})}>
            <option value="smart">Inteligente</option>
            <option value="original">Ordem original</option><option value="varied">Variada</option><option value="least-recent">Menos recentemente praticadas</option>
          </select></label>
          {rodaConfig.order === 'smart' && <small>Alterna artistas e prioriza músicas que você domina ou tem cifra salva. No empate, prefere as que você não toca há mais tempo.</small>}
          <SavedSetlists songs={rodaPool} candidates={() => rodaCandidates(songs, emptyFilters)}
            onSaved={name => setRodaConfig({...rodaConfig, name})}
            onApply={list => setRodaConfig({filters: emptyFilters, order: 'original', ...list})} />
          <SetlistShare songs={rodaPool} getCandidates={() => rodaCandidates(songs, emptyFilters)}
            onApply={ids => setRodaConfig({filters: emptyFilters, order: 'original', ids})} />
          <div className="rehearsal-actions">
            <button disabled={!orderedPool.some(song => !practicedToday.has(song.id))}
              onClick={() => setRodaConfig({...rodaConfig, name: undefined, ids: dailySetlist(orderedPool, practicedToday, today)})}>Treino diário</button>
            <button disabled={!orderedPool.length} onClick={() => setRodaConfig({...rodaConfig, name: undefined, ids: []})}>Montar do zero</button>
          </div>
          <small>O treino seleciona até 6 músicas dos filtros atuais, priorizando as que você está aprendendo e as que faz tempo que não toca. Exclui as já praticadas hoje.</small>
          {orderedPool.length > 0 && <RodaSetlist songs={rodaPool} pool={orderedPool} edited={Boolean(editedIds)}
            onChange={ids => setRodaConfig({...rodaConfig, ids, name: ids ? rodaConfig.name : undefined})} />}
          {duration && <small role="status">{duration}</small>}
          <RodaPlanner songs={rodaPool} />
        </div>
        {rodaError && <p className="form-feedback error" role="alert">{rodaError}</p>}
        <div className="roda-config-footer"><p role="status">{rodaPool.length ? songCount(rodaPool.length) + ' na roda' : editedIds ? 'Setlist vazio.' : 'Nenhuma música com esses filtros.'}</p>
          <button className="primary" disabled={Boolean(roda) || !rodaPool.length} onClick={beginConfiguredRoda}>Começar roda</button></div>
      </>}
    </dialog>
    {hasDockTrack && active && (mobile ? <>
      <div className={`mobile-track-bar${highlightSearch ? ' mobile-track-search' : ''}`}>
        <button ref={mobileTrackButton} className="mobile-track-open" aria-haspopup="dialog" aria-controls="home-track-dialog"
          aria-label={`${mobileTrackLabel} de ${active.title} — ${active.artist}`} onClick={showTrackDialog}>
          <img className="ac-mini-cover" src={artFor(active.id)} alt="" /><span className="track-text"><strong>{active.title}</strong><small>{active.artist}</small></span>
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
