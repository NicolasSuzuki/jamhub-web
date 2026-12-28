import {useLayoutEffect, useRef} from 'react';
import type {Song} from './domain';
import {editSetlist} from './roda-setlist';
import './roda-setlist.css';

type Props = {songs: Song[]; edited: boolean; onChange: (ids?: string[]) => void};

export function RodaSetlist({songs, edited, onChange}: Props) {
  const list = useRef<HTMLOListElement>(null);
  const restore = useRef<HTMLButtonElement>(null);
  const focusIndex = useRef<number | null>(null);
  useLayoutEffect(() => {
    if (focusIndex.current === null) return;
    const row = list.current?.children[Math.min(focusIndex.current, songs.length - 1)];
    if (row?.contains(document.activeElement) && document.activeElement?.matches(':enabled')) {
      row.scrollIntoView({block: 'nearest'});
    } else {
      (row?.querySelector<HTMLButtonElement>('button:enabled') ?? restore.current)?.focus();
    }
    focusIndex.current = null;
  }, [songs]);

  return <section className="roda-setlist" aria-label="Setlist">
    <div><strong>Setlist</strong>
      <button ref={restore} disabled={!edited} onClick={() => {focusIndex.current = 0; onChange();}}>Restaurar</button>
    </div>
    <small>Alterar filtros ou ordem refaz a lista. Remover afeta só esta roda.</small>
    <ol ref={list} aria-label="Ordem das músicas">
      {songs.map((song, index) => {
        const name = song.title + ' · ' + song.artist;
        function edit(action: 'up' | 'down' | 'remove') {
          focusIndex.current = index + (action === 'up' ? -1 : action === 'down' ? 1 : 0);
          onChange(editSetlist(songs, index, action));
        }
        return <li key={song.id}>
          <span>{index + 1}. {song.title}<small>{song.artist}</small></span>
          <button disabled={!index} aria-label={'Subir ' + name} onClick={() => edit('up')}>↑</button>
          <button disabled={index === songs.length - 1} aria-label={'Descer ' + name} onClick={() => edit('down')}>↓</button>
          <button aria-label={'Remover ' + name} onClick={() => edit('remove')}>Remover</button>
        </li>;
      })}
    </ol>
  </section>;
}
