import {useEffect, useMemo, useState} from 'react';
import {listeningSearchLinks, type Song} from './domain';
import {discover, discoverySeeds, outsideLibrary, type PickTrack} from './listenbrainz';
import {IdentifyBatch} from './IdentifyBatch';
import {nextArtists, readRotation, recordArtists} from './artist-rotation';
import type {SaveRecording} from './identify-batch';

export function Discovery({songs, open, save}: {songs: Song[]; open: (song: Song, trigger: HTMLButtonElement) => void; save: SaveRecording}) {
  const [expanded, setExpanded] = useState(false);
  const seeds = useMemo(() => discoverySeeds(songs), [songs]);
  const [choice, setChoice] = useState('');
  const [tracks, setTracks] = useState<PickTrack[]>();
  const [error, setError] = useState('');
  const [pending, setPending] = useState<AbortController>();
  useEffect(() => () => pending?.abort(), [pending]);
  const options = seeds.length ? seeds : songs;
  const selected = options.find(song => song.id === choice);
  const [rotation, setRotation] = useState(() => readRotation());
  const base = selected ? [selected] : nextArtists(seeds, rotation);
  const picks = tracks && outsideLibrary(tracks, songs);

  async function search() {
    const controller = new AbortController();
    setPending(controller);
    if (!selected) setRotation(recordArtists(rotation, base));
    setError('');
    setTracks(undefined);
    const timer = setTimeout(() => controller.abort(), 30000);
    try {
      const result = await discover(base, controller.signal);
      if (!controller.signal.aborted) setTracks(result);
    } catch (err) {
      setError(err instanceof Error && err.message.includes('ListenBrainz') ? err.message : 'Não foi possível buscar sugestões. Confira a conexão e tente novamente.');
    } finally {
      clearTimeout(timer);
      if (controller.signal.aborted) setError('A busca demorou demais. Tente novamente.');
      setPending(undefined);
    }
  }

  return <details className="disclosure discovery" onToggle={event => setExpanded(event.currentTarget.open)}>
    <summary>Descobrir novos sons</summary>
    <IdentifyBatch songs={songs} save={save} open={open} />
    {expanded && <div className="discovery-body">
      <label>{seeds.length ? 'Recomendar a partir de' : 'Escolha uma música para identificar'}
        <select disabled={!!pending} value={selected?.id ?? ''} onChange={event => {
          setChoice(event.target.value); setTracks(undefined); setError('');
        }}>
          <option value="">{seeds.length ? 'Meu repertório · até 3 artistas' : 'Escolha uma faixa'}</option>
          {options.map(song => <option key={song.id} value={song.id}>{song.artist} · {song.title}</option>)}
        </select>
      </label>
      {!seeds.length ? <>
        <p>Use a identificação em lote acima ou abra a ficha em Detalhes da faixa → Álbum, ano e duração para ativar o acesso ou escolher uma gravação.</p>
        <button disabled={!selected} onClick={event => selected && open(selected, event.currentTarget)}>Abrir ficha</button>
      </> : <>
        <p><span aria-live="polite">Próxima busca com {base.map(song => song.musicMetadata!.artist).join(', ')}.</span> Ao buscar, só os identificadores das gravações escolhidas vão do seu repertório para o ListenBrainz.</p>
        <button className="primary" disabled={!!pending} onClick={search}>{pending ? 'Buscando…' : 'Buscar sugestões'}</button>
        <small role="status">{error || (picks && (picks.length ? 'Fora do seu repertório · ListenBrainz' : 'Nenhuma novidade encontrada. Tente outro artista.'))}</small>
        {picks?.map(track => {
          const links = listeningSearchLinks(track.title, track.artist);
          return <article key={track.id}>
            <strong>{track.title} · {track.artist}</strong>
            <small>Artista semelhante a {track.reasons.join(', ')}</small>
            <div>{(['youtube', 'spotify'] as const).map(service =>
              <a key={service} href={links[service]} target="_blank" rel="noopener noreferrer"
                aria-label={'Buscar ' + track.title + ' no ' + service}>{service === 'youtube' ? 'YouTube ↗' : 'Spotify ↗'}</a>)}</div>
          </article>;
        })}
      </>}
    </div>}
  </details>;
}
