import {loadEnv, type Plugin} from 'vite';
import {chartSearchDemo, chartSources, filterChartCandidates, type ChartSource} from '../src/chart-candidates.ts';

export function localChartSearch(): Plugin {
  return {
    name: 'jamhub-local-chart-search',
    apply: 'serve',
    configureServer(server) {
      if (server.config.mode !== 'chart-pilot' || server.config.server.host !== '127.0.0.1') return;
      const key = loadEnv(server.config.mode, server.config.root, 'TAVILY_API_KEY').TAVILY_API_KEY?.trim();
      if (!key) return;
      const cache = new Map<string, Promise<string[]>>();
      server.middlewares.use('/__jamhub/chart-candidates', async (req, res) => {
        const respond = (status: number, body: object) => {
          res.writeHead(status, {'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store'});
          res.end(JSON.stringify(body));
        };
        const host = req.headers.host ?? '';
        if (req.method !== 'POST' || !/^127\.0\.0\.1:\d+$/.test(host) || req.headers.origin !== `http://${host}` ||
            !['127.0.0.1', '::ffff:127.0.0.1'].includes(req.socket.remoteAddress ?? '')) {
          respond(403, {error: 'Busca experimental disponível somente no servidor local.'});
          return;
        }
        const params = new URL(req.url ?? '/', `http://${host}`).searchParams;
        const songId = params.get('song') ?? '';
        const source = params.get('source');
        const song = chartSearchDemo.get(songId);
        if (!song || (source !== 'cifra' && source !== 'ultimate')) {
          respond(400, {error: 'Escolha uma faixa do demo e uma fonte de cifras.'});
          return;
        }
        const cacheKey = `${source}:${songId}`;
        let pending = cache.get(cacheKey);
        if (!pending) {
          pending = search(key, source, song.title, song.artist);
          cache.set(cacheKey, pending);
        }
        try {
          respond(200, {urls: await pending});
        } catch {
          respond(502, {error: 'A consulta de teste falhou. Use a busca manual da fonte.'});
        }
      });
    },
  };
}

async function search(key: string, source: ChartSource, title: string, artist: string) {
  const {domain, format} = chartSources[source];
  const response = await fetch('https://api.tavily.com/search', {
    method: 'POST', redirect: 'error', signal: AbortSignal.timeout(15_000),
    headers: {Authorization: `Bearer ${key}`, 'Content-Type': 'application/json'},
    body: JSON.stringify({query: `${title} ${artist} ${format}`, search_depth: 'basic', max_results: 3,
      auto_parameters: false, include_domains: [domain], include_domains_mode: 'restrict',
      include_raw_content: false, include_images: false, include_answer: false}),
  });
  if (!response.ok) throw new Error('Busca indisponível');
  const data = await response.json();
  if (!Array.isArray(data?.results)) throw new Error('Resposta inválida');
  return filterChartCandidates(data.results, source, title, artist);
}
