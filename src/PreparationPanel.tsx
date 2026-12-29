import {useState} from 'react';
import {cleanPreparation, fields, limits, setupChanges, type Preparation} from './preparation';
import './preparation.css';

const labels = {instrument: 'Instrumento', tuning: 'Afinação', capo: 'Capotraste', note: 'Observação pessoal'};

export function PreparationEditor({value, onSave}: {
  value?: Preparation; onSave: (value?: Preparation) => boolean;
}) {
  const [message, setMessage] = useState('');
  return <details className="disclosure jh-preparation">
    <summary>Preparo musical</summary>
    <form onInput={() => setMessage('')} onSubmit={event => {
      event.preventDefault();
      const data = new FormData(event.currentTarget);
      const preparation = cleanPreparation(Object.fromEntries(fields.map(field => [field, String(data.get(field) ?? '')])));
      if (onSave(preparation)) setMessage(preparation ? 'Preparo salvo.' : 'Preparo removido.');
    }}>
      <small>Todos os campos são opcionais. Para remover o preparo, apague tudo e salve.</small>
      {fields.map(field => <label key={field}>{labels[field]}
        {field === 'note'
          ? <textarea rows={3} name={field} defaultValue={value?.[field]} maxLength={limits[field]} />
          : <input name={field} defaultValue={value?.[field]} maxLength={limits[field]}
              placeholder={field === 'capo' ? 'Ex. 2ª casa ou sem capo' : undefined} />}
      </label>)}
      <button type="submit">Salvar preparo</button>
      <span role="status">{message}</span>
    </form>
  </details>;
}

export function RodaPreparation({current, next}: {current?: Preparation; next?: Preparation}) {
  if (!current) return null;
  const changes = setupChanges(current, next);
  return <section className="jh-preparation" aria-label="Preparo musical">
    {fields.map(field => current[field] && <div key={field}><strong>{labels[field]} </strong>{current[field]}</div>)}
    {changes.length > 0 && <div role="status"><strong>Mudança na próxima música</strong>
      {changes.map(field => <div key={field}>{labels[field]} → {next?.[field]}</div>)}
    </div>}
  </section>;
}
