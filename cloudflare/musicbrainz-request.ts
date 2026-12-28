import type {MusicLookup} from '../src/music-metadata.ts';

export const route = '/api/musicbrainz';
export const gateName = 'jamhub-musicbrainz-global';
type Lookup = Extract<MusicLookup, {origin: 'independent'}>;

export function json(data: unknown, status = 200, headers: Record<string, string> = {}) {
  return Response.json(data, {status, headers: {...headers, 'Cache-Control': 'no-store'}});
}

function validText(value: unknown): value is string {
  return typeof value === 'string' && value.trim().length > 0 && value.length <= 200 &&
    !/[\u0000-\u001f\u007f]/u.test(value);
}

export async function readLookup(request: Request): Promise<Lookup | null> {
  if (request.headers.get('Content-Type')?.split(';')[0].trim().toLowerCase() !== 'application/json') return null;
  const reader = request.body?.getReader();
  if (!reader) return null;
  const buffer = new Uint8Array(4096);
  let length = 0;
  try {
    while (true) {
      const chunk = await reader.read();
      if (chunk.done) break;
      if (length + chunk.value.length > buffer.length) {
        void reader.cancel().catch(() => {});
        return null;
      }
      buffer.set(chunk.value, length);
      length += chunk.value.length;
    }
    const data: unknown = JSON.parse(new TextDecoder('utf-8', {fatal: true}).decode(buffer.subarray(0, length)));
    if (!data || typeof data !== 'object' || Array.isArray(data)) return null;
    const {by, origin, mbid, isrc, title, artist} = data as Record<string, unknown>;
    if (origin !== 'independent') return null;
    const fields = Object.keys(data).length;
    if (by === 'mbid' && fields === 3 && typeof mbid === 'string' &&
      /^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i.test(mbid)) return {origin, by, mbid};
    if (by === 'isrc' && fields === 3 && typeof isrc === 'string' &&
      /^[a-z]{2}[a-z0-9]{3}[0-9]{7}$/i.test(isrc)) return {origin, by, isrc};
    if (by === 'title-artist' && fields === 4 && validText(title) && validText(artist)) {
      return {origin, by, title, artist};
    }
    return null;
  } catch {
    return null;
  } finally {
    reader.releaseLock();
  }
}
