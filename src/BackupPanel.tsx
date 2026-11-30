import {useState} from 'react';
import {maxBackupBytes, parseBackup, serializeBackup} from './backup';
import type {Song} from './domain';
import {loadSongs} from './storage';

type Props = {
  songs: Song[];
  onRestore: (replacement: Song[], reviewed: Song[]) => string | undefined;
};

export default function BackupPanel({songs, onRestore}: Props) {
  const [pending, setPending] = useState<{songs: Song[]; reviewed: Song[]}>();
  const [reading, setReading] = useState(false);
  const [feedback, setFeedback] = useState<{text: string; error?: boolean}>();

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
    setFeedback(undefined);
    setReading(true);
    try {
      if (file.size > maxBackupBytes) throw new Error('O backup excede o limite de 20 MB.');
      const replacement = parseBackup(await file.text());
      setPending({songs: replacement, reviewed: songs});
    } catch (error) {
      setFeedback({text: error instanceof Error ? error.message : 'Não foi possível ler o arquivo.', error: true});
    } finally {
      setReading(false);
    }
  }

  function restoreBackup() {
    if (!pending) return;
    const error = onRestore(pending.songs, pending.reviewed);
    setPending(undefined);
    setFeedback(error
      ? {text: error, error: true}
      : {text: `Backup restaurado. Total de músicas na biblioteca: ${pending.songs.length}.`});
  }

  return <section className="panel" id="repertoire-backup" tabIndex={-1} aria-labelledby="backup-heading">
    <h2 id="backup-heading">Backup do repertório</h2>
    <p>Exporte um arquivo com suas músicas, playlists, favoritos e progresso. Para trocar de navegador ou endereço, restaure o arquivo na biblioteca de destino.</p>
    <div className="controls backup-controls">
      <button onClick={downloadBackup}>Exportar backup</button>
      <label>Arquivo de backup
        <input type="file" accept=".json,application/json" disabled={reading} onChange={event => {
          const file = event.currentTarget.files?.[0];
          event.currentTarget.value = '';
          if (file) void readBackup(file);
        }} />
      </label>
    </div>
    {reading && <p role="status">Lendo o arquivo…</p>}
    {pending && <div className="backup-review">
      <p role="status" id="backup-summary">Músicas no arquivo: <strong>{pending.songs.length}</strong>. Músicas na biblioteca atual: <strong>{songs.length}</strong>.</p>
      <p id="backup-replace">A restauração substitui toda a biblioteca deste endereço. Exporte a biblioteca atual para manter uma cópia antes de confirmar.</p>
      <div className="controls">
        <button onClick={() => setPending(undefined)}>Cancelar restauração</button>
        <button className="primary" aria-describedby="backup-summary backup-replace" onClick={restoreBackup}>Restaurar backup</button>
      </div>
    </div>}
    {feedback && <p className={'form-feedback' + (feedback.error ? ' error' : '')} role={feedback.error ? 'alert' : 'status'}>{feedback.text}</p>}
  </section>;
}
