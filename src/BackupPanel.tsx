import {useEffect, useRef, useState} from 'react';
import {maxBackupBytes, parseBackup, prepareBackupMerge, serializeBackup} from './backup';
import type {Song} from './domain';
import {loadSongs} from './storage';

type Props = {
  songs: Song[];
  onRestore: (replacement: Song[], reviewed: Song[]) => string | undefined;
};

export default function BackupPanel({songs, onRestore}: Props) {
  const [pending, setPending] = useState<{songs: Song[]; reviewed: Song[]; merge: ReturnType<typeof prepareBackupMerge>}>();
  const [favorites, setFavorites] = useState<Record<string, string>>({});
  const [reading, setReading] = useState(false);
  const [feedback, setFeedback] = useState<{text: string; error?: boolean}>();
  const fileInput = useRef<HTMLInputElement>(null);
  const reviewHeading = useRef<HTMLHeadingElement>(null);

  useEffect(() => {
    if (pending) reviewHeading.current?.focus();
  }, [pending]);

  function downloadBackup() {
    const saved = loadSongs();
    if (saved.error) {
      setFeedback({text: saved.error, error: true});
      return;
    }
    try {
      const blob = new Blob([serializeBackup(saved.songs)], {type: 'application/json'});
      if (blob.size > maxBackupBytes) throw new Error('O backup excede o limite de 20 MB.');
      const url = URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      link.download = `jamhub-backup-${new Date().toISOString().slice(0, 10)}.json`;
      document.body.append(link);
      try {
        link.click();
      } finally {
        link.remove();
        window.setTimeout(() => URL.revokeObjectURL(url), 30_000);
      }
      setFeedback({text: 'Download do backup solicitado ao navegador.'});
    } catch (error) {
      setFeedback({text: error instanceof Error ? error.message : 'Não foi possível exportar o backup.', error: true});
    }
  }

  async function readBackup(file: File) {
    setPending(undefined);
    setFavorites({});
    setFeedback(undefined);
    setReading(true);
    try {
      if (file.size > maxBackupBytes) throw new Error('O backup excede o limite de 20 MB.');
      const replacement = parseBackup(await file.text());
      setPending({songs: replacement, reviewed: songs, merge: prepareBackupMerge(songs, replacement)});
    } catch (error) {
      setFeedback({text: error instanceof Error ? error.message : 'Não foi possível ler o arquivo.', error: true});
    } finally {
      setReading(false);
    }
  }

  function applyBackup(mode: 'merge' | 'replace') {
    if (!pending) return;
    if (mode === 'merge' && pending.merge.conflicts.some(conflict => !favorites[conflict.id])) return;
    const next = mode === 'merge' ? pending.merge.songs.map(song =>
      favorites[song.id] ? {...song, favoriteUrl: favorites[song.id]} : song) : pending.songs;
    const error = onRestore(next, pending.reviewed);
    setPending(undefined);
    setFavorites({});
    if (error) fileInput.current?.focus();
    setFeedback(error
      ? {text: error, error: true}
      : {text: `${mode === 'merge' ? 'Backup mesclado.' : 'Backup restaurado.'} Total de músicas na biblioteca: ${next.length}.`});
  }

  return <section className="panel" id="repertoire-backup" tabIndex={-1} aria-labelledby="backup-heading">
    <h2 id="backup-heading">Backup do repertório</h2>
    <p>Leve suas músicas, favoritos e progresso para outro navegador ou dispositivo.</p>
    <div className="backup-controls">
      <button onClick={downloadBackup}>Exportar backup</button>
      <label className="file-action">Escolher backup
        <input ref={fileInput} aria-label="Arquivo de backup" type="file" accept=".json,application/json" disabled={reading} onChange={event => {
          const file = event.currentTarget.files?.[0];
          event.currentTarget.value = '';
          if (file) void readBackup(file);
        }} />
      </label>
    </div>
    {reading && <p role="status">Lendo o arquivo…</p>}
    {pending && <div className="backup-review">
      <h3 ref={reviewHeading} tabIndex={-1}>Revise o backup</h3>
      <p id="backup-summary">Músicas no arquivo: <strong>{pending.songs.length}</strong>. Músicas na biblioteca atual: <strong>{songs.length}</strong>.</p>
      <p id="backup-merge">A mesclagem adiciona <strong>{pending.merge.added}</strong> e mantém <strong>{pending.merge.songs.length}</strong> no total. Para faixas em comum, reúne grupos e playlists e preserva a prática mais recente e o domínio mais avançado.</p>
      {pending.merge.conflicts.length > 0 && <div className="backup-conflicts">
        <h4>Escolha qual cifra favorita manter</h4>
        {pending.merge.conflicts.map(conflict => <label key={conflict.id}>
          <strong>{conflict.title} · {conflict.artist}</strong>
          <select value={favorites[conflict.id] ?? ''} onChange={event => setFavorites({...favorites, [conflict.id]: event.target.value})}>
            <option value="">Selecione uma versão</option>
            <option value={conflict.local}>Neste aparelho · {conflict.local}</option>
            <option value={conflict.incoming}>No backup · {conflict.incoming}</option>
          </select>
          <small>Neste aparelho: {conflict.local}</small>
          <small>No backup: {conflict.incoming}</small>
        </label>)}
      </div>}
      <div className="controls">
        <button className="primary" aria-describedby="backup-summary backup-merge" disabled={pending.merge.conflicts.some(conflict => !favorites[conflict.id])} onClick={() => applyBackup('merge')}>Mesclar backup</button>
        <button onClick={() => {setPending(undefined); setFavorites({}); fileInput.current?.focus();}}>Cancelar</button>
      </div>
      <details className="disclosure backup-replace">
        <summary>Substituir em vez de mesclar</summary>
        <p id="backup-replace">O backup substituirá todo o repertório deste aparelho. Exporte uma cópia antes de confirmar.</p>
        <div className="controls"><button aria-describedby="backup-summary backup-replace" onClick={() => applyBackup('replace')}>Substituir repertório</button></div>
      </details>
    </div>}
    {feedback && <p className={'form-feedback' + (feedback.error ? ' error' : '')} role={feedback.error ? 'alert' : 'status'}>{feedback.text}</p>}
  </section>;
}
