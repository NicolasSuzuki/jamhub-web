import {useEffect, useRef, useState} from 'react';
import type {Song} from './domain';
import {identifyBatch, type BatchResult, type SaveRecording} from './identify-batch';

export function IdentifyBatch({songs, save, open}: {
  songs: Song[]; save: SaveRecording; open: (song: Song, trigger: HTMLButtonElement) => void;
}) {
  const task = useRef<AbortController | null>(null);
  useEffect(() => () => task.current?.abort(), []);
  const [playlist, setPlaylist] = useState('');
  const [confirmed, setConfirmed] = useState(false);
  useEffect(() => setConfirmed(false), [songs]);
  const [running, setRunning] = useState(false);
  const [message, setMessage] = useState('');
  const [results, setResults] = useState(new Map<string, BatchResult>());
  const scope = songs.filter(s => !playlist || s.playlists.includes(playlist));
  const pending = scope.filter(s => !s.musicMetadata && !results.has(s.id));
  const review = scope.filter(s => !s.musicMetadata && results.has(s.id));
  const saved = scope.filter(s => results.get(s.id) === 'Salva').length;

  async function start() {
    if (task.current || !confirmed || !pending.length) return;
    const controller = new AbortController();
    task.current = controller;
    setRunning(true);
    setMessage('');
    try {
      await identifyBatch(pending, controller.signal, save, (song, result) =>
        setResults(previous => new Map(previous).set(song.id, result)));
      setMessage('Lote concluído.');
    } catch (error) {
      setMessage(controller.signal.aborted ? 'Pausado.' : error instanceof Error && error.constructor === Error
        ? error.message : 'Falha de conexão. Tente novamente.');
    } finally {
      task.current = null;
      setRunning(false);
      setConfirmed(false);
    }
  }

  return <details>
    <summary>Identificar músicas em lote</summary>
    <div className="discovery-body">
      <label>Origem das músicas
        <select disabled={running} value={playlist} onChange={event => {setPlaylist(event.target.value); setConfirmed(false); setMessage('');}}>
          <option value="">Todo o repertório</option>
          {[...new Set(songs.flatMap(s => s.playlists).filter(Boolean))].map(p => <option key={p}>{p}</option>)}
        </select>
      </label>
      <p>O MusicBrainz recebe título e artista, uma faixa por vez. Só correspondências únicas são salvas. Mantenha esta tela aberta.</p>
      <p role="status">{message} Pendentes: {pending.length} · Salvas agora: {saved} · Para conferir: {review.length}</p>
      {running ? <button onClick={() => task.current?.abort()}>Pausar identificação</button> : pending.length > 0 && <>
        <label><input type="checkbox" checked={confirmed} onChange={event => setConfirmed(event.target.checked)} />
          Confirmo que todas as faixas pendentes desta seleção vieram de fontes independentes do Spotify.</label>
        <button disabled={!confirmed} onClick={start}>Identificar {pending.length} {pending.length === 1 ? 'música' : 'músicas'}</button>
      </>}
      {!!review.length && <details><summary>Conferir faixas sem identificação</summary>
        {review.map(song => <button key={song.id} disabled={running} onClick={event => open(song, event.currentTarget)}>
          {song.title} · {song.artist} — {results.get(song.id)}
        </button>)}
      </details>}
    </div>
  </details>;
}
