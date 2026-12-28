import {gateName, json, readLookup, route} from '../../cloudflare/musicbrainz-request.ts';

type Environment = {
  MUSICBRAINZ_TOKEN?: string;
  MUSICBRAINZ_USER_HASHES?: string;
  MUSICBRAINZ_GATE?: {getByName(name: string): {fetch(request: Request): Promise<Response>}};
};

async function authorized(header: string | null, secret: string, hashes = '') {
  const key = /^Bearer (jh_[a-f0-9]{64})$/.exec(header ?? '')?.[1];
  if (key) {
    const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(key));
    const hex = Array.from(new Uint8Array(digest), byte => byte.toString(16).padStart(2, '0')).join('');
    return hashes.split(',').some(hash => hash.trim() === hex);
  }
  const token = /^Bearer ([a-f0-9]{64})$/.exec(header ?? '')?.[1];
  if (!token) return false;
  const encoder = new TextEncoder();
  const [provided, expected] = await Promise.all([token, secret].map(async value =>
    new Uint8Array(await crypto.subtle.digest('SHA-256', encoder.encode(value)))));
  let difference = 0;
  for (let index = 0; index < expected.length; index++) difference |= expected[index] ^ provided[index];
  return difference === 0;
}

export async function onRequest({request, env}: {request: Request; env: Environment}): Promise<Response> {
  if (new URL(request.url).pathname !== route || new URL(request.url).search) return json({error: 'not-found'}, 404);
  const {MUSICBRAINZ_TOKEN: secret, MUSICBRAINZ_GATE: gate} = env;
  if (request.method === 'HEAD') {
    const enabled = gate && secret && /^[a-f0-9]{64}$/.test(secret) &&
      env.MUSICBRAINZ_USER_HASHES?.split(',').some(hash => /^[a-f0-9]{64}$/.test(hash.trim()));
    return new Response(null, {status: 204, headers: {
      'Cache-Control': 'no-store', 'X-JamHub-Personal-Lookup': enabled ? 'enabled' : 'disabled',
    }});
  }
  if (request.method !== 'POST') return json({error: 'method-not-allowed'}, 405, {Allow: 'POST, HEAD'});
  if (!gate || !secret || !/^[a-f0-9]{64}$/.test(secret)) return json({error: 'transport-disabled'}, 503);
  try {
    const ip = request.headers.get('CF-Connecting-IP') || 'unknown';
    const limiter = gate.getByName('musicbrainz-ip:' + ip);
    const attempt = await limiter.fetch(new Request('https://internal.invalid/attempt', {method: 'POST'}));
    if (attempt.status === 429) return attempt;
    if (attempt.status !== 204) return json({error: 'transport-unavailable'}, 503);
    if (!await authorized(request.headers.get('Authorization'), secret, env.MUSICBRAINZ_USER_HASHES)) {
      return json({error: 'unauthorized'}, 401);
    }
    const lookup = await readLookup(request);
    if (!lookup || (lookup.by === 'title-artist' && [lookup.title, lookup.artist].some(
      field => /[a-f0-9]{64}/i.test(field)
    ))) return json({error: 'invalid-lookup'}, 400);
    // Forward only the validated lookup, without credentials.
    return await gate.getByName(gateName).fetch(new Request('https://internal.invalid' + route, {
      method: 'POST', headers: {'Content-Type': 'application/json'}, body: JSON.stringify(lookup),
    }));
  } catch {
    return json({error: 'transport-unavailable'}, 503);
  }
}
