import {gateName, json, readLookup, route} from '../../cloudflare/musicbrainz-request.ts';

type Environment = {
  MUSICBRAINZ_TOKEN?: string;
  MUSICBRAINZ_GATE?: {getByName(name: string): {fetch(request: Request): Promise<Response>}};
};

async function authorized(header: string | null, secret: string) {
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
  if (request.method !== 'POST') return json({error: 'method-not-allowed'}, 405, {Allow: 'POST'});
  const {MUSICBRAINZ_TOKEN: secret, MUSICBRAINZ_GATE: gate} = env;
  if (!gate || !secret || !/^[a-f0-9]{64}$/.test(secret)) return json({error: 'transport-disabled'}, 503);
  try {
    const ip = request.headers.get('CF-Connecting-IP') || 'unknown';
    const limiter = gate.getByName('musicbrainz-ip:' + ip);
    const attempt = await limiter.fetch(new Request('https://internal.invalid/attempt', {method: 'POST'}));
    if (attempt.status === 429) return attempt;
    if (attempt.status !== 204) return json({error: 'transport-unavailable'}, 503);
    if (!await authorized(request.headers.get('Authorization'), secret)) return json({error: 'unauthorized'}, 401);
    const lookup = await readLookup(request);
    if (!lookup) return json({error: 'invalid-lookup'}, 400);
    // Forward only the validated payload. The private binding never gets the operator token.
    return await gate.getByName(gateName).fetch(new Request('https://internal.invalid' + route, {
      method: 'POST', headers: {'Content-Type': 'application/json'}, body: JSON.stringify(lookup),
    }));
  } catch {
    return json({error: 'transport-unavailable'}, 503);
  }
}
