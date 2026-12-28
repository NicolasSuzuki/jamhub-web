import {gateName, json, readLookup, route} from '../../cloudflare/musicbrainz-request.ts';

type Environment = {
  MUSICBRAINZ_TOKEN?: string;
  MUSICBRAINZ_USER_HASHES?: string;
  MUSICBRAINZ_GATE?: {getByName(name: string): {fetch(request: Request): Promise<Response>}};
};

const lifetime = 30 * 86400;
const cookie = '__Host-jamhub-mb';
const encoder = new TextEncoder();
const sessionData = (expiry: number, hash: string) => encoder.encode('jamhub-mb:' + expiry + ':' + hash);
const signingKey = (secret: string) => crypto.subtle.importKey('raw', encoder.encode(secret),
  {name: 'HMAC', hash: 'SHA-256'}, false, ['sign', 'verify']);

async function remembered(request: Request, secret: string, hashes = '') {
  const value = request.headers.get('Cookie')?.split(';').map(s => s.trim()).find(s => s.startsWith(cookie + '='));
  const match = /^(\d{10})\.([a-f0-9]{64})$/.exec(value?.slice(cookie.length + 1) ?? '');
  if (!match || Number(match[1]) * 1000 <= Date.now()) return false;
  const signature = Uint8Array.from(match[2].match(/../g)!, byte => parseInt(byte, 16));
  const key = await signingKey(secret);
  for (const hash of hashes.split(',')) {
    if (hash.trim() && await crypto.subtle.verify('HMAC', key, signature, sessionData(Number(match[1]), hash.trim()))) return true;
  }
  return false;
}

function sessionResponse(value: string) {
  return new Response(null, {status: 204, headers: {
    'Cache-Control': 'no-store',
    'Set-Cookie': cookie + '=' + value + '; Path=/; Secure; HttpOnly; SameSite=Strict; Max-Age=' + (value ? lifetime : 0),
  }});
}

async function authorized(header: string | null, secret: string, hashes = '') {
  const key = /^Bearer (jh_[a-f0-9]{64})$/.exec(header ?? '')?.[1];
  if (key) {
    const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(key));
    const hex = Array.from(new Uint8Array(digest), byte => byte.toString(16).padStart(2, '0')).join('');
    return hashes.split(',').some(hash => hash.trim() === hex) && hex;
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
      'X-JamHub-Session': enabled && secret && await remembered(request, secret, env.MUSICBRAINZ_USER_HASHES) ? 'active' : 'none',
    }});
  }
  if (request.method !== 'POST') return json({error: 'method-not-allowed'}, 405, {Allow: 'POST, HEAD'});
  const action = request.headers.get('X-JamHub-Session');
  const local = request.headers.get('Origin') === new URL(request.url).origin;
  if (action && !local) return json({error: 'forbidden'}, 403);
  if (action === 'forget') return sessionResponse('');
  if (!gate || !secret || !/^[a-f0-9]{64}$/.test(secret)) return json({error: 'transport-disabled'}, 503);
  try {
    const ip = request.headers.get('CF-Connecting-IP') || 'unknown';
    const limiter = gate.getByName('musicbrainz-ip:' + ip);
    const attempt = await limiter.fetch(new Request('https://internal.invalid/attempt', {method: 'POST'}));
    if (attempt.status === 429) return attempt;
    if (attempt.status !== 204) return json({error: 'transport-unavailable'}, 503);
    const header = request.headers.get('Authorization');
    const auth = header !== null ? await authorized(header, secret, env.MUSICBRAINZ_USER_HASHES)
      : local && await remembered(request, secret, env.MUSICBRAINZ_USER_HASHES);
    if (!auth || (action === 'remember' && typeof auth !== 'string')) {
      return json({error: 'unauthorized'}, 401);
    }
    if (action === 'remember' && typeof auth === 'string') {
      const expiry = Math.floor(Date.now() / 1000) + lifetime;
      const signature = await crypto.subtle.sign('HMAC', await signingKey(secret), sessionData(expiry, auth));
      return sessionResponse(expiry + '.' + Array.from(new Uint8Array(signature), b => b.toString(16).padStart(2, '0')).join(''));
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
