import {useState} from 'react';
import type {Song} from './domain';
import {readSetlists, resolveSetlist, setlistKey, writeSetlist, type SavedSetlist} from './roda-setlist';

type Props = {songs: Song[]; candidates: () => Song[]; onApply: (list: SavedSetlist) => void;
  onSaved: (name: string | undefined) => void};

export function SavedSetlists({songs, candidates, onApply, onSaved}: Props) {
  const [lists, setLists] = useState(() => {
    try { return readSetlists(); } catch { return null; }
  });
  const [name, setName] = useState('');
  const [notice, setNotice] = useState('');
  if (!lists) return <p role="alert">Não foi possível ler as setlists deste navegador.</p>;
  const title = name.trim().replace(/\s+/g, ' ');
  const existing = lists.find(list => setlistKey(list.name) === setlistKey(title));

  function open(list: SavedSetlist) {
    const ids = resolveSetlist(candidates(), list.ids).map(song => song.id);
    if (!ids.length) return setNotice('Nenhuma faixa desta setlist está no repertório.');
    setName(list.name);
    onApply({name: list.name, ids});
    const missing = list.ids.length - ids.length;
    setNotice(missing ? `Faixas ausentes no repertório: ${missing}. A lista salva continua intacta.` : 'Setlist carregada.');
  }

  function save(remove = false) {
    if (existing && !window.confirm(remove ? `Excluir a setlist “${existing.name}”?` :
      `Substituir as ${existing.ids.length} faixas de “${existing.name}” pela seleção atual?`)) return;
    const next = remove ? undefined : {name: title, ids: songs.map(song => song.id)};
    try {
      setLists(writeSetlist(existing, next));
      onSaved(next?.name);
      setName(next?.name ?? '');
      setNotice(next ? 'Setlist salva neste navegador.' : 'Setlist excluída. As músicas continuam no repertório.');
    } catch {
      setNotice('Não foi possível salvar. Reabra a configuração para conferir as listas e verifique o armazenamento.');
    }
  }

  return <section className="saved-setlists" aria-label="Minhas setlists">
    <strong>Minhas setlists</strong>
    {lists.length > 0 && <label>Abrir setlist
      <select value="" onChange={event => open(lists[Number(event.target.value)])}>
        <option value="" disabled>Escolha uma lista salva</option>
        {lists.map((list, i) => <option key={list.name} value={i}>{list.name} ({list.ids.length})</option>)}
      </select>
    </label>}
    <label>Nome da setlist
      <input maxLength={60} placeholder="Ex.: Ensaio de sexta" value={name}
        onChange={event => {setName(event.target.value); setNotice('');}} />
    </label>
    <div className="rehearsal-actions">
      <button disabled={!title || !songs.length} onClick={() => save()}>{existing ? 'Atualizar setlist' : 'Salvar setlist'}</button>
      {existing && <button onClick={() => save(true)}>Excluir setlist</button>}
    </div>
    <small>Salva a ordem atual neste navegador. Use outro nome para criar uma cópia.</small>
    <div role="status">{notice}</div>
  </section>;
}
