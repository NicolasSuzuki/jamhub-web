import {useRef, useState} from 'react';
import type {Song} from './domain';
import {encodeSetlist, parseSetlist, previewSetlist} from './setlist-share';
import './setlist-share.css';

type Props = {songs: Song[]; getCandidates: () => Song[]; onApply: (ids: string[]) => void};

export function SetlistShare({songs, getCandidates, onApply}: Props) {
  const input = useRef<HTMLInputElement>(null);
  const trigger = useRef<HTMLButtonElement>(null);
  const [tracks, setTracks] = useState<ReturnType<typeof parseSetlist>>();
  const [message, setMessage] = useState('');
  const [reading, setReading] = useState(false);
  const preview = tracks && previewSetlist(tracks, getCandidates());

  async function share() {
    setMessage('');
    const file = new File([encodeSetlist(songs)], 'jamhub-setlist.json', {type: 'application/json'});
    const data = {files: [file]};
    try {
      if (navigator.share && navigator.canShare?.(data)) {
        await navigator.share(data);
        return;
      }
    } catch (error) {
      if (error instanceof Error && error.name === 'AbortError') return;
    }
    const link = document.createElement('a');
    link.href = URL.createObjectURL(file);
    link.download = file.name;
    link.click();
    setTimeout(() => URL.revokeObjectURL(link.href), 30000);
    setMessage('Download do setlist solicitado.');
  }

  async function read(file: File) {
    setTracks(undefined);
    setReading(true);
    setMessage('Lendo setlist…');
    try {
      setTracks(parseSetlist(await file.text()));
      setMessage('');
    } catch {
      setMessage('Não foi possível ler o setlist. Selecione um JSON com uma lista de títulos e artistas.');
    } finally {
      setReading(false);
    }
  }

  function close(apply: boolean) {
    if (apply && preview) onApply(preview.ids);
    setTracks(undefined);
    setMessage(apply ? 'Setlist aplicado à roda.' : '');
    trigger.current?.focus();
  }

  return <section className="setlist-share" aria-label="Compartilhamento de setlist">
    <button disabled={!songs.length} onClick={share}>Compartilhar setlist</button>
    <button ref={trigger} disabled={reading} onClick={() => input.current?.click()}>Importar setlist</button>
    <input hidden ref={input} type="file" accept=".json,application/json" onChange={event => {
      const file = event.target.files?.[0];
      event.target.value = '';
      if (file) void read(file);
    }} />
    <small>O JSON contém só títulos e artistas em ordem. Se o navegador não puder compartilhar, o arquivo será baixado.</small>
    <small role="status">{message || (preview && `Encontradas na biblioteca: ${preview.ids.length}. Faltantes: ${preview.missing.length}.`)}</small>
    {preview && <>
      {!!preview.missing.length && <ul aria-label="Músicas faltantes" tabIndex={0}>
        {preview.missing.map(({title, artist}, index) => <li key={index}>{title} · {artist}</li>)}
      </ul>}
      {!!preview.ids.length && <small>Aplicar limpa os filtros da roda e substitui a sequência só pelas músicas encontradas.</small>}
      <button disabled={!preview.ids.length} onClick={() => close(true)}>Aplicar à roda</button>
      <button onClick={() => close(false)}>Cancelar importação</button>
    </>}
  </section>;
}
