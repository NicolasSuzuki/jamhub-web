import {useEffect, useState} from 'react';
import {changeTimer, clockText, remaining, type Timer} from './practiceClock';
import './practiceTimer.css';

export function PracticeTimer({visible}: {visible: boolean}) {
  const [timer, setTimer] = useState<Timer>(null);
  const [now, setNow] = useState(Date.now);
  const left = remaining(timer, now);
  const paused = timer && 'paused' in timer;
  const running = !paused && left > 0;

  useEffect(() => {
    if (!running) return;
    const tick = () => setNow(Date.now());
    const interval = window.setInterval(tick, 1000);
    document.addEventListener('visibilitychange', tick);
    return () => {
      window.clearInterval(interval);
      document.removeEventListener('visibilitychange', tick);
    };
  }, [running]);

  function act(action: Parameters<typeof changeTimer>[1]) {
    const time = Date.now();
    setNow(time);
    setTimer(changeTimer(timer, action, time));
  }

  if (!visible) return null;
  return <section className="practice-timer" aria-label="Temporizador de ensaio">
    <strong role="status">{timer && !left ? 'Tempo de ensaio concluído' : paused ? 'Ensaio pausado' : 'Temporizador de ensaio'}</strong>
    {timer ? <>
      <span role="timer" aria-label="Tempo restante">{clockText(left)}</span>
      <button onClick={() => act(left ? 'toggle' : 'extend')}>{!left ? '+5 min' : paused ? 'Retomar' : 'Pausar'}</button>
      <button onClick={() => act('stop')}>Encerrar</button>
    </> : ([10, 20, 30] as const).map(minutes =>
      <button key={minutes} aria-label={`Iniciar ensaio de ${minutes} minutos`} onClick={() => act(minutes)}>{minutes} min</button>)}
  </section>;
}
