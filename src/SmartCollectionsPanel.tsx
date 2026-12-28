import {useState} from 'react';
import {loadCollections, updateCollections, type Collection, type Criteria} from './smartCollections';
import './smartCollections.css';

export function SmartCollectionsPanel({filters, apply}: {filters: Criteria; apply: (filters: Criteria) => void}) {
  const [items, setItems] = useState(() => loadCollections());
  const [editing, setEditing] = useState<Collection | null>(null);
  const [name, setName] = useState('');
  const [error, setError] = useState('');
  if (!items) return <p role="status">Não foi possível ler as coleções inteligentes.</p>;

  function edit(item: Collection | null) {
    setEditing(item);
    setName(item?.name ?? '');
    setError('');
    document.getElementById('collection-name')?.focus();
  }

  function save(previous: Collection | null, next: Collection | null) {
    if (!items) return;
    const result = updateCollections(items, previous, next);
    if (typeof result === 'string') return setError(result);
    setItems(result);
    edit(null);
  }

  return <details className="disclosure smart-collections">
    <summary>Coleções inteligentes ({items.length})</summary>
    <p className="muted">Salve os filtros atuais. Os resultados acompanham as importações e seu progresso.</p>
    <form onSubmit={event => {
      event.preventDefault();
      save(editing, {name, filters: editing?.filters ?? filters});
    }}>
      <label>Nome da coleção<input id="collection-name" required maxLength={80} value={name}
        onChange={event => setName(event.target.value)} /></label>
      <button type="submit">{editing ? 'Salvar nome' : 'Salvar filtros'}</button>
      {editing && <button type="button" onClick={() => edit(null)}>Cancelar</button>}
    </form>
    {error && <p role="alert">{error}</p>}
    {items.map(item => <div className="collection-row" key={item.name}>
      <button aria-label={`Aplicar coleção ${item.name}`} onClick={() => apply(item.filters)}>{item.name}</button>
      <button aria-label={`Renomear ${item.name}`} onClick={() => edit(item)}>Renomear</button>
      <button aria-label={`Excluir ${item.name}`} onClick={() => {
        if (window.confirm(`Excluir a coleção “${item.name}”? As músicas serão mantidas.`)) save(item, null);
      }}>Excluir</button>
    </div>)}
  </details>;
}
