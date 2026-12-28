import type {Song} from './domain.ts';
import {reviewRecording, validRecordingList} from './music-metadata-import.ts';
import type {StoredMusicMetadata} from './music-metadata.ts';

export type BatchResult = 'Salva' | 'Revisar' | 'Não encontrada';
export type SaveRecording = (song: Song, metadata: StoredMusicMetadata) => boolean;

function wait(ms: number, signal: AbortSignal) {
  return new Promise<void>((resolve, reject) => {
    signal.throwIfAborted();
    const abort = () => {clearTimeout(timer); reject(signal.reason);};
    const timer = setTimeout(() => {signal.removeEventListener('abort', abort); resolve();}, ms);
    signal.addEventListener('abort', abort, {once: true});
  });
}

export async function identifyBatch(songs: readonly Song[], signal: AbortSignal, save: SaveRecording,
  report: (song: Song, result: BatchResult) => void, request = fetch, pause = wait) {
  const seen = new Set<string>();
  for (const song of songs) {
    if (song.musicMetadata || seen.has(song.id)) continue;
    if (seen.size) await pause(1100, signal);
    seen.add(song.id);
    const {title, artist} = song;
    for (let attempt = 0; ; attempt++) {
      signal.throwIfAborted();
      const response = await request('/api/musicbrainz', {
        method: 'POST', signal, redirect: 'error', headers: {'Content-Type': 'application/json'},
        body: JSON.stringify({origin: 'independent', by: 'title-artist', title, artist}),
      });
      if (response.status === 401) throw new Error('Na ficha de uma música, use “Lembrar neste dispositivo” e tente novamente.');
      if (response.status === 429 || response.status === 503) {
        const seconds = Number(response.headers.get('Retry-After'));
        if (attempt >= 2 || !Number.isFinite(seconds) || seconds <= 0 || seconds > 60) {
          throw new Error(seconds > 0 ? 'Serviço ocupado. Aguarde ' + seconds + ' s antes de continuar.' : 'Serviço indisponível. Tente mais tarde.');
        }
        await pause(Math.max(1100, seconds * 1000), signal);
        continue;
      }
      if (response.status === 400) {report(song, 'Revisar'); break;}
      if (!response.ok) throw new Error('Consulta interrompida. Tente novamente mais tarde.');
      const data = await response.json();
      signal.throwIfAborted();
      if (data?.status === 'not-found') report(song, 'Não encontrada');
      else if (validRecordingList(data)) report(song, 'Revisar');
      else if (data?.status === 'confirmed' && data.confirmation?.by === 'title-artist') {
        let metadata: StoredMusicMetadata;
        try {metadata = reviewRecording(song, data);}
        catch {report(song, 'Revisar'); break;}
        if (!save(song, metadata)) throw new Error('Não foi possível salvar. Confira a biblioteca antes de continuar.');
        report(song, 'Salva');
      } else throw new Error('Resposta inválida do MusicBrainz.');
      break;
    }
  }
}
