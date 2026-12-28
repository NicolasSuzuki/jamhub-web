import {newSong, songKey, type Song} from './domain.ts';
import {mergeImportedSongs} from './csv-group-import.ts';

const accounts = 'https://accounts.spotify.com';
const api = 'https://api.spotify.com';
const pendingKey = 'jamhub:spotify:oauth';
const attemptLifetime = 10 * 60 * 1000;
const scopes = 'playlist-read-private playlist-read-collaborative';

type Pending = {state: string; verifier: string; redirectUri: string; started: number};
type Session = {accessToken: string; refreshToken: string; expiresAt: number};
type Page<T> = {items: T[]; next: string | null};
type PlaylistItem = {is_local?: boolean; item?: Track | null};
type Track = {type: string; name: string; artists?: {name: string}[]; external_urls?: {spotify?: string}};
export type SpotifyPlaylist = {id: string; name: string};
export type SpotifySessionTrack = {key: string; title: string; artist: string; url: string};
export type SpotifyLibrarySession = {name: string; url: string; tracks: SpotifySessionTrack[]};

export function compareSpotifyTracks(trackKeys: ReadonlySet<string>, libraryIds: ReadonlySet<string>) {
  const matchedIds = [...trackKeys].filter(key => libraryIds.has(key));
  return {matchedIds, alreadyInLibrary: matchedIds.length, newTracks: trackKeys.size - matchedIds.length};
}

export function mergeSpotifyTracks(songs: readonly Song[], tracks: readonly SpotifySessionTrack[], name: string, groups: string[]) {
  const playlist = name.trim() || 'Importação Spotify';
  return mergeImportedSongs(songs, tracks.map(({title, artist}) => ({
    ...newSong(title, artist, playlist), groups,
  })));
}

export function spotifyRedirect(origin: string) {
  const url = new URL(origin);
  if (url.protocol !== 'https:' && !(url.protocol === 'http:' && url.hostname === '127.0.0.1')) {
    throw new Error('Abra o JamHub em HTTPS ou em http://127.0.0.1:5173 para conectar.');
  }
  return `${url.origin}/callback`;
}

function base64url(bytes: Uint8Array) {
  return btoa(String.fromCharCode(...bytes)).replaceAll('+', '-').replaceAll('/', '_').replace(/=+$/, '');
}

export async function startSpotify(clientId: string) {
  const redirectUri = spotifyRedirect(location.origin);
  const random = () => base64url(crypto.getRandomValues(new Uint8Array(32)));
  const state = random();
  const verifier = random();
  const challenge = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(verifier));
  const params = new URLSearchParams({
    client_id: clientId, response_type: 'code', redirect_uri: redirectUri, scope: scopes,
    state, code_challenge_method: 'S256', code_challenge: base64url(new Uint8Array(challenge)),
  });
  sessionStorage.setItem(pendingKey, JSON.stringify({state, verifier, redirectUri, started: Date.now()} satisfies Pending));
  location.assign(`${accounts}/authorize?${params}`);
}

export function validateSpotifyReturn(raw: string | null, params: URLSearchParams, redirectUri: string, now: number) {
  const expired = 'Conexão expirada ou inválida. Inicie a conexão novamente.';
  let pending: Partial<Pending> | null;
  try { pending = raw ? JSON.parse(raw) : null; } catch { throw new Error(expired); }
  if (!pending || typeof pending.started !== 'number' || now < pending.started || now - pending.started > attemptLifetime ||
      pending.redirectUri !== redirectUri || !pending.verifier || !pending.state ||
      params.getAll('state').length !== 1 || params.get('state') !== pending.state) throw new Error(expired);
  if (params.has('error')) throw new Error('A autorização do Spotify foi cancelada ou recusada.');
  const code = params.get('code');
  if (!code || params.getAll('code').length !== 1) throw new Error(expired);
  return {code, verifier: pending.verifier};
}

async function requestToken(body: URLSearchParams, signal: AbortSignal, previousRefresh?: string): Promise<Session> {
  const response = await fetch(`${accounts}/api/token`, {method: 'POST', body, cache: 'no-store', redirect: 'error', signal});
  signal.throwIfAborted();
  if (!response.ok) throw new Error('Não foi possível iniciar ou renovar a sessão. Conecte sua conta novamente.');
  const {access_token, refresh_token, expires_in} = await response.json();
  signal.throwIfAborted();
  const refreshToken = refresh_token || previousRefresh;
  if (typeof access_token !== 'string' || !access_token || typeof refreshToken !== 'string' || !refreshToken ||
      !Number.isFinite(expires_in) || expires_in <= 0) throw new Error('O Spotify retornou uma sessão inválida.');
  return {accessToken: access_token, refreshToken, expiresAt: Date.now() + expires_in * 1000};
}

export async function finishSpotify(clientId: string, params: URLSearchParams, signal: AbortSignal) {
  const redirectUri = spotifyRedirect(location.origin);
  const pending = sessionStorage.getItem(pendingKey);
  sessionStorage.removeItem(pendingKey);
  const {code, verifier} = validateSpotifyReturn(pending, params, redirectUri, Date.now());
  const session = await requestToken(new URLSearchParams({
    grant_type: 'authorization_code', client_id: clientId, code, code_verifier: verifier, redirect_uri: redirectUri,
  }), signal);
  return new SpotifyReader(clientId, session);
}

export function spotifyPageUrl(raw: string, path: string) {
  const url = new URL(raw, api);
  if (url.origin !== api || url.pathname !== path || url.username || url.password) {
    throw new Error('O Spotify retornou uma página inválida.');
  }
  return url.href;
}

export function spotifyPlaylistId(raw: string) {
  let url: URL;
  try { url = new URL(raw.trim()); } catch { throw new Error('Cole o link da playlist copiado do Spotify.'); }
  const id = /^\/playlist\/([a-zA-Z0-9]+)\/?$/.exec(url.pathname)?.[1];
  if (url.origin !== 'https://open.spotify.com' || url.username || url.password || !id) {
    throw new Error('Cole o link da playlist copiado do Spotify.');
  }
  return id;
}

export class SpotifyReader {
  private retryAt = 0;
  private readonly sessionEnd = new AbortController();
  private clientId: string;
  private session: Session | undefined;

  constructor(clientId: string, session: Session) {
    this.clientId = clientId;
    this.session = session;
  }

  disconnect() {
    this.session = undefined;
    this.sessionEnd.abort(new Error('Sessão encerrada. Conecte sua conta novamente.'));
  }

  get connected() { return this.session !== undefined; }

  private async renew(session: Session, signal: AbortSignal) {
    try {
      const updated = await requestToken(new URLSearchParams({
        grant_type: 'refresh_token', client_id: this.clientId, refresh_token: session.refreshToken,
      }), signal, session.refreshToken);
      if (!this.session) throw new Error('Sessão desconectada.');
      this.session = updated;
      return updated;
    } catch (error) {
      if (!signal.aborted) this.disconnect();
      throw error;
    }
  }

  private async get(url: string, signal: AbortSignal) {
    if (Date.now() < this.retryAt) throw new Error('Spotify limitou as solicitações. Aguarde antes de tentar novamente.');
    if (!this.session) throw new Error('Sessão encerrada. Conecte sua conta novamente.');
    const send = (session: Session) => fetch(url, {
      headers: {Authorization: `Bearer ${session.accessToken}`}, cache: 'no-store', redirect: 'error', signal,
    });
    const active = this.session.expiresAt <= Date.now() + 30_000 ? await this.renew(this.session, signal) : this.session;
    let response = await send(active);
    signal.throwIfAborted();
    if (response.status === 401) response = await send(await this.renew(active, signal));
    signal.throwIfAborted();
    if (response.status === 401) {
      this.disconnect();
      throw new Error('Sessão encerrada. Conecte sua conta novamente.');
    }
    if (response.status === 403) throw new Error('O Spotify negou a leitura. Confira o acesso no Dashboard e se você é dono ou colaborador da playlist.');
    if (response.status === 429) {
      const seconds = Number(response.headers.get('Retry-After'));
      this.retryAt = Date.now() + (seconds > 0 ? seconds : 30) * 1000;
      const payload = await response.json().catch(() => null);
      throw new Error(payload?.error?.reason === 'QUOTA_EXCEEDED'
        ? 'A cota de desenvolvimento do Spotify foi atingida. Tente mais tarde.'
        : 'Spotify limitou as solicitações. Aguarde antes de tentar novamente.');
    }
    if (!response.ok) throw new Error('O Spotify não concluiu a leitura. Tente novamente.');
    return response.json();
  }

  private async readPages<T>(path: string, collect: (items: T[]) => void, callerSignal: AbortSignal) {
    const signal = AbortSignal.any([callerSignal, this.sessionEnd.signal]);
    let next: string | null = `${path}?limit=50`;
    const visited = new Set<string>();
    while (next) {
      signal.throwIfAborted();
      const url = spotifyPageUrl(next, path);
      if (visited.has(url)) throw new Error('O Spotify repetiu uma página. Tente novamente.');
      visited.add(url);
      const page: Page<T> = await this.get(url, signal);
      signal.throwIfAborted();
      if (!Array.isArray(page?.items) || (page.next !== null && typeof page.next !== 'string')) {
        throw new Error('O Spotify retornou uma lista inválida.');
      }
      collect(page.items);
      signal.throwIfAborted();
      next = page.next;
    }
  }

  async playlists(signal: AbortSignal) {
    const playlists = new Map<string, SpotifyPlaylist>();
    await this.readPages<Partial<SpotifyPlaylist> | null>('/v1/me/playlists', page => {
      for (const playlist of page) {
        if (typeof playlist?.id !== 'string' || !/^[a-zA-Z0-9]+$/.test(playlist.id) ||
            typeof playlist.name !== 'string' || !playlist.name.trim() || playlists.has(playlist.id)) continue;
        playlists.set(playlist.id, {id: playlist.id, name: playlist.name});
      }
    }, signal);
    return [...playlists.values()];
  }

  async playlistPreview(id: string, signal: AbortSignal, onProgress: (count: number) => void, libraryIds?: ReadonlySet<string>, includeSessionTracks = false) {
    let processed = 0;
    let valid = 0;
    const trackKeys = new Set<string>();
    const sessionTracks: SpotifySessionTrack[] = [];
    await this.readPages<PlaylistItem | null>(`/v1/playlists/${encodeURIComponent(id)}/items`, page => {
      for (const entry of page) {
        processed++;
        const track = entry?.item;
        const url = track?.external_urls?.spotify;
        const artist = Array.isArray(track?.artists) ? track.artists.flatMap(value =>
          typeof value?.name === 'string' && value.name.trim() ? [value.name.trim()] : []).join(', ') : '';
        if (entry?.is_local || track?.type !== 'track' || typeof track.name !== 'string' || !track.name.trim() ||
            !artist || typeof url !== 'string' ||
            !/^https:\/\/open\.spotify\.com\/track\/[a-zA-Z0-9]+$/.test(url)) continue;
        valid++;
        const key = songKey(track.name, artist);
        if (includeSessionTracks && !trackKeys.has(key)) {
          sessionTracks.push({key, title: track.name, artist, url});
        }
        trackKeys.add(key);
      }
      onProgress(processed);
    }, signal);
    return {
      processed, valid, skipped: processed - valid, duplicates: valid - trackKeys.size,
      comparison: libraryIds ? compareSpotifyTracks(trackKeys, libraryIds) : undefined,
      ...(includeSessionTracks ? {sessionTracks} : {}),
    };
  }
}
