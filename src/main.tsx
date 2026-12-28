/// <reference types="vite/client" />
import React from 'react';
import {createRoot} from 'react-dom/client';
import App from './App';
import SpotifyPilot from './SpotifyPilot';
import {finishSpotify} from './spotify';
import './style.css';

const callback = location.pathname === '/callback';
const pilot = callback || location.pathname === '/spotify';
if (import.meta.env.PROD && !pilot && location.pathname === '/' && 'serviceWorker' in navigator) {
  void navigator.serviceWorker.register('/sw.js', {updateViaCache: 'none'}).catch(() => {
    console.warn('Não foi possível preparar o JamHub para uso offline.');
  });
}
const clientId = import.meta.env.VITE_SPOTIFY_CLIENT_ID?.trim() ?? '';
const params = new URLSearchParams(location.search);
if (callback) history.replaceState(null, '', '/spotify');
const callbackRequest = callback && clientId ? new AbortController() : undefined;
if (callbackRequest) window.addEventListener('pagehide', () => callbackRequest.abort(), {once: true});
const connection = callbackRequest ? finishSpotify(clientId, params, callbackRequest.signal) : undefined;
// Attach a rejection handler before React mounts. The pilot displays the original outcome.
void connection?.catch(() => undefined);

createRoot(document.getElementById('root')!).render(<React.StrictMode>
  {pilot ? <SpotifyPilot clientId={clientId} connection={connection} /> : <App showImport={params.get('view') === 'import'} initialLibrary={params.get('view') === 'library'} />}
</React.StrictMode>);
