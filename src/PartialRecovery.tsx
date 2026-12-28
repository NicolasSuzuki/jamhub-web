import {useMemo, useState} from 'react';
import {previewRecovery} from './partial-recovery';
import type {Library} from './storage';
import './partial-recovery.css';

export function PartialRecovery({original, onConfirm}: {
  original: string;
  onConfirm: (library: Library) => string | undefined;
}) {
  const preview = useMemo(() => previewRecovery(original), [original]);
  const [accepted, setAccepted] = useState(false);
  const [error, setError] = useState<string>();
  return <section className="panel partial-recovery" id="partial-recovery" tabIndex={-1} aria-labelledby="partial-title">
    <h2 id="partial-title">Recuperação parcial</h2>
    {!preview ? <p>Nenhuma música pôde ser recuperada com segurança. Escolha um backup abaixo.</p> : <>
      <p>Em caso de duplicidade, fica o primeiro registro válido.</p>
      <ul>
        <li>Músicas mantidas {preview.library.songs.length} · descartadas {preview.lostSongs}</li>
        <li>Grupos mantidos {preview.library.groups.length} · descartados {preview.lostGroups ?? 'em quantidade desconhecida'}</li>
        <li>Vínculos removidos das músicas mantidas {preview.lostLinks}</li>
        <li>Eventos mantidos {preview.library.events.length} · descartados {preview.lostEvents ?? 'em quantidade desconhecida'}</li>
      </ul>
      <p>O original será copiado neste navegador antes da substituição. A fila da roda será reiniciada.</p>
      <label><input type="checkbox" checked={accepted} onChange={event => setAccepted(event.target.checked)} />
        Aceito as perdas indicadas e quero substituir a biblioteca local.</label>
      <button type="button" disabled={!accepted} onClick={() => {
        const failure = onConfirm(preview.library);
        if (failure) { setError(failure); setAccepted(false); }
      }}>Confirmar recuperação parcial</button>
      {error && <p role="alert">{error}</p>}
    </>}
  </section>;
}
