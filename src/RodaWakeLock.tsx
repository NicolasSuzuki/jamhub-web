import {useEffect, useRef, useState} from 'react';
import {screenLock, type LockState} from './wake-lock';
import './roda-wake-lock.css';

const labels = {
  off: 'Desativada', pending: 'Ativando…', active: 'Ativada',
  paused: 'Pausada', failed: 'Falhou · tentar de novo',
};

export default function RodaWakeLock() {
  const button = useRef<HTMLButtonElement>(null);
  const [state, setState] = useState<LockState>('off');
  const [control] = useState(() => screenLock(() => navigator.wakeLock.request('screen'), setState));
  const supported = Boolean(navigator.wakeLock?.request);

  useEffect(() => {
    if (!supported) return;
    const dialog = button.current?.closest('dialog');
    const dock = button.current?.closest('details');
    const onToggle = () => { if (!dock?.open) control.stop(); };
    const onVisibility = () => control.visibility(document.visibilityState === 'visible');
    dialog?.addEventListener('close', control.stop);
    dock?.addEventListener('toggle', onToggle);
    document.addEventListener('visibilitychange', onVisibility);
    window.addEventListener('pagehide', control.stop);
    return () => {
      dialog?.removeEventListener('close', control.stop);
      dock?.removeEventListener('toggle', onToggle);
      document.removeEventListener('visibilitychange', onVisibility);
      window.removeEventListener('pagehide', control.stop);
      control.stop();
    };
  }, [control, supported]);

  return <button ref={button} className="roda-wake-lock" type="button" disabled={!supported}
    aria-label="Manter tela ligada" aria-pressed={state === 'active' || state === 'pending' || state === 'paused'}
    onClick={control.toggle}>
    Tela ligada
    <small aria-live="polite">{supported ? labels[state] : 'Indisponível'}</small>
  </button>;
}
