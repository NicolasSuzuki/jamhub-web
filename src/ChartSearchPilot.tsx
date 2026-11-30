import {useEffect, useRef, useState} from 'react';
import {chartSources, filterChartCandidates, type ChartSource} from './chart-candidates';
import type {Song} from './domain';

export default function ChartSearchPilot({song, onSave}: {song: Song; onSave: (url: string) => boolean}) {
  const [busy, setBusy] = useState(false);
  const [result, setResult] = useState<{source: ChartSource; urls: string[]}>();
  const [feedback, setFeedback] = useState('');
  const request = useRef<AbortController | null>(null);
  useEffect(() => () => request.current?.abort(), []);

  async function search(source: ChartSource) {
    if (request.current) return;
    const controller = new AbortController();
    request.current = controller;
    setBusy(true);
    setResult(undefined);
    setFeedback(`Buscando no ${chartSources[source].name}…`);
    try {
      const params = new URLSearchParams({song: song.id, source});
      const response = await fetch(`/__jamhub/chart-candidates?${params}`, {method: 'POST', signal: controller.signal});
      if (!response.ok) throw new Error();
      const data = await response.json();
      if (!Array.isArray(data?.urls)) throw new Error();
      const urls = filterChartCandidates(data.urls.map((url: unknown) => ({url})), source, song.title, song.artist);
      if (controller.signal.aborted) return;
      setResult({source, urls});
      setFeedback(urls.length ? 'Confira a versão na fonte antes de salvar.' : 'Nenhum candidato compatível. Use a busca manual.');
    } catch {
      if (!controller.signal.aborted) setFeedback('Busca experimental indisponível. Use os atalhos das fontes.');
    } finally {
      request.current = null;
      if (!controller.signal.aborted) setBusy(false);
    }
  }

  return <details className="disclosure track-extras chart-search-pilot">
    <summary>Busca experimental de cifras</summary>
    <p className="muted">Envia o título e o artista da faixa demo à Tavily.</p>
    <div className="controls">
      <button disabled={busy} onClick={() => void search('cifra')}>Procurar no Cifra Club</button>
      <button disabled={busy} onClick={() => void search('ultimate')}>Procurar no Ultimate Guitar</button>
    </div>
    <p role="status" className="form-feedback">{feedback}</p>
    {result?.urls.map((url, index) => <div className="sources" key={url}>
      <a className="provider-chart" href={url} target="_blank" rel="noopener noreferrer">
        Abrir {chartSources[result.source].name} · opção {index + 1} ↗
      </a>
      <button disabled={song.favoriteUrl === url} onClick={() => setFeedback(onSave(url) ? 'Cifra favorita salva.' : 'Não foi possível salvar a cifra.')}
        aria-label={`Salvar opção ${index + 1} como cifra favorita`}>
        {song.favoriteUrl === url ? 'Minha cifra' : 'Salvar como favorita'}
      </button>
    </div>)}
  </details>;
}
