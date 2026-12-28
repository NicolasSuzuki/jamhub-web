import {useState} from 'react';
import type {Song} from './domain';
import {planRoda} from './roda-planner';
import './roda-planner.css';

function time(seconds: number) {
  return `${Math.floor(seconds / 60)} min ${seconds % 60} s`;
}

export function RodaPlanner({songs}: {songs: readonly Song[]}) {
  const [target, setTarget] = useState('60');
  const [gap, setGap] = useState('0');
  const [breaks, setBreaks] = useState('0');
  const plan = planRoda(songs, parseFloat(target), parseFloat(gap), parseFloat(breaks));
  return <fieldset className="roda-planner">
    <legend>Duração da apresentação</legend>
    <div>
      <label>Meta (min)<input type="number" required min="1" value={target} onChange={e => setTarget(e.target.value)} /></label>
      <label>Entre músicas (s)<input type="number" required min="0" value={gap} onChange={e => setGap(e.target.value)} /></label>
      <label>Pausas totais (min)<input type="number" required min="0" value={breaks} onChange={e => setBreaks(e.target.value)} /></label>
    </div>
    <small role="status">
      {!plan ? 'Use números inteiros, com meta positiva e intervalos e pausas de zero ou mais.' :
        !songs.length ? 'Selecione músicas para calcular a duração.' : <>
          <strong>{plan.unknown ? 'Mínimo' : 'Total'} de {time(plan.totalSec)}</strong>
          {' · '}{plan.balanceSec < 0 ? (plan.unknown ? 'Excesso mínimo' : 'Excesso') :
            plan.unknown ? 'Saldo máximo' : 'Saldo'} de {time(Math.abs(plan.balanceSec))}
          {plan.unknown > 0 && <span>{plan.unknown === 1 ? '1 música sem duração' : `${plan.unknown} músicas sem duração`}. O total pode aumentar.</span>}
        </>}
    </small>
  </fieldset>;
}
