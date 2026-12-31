import {useCallback, useEffect, useRef, useState} from 'react';
import {shareBackup} from './share-backup';
import {mergeSetlists, readSetlists, restoreWithSetlists, type SavedSetlist} from './roda-setlist';
import {maxBackupBytes, parseLibraryBackup, prepareLibraryBackupMerge, serializeBackup} from './backup';
import {listRecoveryCopies, loadLibrary, readRecoveryCopy, type Library, type LibraryRead} from './storage';

type Props = {
  library: LibraryRead;
  onRestore: (replacement: Library, reviewed: LibraryRead) => string | undefined;
};

function downloadJson(blob: Blob, filename: string) {
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  document.body.append(link);
  try {
    link.click();
  } finally {
    link.remove();
    window.setTimeout(() => URL.revokeObjectURL(url), 30_000);
  }
}

export default function BackupPanel({library, onRestore}: Props) {
  const [pending, setPending] = useState<{
    request: number; filename: string; backup: ReturnType<typeof parseLibraryBackup>; lists?: SavedSetlist[];
    reviewed: LibraryRead; merge?: ReturnType<typeof prepareLibraryBackupMerge>; mergeError?: string;
  }>();
  const [copies, setCopies] = useState(listRecoveryCopies);
  const [favorites, setFavorites] = useState<Record<string, string>>({});
  const [reading, setReading] = useState(false);
  const [feedback, setFeedback] = useState<{text: string; error?: boolean}>();
  const fileInput = useRef<HTMLInputElement>(null);
  const reviewHeading = useRef<HTMLHeadingElement>(null);
  const readRequest = useRef(0);

  const clearSelection = useCallback(() => {
    readRequest.current++;
    setPending(undefined);
    setFavorites({});
    setReading(false);
    setFeedback(undefined);
  }, []);

  useEffect(() => {
    const input = fileInput.current;
    input?.addEventListener('cancel', clearSelection);
    return () => {
      input?.removeEventListener('cancel', clearSelection);
      readRequest.current++;
    };
  }, [clearSelection]);

  useEffect(() => {
    if (pending) reviewHeading.current?.focus();
  }, [pending]);

  async function exportBackup(action: 'download' | 'share') {
    const saved = loadLibrary();
    if (saved.status !== 'ready') {
      setFeedback({text: saved.error, error: true});
      return;
    }
    try {
      const blob = new Blob([serializeBackup(saved.songs, saved.events, saved.groups, readSetlists())], {type: 'application/json'});
      if (blob.size > maxBackupBytes) throw new Error('O backup excede o limite de 20 MB.');
      const filename = `jamhub-backup-${new Date().toISOString().slice(0, 10)}.json`;
      if (action === 'share') {
        const result = await shareBackup(navigator, blob, filename);
        const messages = {
          shared: 'Backup entregue ao sistema para compartilhamento.',
          cancelled: 'Compartilhamento cancelado.',
          unsupported: 'Este navegador não permite compartilhar o arquivo JSON. Use “Exportar backup” para baixá-lo.',
          failed: 'Não foi possível compartilhar. Use “Exportar backup” para baixar o arquivo.',
        };
        setFeedback({text: messages[result], error: result === 'failed'});
        return;
      }
      downloadJson(blob, filename);
      setFeedback({text: 'Download do backup solicitado ao navegador.'});
    } catch (error) {
      setFeedback({text: error instanceof Error ? error.message : 'Não foi possível exportar o backup.', error: true});
    }
  }

  function downloadRecoveryCopy(id: string) {
    try {
      const original = readRecoveryCopy(id);
      if (original === null) throw new Error();
      const blob = new Blob([JSON.stringify({format: 'jamhub-recovery-copy', dadosOriginais: original})], {type: 'application/json'});
      downloadJson(blob, `jamhub-backup-copia-original-${id}.json`);
      setFeedback({text: 'Download da cópia dos dados originais solicitado ao navegador.'});
    } catch {
      setFeedback({text: 'Não foi possível baixar a cópia. Verifique o armazenamento do navegador.', error: true});
    }
  }

  async function readBackup(file: File) {
    if (library.status === 'unavailable') return;
    clearSelection();
    const request = readRequest.current;
    setReading(true);
    try {
      if (file.size > maxBackupBytes) throw new Error('O backup excede o limite de 20 MB.');
      const text = await file.text();
      if (request !== readRequest.current) return;
      const backup = parseLibraryBackup(text);
      let merge: ReturnType<typeof prepareLibraryBackupMerge> | undefined;
      let mergeError: string | undefined;
      if (library.status === 'ready') {
        try {merge = prepareLibraryBackupMerge(library, backup);}
        catch (error) {mergeError = error instanceof Error ? error.message : 'Não foi possível preparar a mesclagem dos grupos.';}
      }
      const lists = backup.setlists ? readSetlists() : undefined;
      setPending({request, filename: file.name, backup, lists, reviewed: library, merge, mergeError});
    } catch (error) {
      if (request === readRequest.current) {
        setFeedback({text: error instanceof Error ? error.message : 'Não foi possível ler o arquivo.', error: true});
      }
    } finally {
      if (request === readRequest.current) setReading(false);
    }
  }

  function cancelBackup() {
    clearSelection();
    fileInput.current?.focus();
  }

  function applyBackup(mode: 'merge' | 'replace') {
    if (!pending) return;
    const merge = mode === 'merge' ? pending.merge : undefined;
    if (mode === 'merge' && (!merge || merge.conflicts.some(conflict => !favorites[conflict.id]))) return;
    const next = merge ? merge.songs.map(song =>
      favorites[song.id] ? {...song, favoriteUrl: favorites[song.id]} : song) : pending.backup.songs;
    const history = merge?.events ?? pending.backup.events;
    const groups = merge?.groups ?? pending.backup.groups;
    const restore = () => onRestore({songs: next, events: history, groups}, pending.reviewed);
    let error: string | undefined;
    try {
      const {lists, backup} = pending;
      error = lists && backup.setlists
        ? restoreWithSetlists(lists, merge ? mergeSetlists(lists, backup.setlists) : backup.setlists, restore)
        : restore();
    } catch {
      error = 'Erro ao restaurar. Confira as setlists e o espaço disponível neste navegador.';
    }
    if (pending.reviewed.status === 'corrupt') setCopies(listRecoveryCopies());
    clearSelection();
    if (error) fileInput.current?.focus();
    setFeedback(error
      ? {text: error, error: true}
      : {text: `${merge ? 'Backup mesclado.' : 'Backup restaurado.'} Total de músicas: ${next.length}. Registros de atividade: ${history.length}.` +
        (pending.reviewed.status === 'corrupt' ? ' A cópia dos dados originais foi guardada neste navegador.' : '')});
  }

  return <section className="panel" id="repertoire-backup" tabIndex={-1} aria-labelledby="backup-heading">
    <h2 id="backup-heading">Backup do repertório</h2>
    {library.status === 'ready' ? <p id="backup-privacy">O backup JSON contém dados pessoais, inclusive suas anotações, músicas, playlists, setlists salvas, grupos, favoritos, progresso e histórico de prática. Compartilhe apenas com pessoas de confiança. Metas e coleções ficam fora do backup.</p>
      : <p id="backup-storage-state" role="alert">{library.error}</p>}
    <div className="backup-controls">
      {library.status === 'ready' && <>
        <button onClick={() => exportBackup('download')}>Exportar backup</button>
        <button aria-describedby="backup-privacy" onClick={() => exportBackup('share')}>Compartilhar backup</button>
      </>}
      <label className="file-action">Escolher backup
        <input ref={fileInput} aria-label="Arquivo de backup" aria-describedby={library.error ? 'backup-storage-state' : undefined}
          type="file" accept=".json,application/json" disabled={library.status === 'unavailable'} onChange={event => {
          const file = event.currentTarget.files?.[0];
          event.currentTarget.value = '';
          if (file) void readBackup(file);
          else clearSelection();
        }} />
      </label>
    </div>
    {reading && <div className="controls backup-reading">
      <p role="status">Lendo o arquivo…</p>
      <button onClick={cancelBackup}>Cancelar leitura</button>
    </div>}
    {pending && <div className="backup-review" key={pending.request}>
      <h3 ref={reviewHeading} tabIndex={-1} aria-describedby="backup-file-name">Revise o backup</h3>
      <p id="backup-file-name">Arquivo escolhido <strong>{pending.filename}</strong></p>
      <p>{pending.backup.setlists
        ? `Setlists no arquivo: ${pending.backup.setlists.length}. A substituição troca todas as ${pending.lists?.length} listas locais. A mesclagem numera listas diferentes com o mesmo nome.`
        : 'Este backup não inclui setlists. Suas listas locais serão mantidas.'}</p>
      <p id="backup-summary">Músicas no arquivo: <strong>{pending.backup.songs.length}</strong>. Grupos no arquivo: <strong>{pending.backup.groups.length}</strong>. Registros de atividade no arquivo: <strong>{pending.backup.events.length}</strong>.
        {pending.reviewed.status === 'ready' && <> Músicas na biblioteca atual: <strong>{pending.reviewed.songs.length}</strong>.</>}
      </p>
      {pending.mergeError && <p role="alert" className="form-feedback error backup-merge-error">{pending.mergeError} A mesclagem está bloqueada. Cancele e resolva o conflito ou confirme a substituição integral.</p>}
      {pending.merge && <p id="backup-merge">A mesclagem adiciona <strong>{pending.merge.added}</strong> e mantém <strong>{pending.merge.songs.length}</strong> no total. Para faixas em comum, reúne grupos e playlists e preserva a prática mais recente e o domínio mais avançado.</p>}
      {pending.merge && pending.merge.conflicts.length > 0 && <div className="backup-conflicts">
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
        {pending.merge && <button className="primary" aria-describedby="backup-file-name backup-summary backup-merge"
          disabled={pending.merge.conflicts.some(conflict => !favorites[conflict.id])} onClick={() => applyBackup('merge')}>Mesclar backup</button>}
        <button onClick={cancelBackup}>Cancelar</button>
      </div>
      <details className="disclosure backup-replace">
        <summary>{pending.reviewed.status === 'ready' ? 'Substituir em vez de mesclar' : 'Confirmar recuperação por substituição'}</summary>
        <p id="backup-replace">{pending.reviewed.status === 'ready'
          ? `O backup substituirá o repertório e os ${pending.reviewed.events.length} registros de atividade deste aparelho. Exporte uma cópia antes de confirmar.`
          : 'A biblioteca atual está corrompida. O JamHub guardará e conferirá uma cópia dos dados originais neste navegador antes de substituir o repertório pelo arquivo escolhido.'}</p>
        <div className="controls"><button aria-describedby="backup-file-name backup-summary backup-replace" onClick={() => applyBackup('replace')}>
          {pending.reviewed.status === 'ready' ? 'Substituir repertório' : 'Preservar original e restaurar'}
        </button></div>
      </details>
    </div>}
    {copies.length > 0 && <details className="disclosure backup-replace backup-copies">
      <summary>Cópias dos dados originais</summary>
      <p>Guarde o arquivo para recuperar o conteúdo original, disponível no campo <code>dadosOriginais</code>.</p>
      <div className="controls">{copies.map((id, index) =>
        <button key={id} onClick={() => downloadRecoveryCopy(id)}>Baixar cópia {index + 1}</button>)}</div>
    </details>}
    {feedback && <p className={'form-feedback' + (feedback.error ? ' error' : '')} role={feedback.error ? 'alert' : 'status'}>{feedback.text}</p>}
  </section>;
}
