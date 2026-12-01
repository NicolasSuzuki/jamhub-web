import {useEffect, useRef, useState} from 'react';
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
    if (error) fileInput.current?.focus();
    setFeedback(error
      ? {text: error, error: true}
      : {text: `Backup restaurado. Total de músicas na biblioteca: ${pending.songs.length}.`});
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
      <p id="backup-replace">O backup vai substituir todo o repertório deste endereço. Para guardar uma cópia da biblioteca atual, exporte antes de confirmar.</p>
      <div className="controls">
        <button onClick={() => {setPending(undefined); fileInput.current?.focus();}}>Cancelar restauração</button>
        <button className="primary" aria-describedby="backup-summary backup-replace" onClick={restoreBackup}>Substituir repertório</button>
      </div>
    </div>}
    {feedback && <p className={'form-feedback' + (feedback.error ? ' error' : '')} role={feedback.error ? 'alert' : 'status'}>{feedback.text}</p>}
  </section>;
}
