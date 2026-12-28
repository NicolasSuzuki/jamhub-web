import {useEffect, useRef} from 'react';
import {acceptsPedal} from './roda-pedal';
import './roda-pedal.css';

export function RodaPedal({enabled, onChange, onAdvance}: {
  enabled: boolean;
  onChange: (enabled: boolean) => void;
  onAdvance: () => void;
}) {
  const button = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    if (!enabled) return;
    function handleKey(event: KeyboardEvent) {
      if (!acceptsPedal(event, button.current?.closest<HTMLElement>('.with-roda-footer') ?? null, document)) return;
      event.preventDefault();
      onAdvance();
    }
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [enabled, onAdvance]);

  return <button type="button" ref={button} className="roda-pedal" aria-pressed={enabled}
    onClick={() => onChange(!enabled)}>
    Pedal Bluetooth · PageDown para avançar
    <strong aria-hidden="true">{enabled ? 'Ativo' : 'Desligado'}</strong>
  </button>;
}
