import {createRoot} from 'react-dom/client';
import SpotifyPilot from '../src/SpotifyPilot';
import {newSong} from '../src/domain';
import type {SpotifyReader} from '../src/spotify';
import '../src/style.css';

const root = createRoot(document.getElementById('root')!);
if (!import.meta.env.DEV || location.hostname !== '127.0.0.1') {
  root.render(<p role="alert">Teste sintético disponível apenas no servidor local de desenvolvimento.</p>);
} else {
  const playlist = {id: 'synthetic', name: 'Playlist sintética QA'};
  const track = (title: string) => ({key: newSong(title, 'Artista QA', 'Teste').id, title, artist: 'Artista QA', url: 'https://open.spotify.com/track/synthetic'});
  const tracks = [track('Existente QA'), track('Nova Spotify QA')];
  const reader = {
    connected: true,
    disconnect() {},
    async playlists() {return [playlist];},
    async playlistPreview() {return {processed: 2, valid: 2, skipped: 0, duplicates: 0, sessionTracks: tracks};},
  } as unknown as SpotifyReader;
  root.render(<SpotifyPilot clientId="" connection={Promise.resolve(reader)} />);
}
