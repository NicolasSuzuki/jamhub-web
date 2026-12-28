import {identifyMusicBrainzOnServer, MusicBrainzError, musicBrainzIntervalMs} from '../src/musicbrainz.ts';
import {json, readLookup, route} from './musicbrainz-request.ts';

type GateState = {storage: {
  get(key: string): Promise<number | undefined>;
  put(key: string, value: number): Promise<void>;
}};

export class MusicBrainzGate {
  private busy = false;
  private readonly storage: GateState['storage'];

  constructor(state: GateState) {
    this.storage = state.storage;
  }

  async fetch(request: Request): Promise<Response> {
    const url = new URL(request.url);
    if (url.pathname === '/attempt' && request.method === 'POST') {
      // Separate object per IP. Each attempt consumes one second of a ten-second budget.
      const reserved = await this.storage.get('reserved') ?? 0;
      const now = Date.now();
      const next = Math.max(now, reserved) + 1000;
      const excess = next - now - 10000;
      if (excess > 0) {
        return json({error: 'rate-limited'}, 429, {'Retry-After': String(Math.ceil(excess / 1000))});
      }
      await this.storage.put('reserved', next);
      return new Response(null, {status: 204});
    }
    if (url.pathname !== route || url.search || request.method !== 'POST') return json({error: 'not-found'}, 404);
    const lookup = await readLookup(request);
    if (!lookup) return json({error: 'invalid-lookup'}, 400);
    if (this.busy) return json({error: 'busy'}, 429, {'Retry-After': '2'});
    this.busy = true;
    try {
      const deadline = await this.storage.get('nextStart') ?? 0;
      const wait = deadline - Date.now();
      if (wait > musicBrainzIntervalMs) {
        return json({error: 'musicbrainz-busy'}, 503, {'Retry-After': String(Math.ceil(wait / 1000))});
      }
      while (Date.now() < deadline) await new Promise(resolve => setTimeout(resolve, deadline - Date.now()));
      return json(await identifyMusicBrainzOnServer(lookup, {
        signal: request.signal,
        fetch: async (url, init) => {
          // Reserve each outbound call, including the detail lookup after a search.
          await this.storage.put('nextStart', Date.now() + musicBrainzIntervalMs);
          try {
            return await fetch(url, init);
          } finally {
            await this.storage.put('nextStart', Date.now() + musicBrainzIntervalMs);
          }
        },
      }));
    } catch (error) {
      if (error instanceof MusicBrainzError) {
        if (error.status === 429 || error.status === 503) {
          const seconds = error.retryAfterSeconds ?? 3;
          await this.storage.put('nextStart', Date.now() + seconds * 1000);
          return json({error: 'musicbrainz-busy'}, 503, {'Retry-After': String(seconds)});
        }
        if (error.code === 'invalid-input') return json({error: 'invalid-lookup'}, 400);
        if (error.code === 'timeout') return json({error: 'musicbrainz-timeout'}, 504);
      }
      return json({error: 'musicbrainz-unavailable'}, 502);
    } finally {
      this.busy = false;
    }
  }
}

// This Worker is reached through its Pages binding.
export default {fetch: () => json({error: 'not-found'}, 404)};
