import {links, normalize, sourceLinks, type Song} from './domain';
import type {SpotifyLibrarySession} from './spotify';

const providers = {cifra: 'Cifra Club', ultimate: 'Ultimate Guitar'} as const;
const chartSources = ['cifra', 'ultimate'] as const;

export default function SpotifyLibrary({session, songs, query}: {
  session: SpotifyLibrarySession;
  songs: Song[];
  query: string;
}) {
  const saved = new Map(songs.map(song => [song.id, song]));
  const search = normalize(query);
  const visible = session.tracks.filter(track => normalize(`${track.title} ${track.artist}`).includes(search));

  return <section className="spotify-library" aria-labelledby="spotify-library-title">
    <div className="spotify-library-header">
      <h2 id="spotify-library-title">{session.name}</h2>
      <a className="spotify-action" href={session.url} target="_blank" rel="noreferrer" aria-label="Abrir playlist no Spotify">
        <img className="spotify-attribution" src="/spotify-full-logo-white.svg" alt="" width="80" />
      </a>
    </div>
    {search && <p className="muted filter-count" role="status">{visible.length} de {session.tracks.length} faixas</p>}
    {visible.length ? <ul className="tracks spotify-library-list">
      {visible.map(track => {
        const favorite = saved.get(track.key)?.favoriteUrl;
        const charts = sourceLinks(track.title, track.artist);
        const searches = links(track.title, track.artist);
        const alternatives = chartSources.filter(key => charts[key].direct && charts[key].href !== favorite);
        return <li key={track.key}>
          <details className="disclosure spotify-library-track" name="spotify-library-tracks">
            <summary>
              <span className="art" aria-hidden="true">♫</span>
              <span className="track-text"><strong>{track.title}</strong><small>{track.artist}</small></span>
              <span className="spotify-track-arrow" aria-hidden="true">›</span>
            </summary>
            <div className="spotify-library-track-actions">
              <div className="sources chart-actions" role="group" aria-label="Cifras">
                {favorite && <a className="saved-chart" href={favorite} target="_blank" rel="noreferrer">Minha cifra ↗</a>}
                {chartSources.map(key => {
                  const direct = charts[key].direct && charts[key].href !== favorite;
                  return <a className="provider-chart" key={key} href={direct ? charts[key].href : searches[key]} target="_blank" rel="noreferrer">
                    <strong>{providers[key]} <span aria-hidden="true">↗</span></strong>
                    <span>{direct ? 'Abrir cifra' : 'Buscar cifra'}</span>
                  </a>;
                })}
              </div>
              {alternatives.length > 0 && <details className="chart-alternatives">
                <summary>Buscar outras versões</summary>
                <div className="sources">{alternatives.map(key => <a key={key} href={searches[key]} target="_blank" rel="noreferrer">Buscar no {providers[key]} ↗</a>)}</div>
              </details>}
              <a className="spotify-action" href={track.url} target="_blank" rel="noreferrer">Abrir faixa no Spotify ↗</a>
            </div>
          </details>
        </li>;
      })}
    </ul> : <p className="empty">Nenhuma faixa da playlist corresponde à busca.</p>}
  </section>;
}
