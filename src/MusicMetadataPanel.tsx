import {useEffect, useRef, useState} from 'react';
import {songKey, type Song} from './domain';
import {maxMetadataImportBytes, reviewMetadataImport, reviewRecording, validRecordingList} from './music-metadata-import';
import type {RecordingCandidate, RecordingIdentification, StoredMusicMetadata} from './music-metadata';

const consultDate = new Intl.DateTimeFormat('pt-BR', {dateStyle: 'medium', timeZone: 'UTC'});

function releaseDate(date: string) {
  return date.split('-').reverse().join('/');
}

function trackDuration(ms: number) {
  const seconds = Math.floor(ms / 1000);
  return `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, '0')}`;
}

type SongProps = {song: Song; onSave: (metadata: StoredMusicMetadata) => boolean};

function RecordingSearch({song, onSave, initialSession}: SongProps & {initialSession: boolean}) {
  const [remembered, setRemembered] = useState(initialSession);
  const [manual, setManual] = useState(false);
  const savedId = song.musicMetadata?.identifiers.recordingMbid;
  const form = useRef<HTMLFormElement>(null);
  const accessKey = useRef<HTMLInputElement>(null);
  const pending = useRef<AbortController | null>(null);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState('');
  const [choices, setChoices] = useState<readonly RecordingCandidate[]>([]);
  const [preview, setPreview] = useState<StoredMusicMetadata>();
  const feedback = useRef<HTMLSpanElement>(null);
  useEffect(() => () => pending.current?.abort(), []);
  useEffect(() => {
    if (message && !busy) feedback.current?.focus();
  }, [message, busy]);

  function reset() {
    pending.current?.abort();
    form.current?.reset();
    setManual(false);
    setBusy(false);
    setChoices([]);
    setPreview(undefined);
    setMessage('');
  }

  async function changeSession() {
    if (busy || (!remembered && !accessKey.current?.reportValidity())) return;
    setBusy(true);
    const controller = new AbortController();
    pending.current = controller;
    try {
      const headers = new Headers({'X-JamHub-Session': remembered ? 'forget' : 'remember'});
      if (!remembered) headers.set('Authorization', 'Bearer ' + accessKey.current!.value);
      const response = await fetch('/api/musicbrainz', {method: 'POST', headers, redirect: 'error', signal: controller.signal});
      if (controller.signal.aborted) return;
      if (response.status !== 204) {
        setMessage(response.status === 401 ? 'Chave inválida.' : 'Não foi possível alterar o acesso. Tente novamente.');
        return;
      }
      setRemembered(!remembered);
      setMessage(remembered ? 'Acesso removido deste navegador.' : 'Acesso ativado por 30 dias neste navegador.');
    } catch {
      if (!controller.signal.aborted) setMessage('Falha de conexão. Tente novamente.');
    } finally {
      if (!controller.signal.aborted) setBusy(false);
    }
  }

  async function search(mbid?: string) {
    if (busy || !form.current?.reportValidity() || (!remembered && !accessKey.current)) return;
    if (!mbid) setChoices([]);
    const fields = new FormData(form.current);
    const title = manual ? String(fields.get('track')).trim() : song.title;
    const artist = manual ? String(fields.get('artist')).trim() : song.artist;
    if (!mbid && songKey(title, artist) !== song.id) {
      setMessage('O título e o artista precisam corresponder à ficha.');
      return;
    }
    const controller = new AbortController();
    pending.current = controller;
    setBusy(true);
    setMessage('Consultando o MusicBrainz…');
    const lookup = mbid ? {by: 'mbid', mbid} : {by: 'title-artist', title, artist};
    try {
      const headers = new Headers({'Content-Type': 'application/json'});
      if (accessKey.current) headers.set('Authorization', 'Bearer ' + accessKey.current.value);
      const response = await fetch('/api/musicbrainz', {
        method: 'POST', signal: controller.signal, redirect: 'error', headers,
        body: JSON.stringify({origin: 'independent', ...lookup}),
      });
      if (controller.signal.aborted) return;
      if (!response.ok) {
        if (response.status === 401 && remembered) {
          setRemembered(false);
          setMessage('Acesso expirado ou revogado. Informe a chave novamente.');
          return;
        }
        if (response.status === 401 && accessKey.current) accessKey.current.value = '';
        const wait = Number(response.headers.get('Retry-After'));
        setMessage(response.status === 401 ? 'Chave inválida ou acesso desativado.' :
          wait > 0 ? 'Tente novamente em ' + wait + ' s.' : 'Consulta indisponível. Tente novamente mais tarde.');
        return;
      }
      const result: RecordingIdentification | null = await response.json().catch(() => null);
      if (controller.signal.aborted) return;
      if (!result || (result.status === 'ambiguous' && !validRecordingList(result))) {
        setMessage('Resposta inválida do serviço. Nada foi salvo.');
      } else if (result.status === 'ambiguous') {
        setChoices(result.candidates);
        setMessage((result.incomplete ? 'Lista parcial. ' : '') +
          (result.candidates.length ? 'Escolha uma gravação para conferir.' : 'Nenhuma correspondência nesta lista.'));
      } else if (result.status === 'not-found') {
        setMessage('Nenhuma gravação encontrada.');
      } else {
        try {
          setPreview(reviewRecording(song, result, mbid));
          if (accessKey.current) accessKey.current.value = '';
          setMessage('Confira a gravação antes de salvar.');
        } catch {
          setMessage('Dados inválidos ou incompatíveis com a ficha. Nada foi salvo.');
        }
      }
    } catch {
      if (!controller.signal.aborted) setMessage('Falha na consulta. Confira sua conexão.');
    } finally {
      if (!controller.signal.aborted) setBusy(false);
    }
  }

  return <form className="music-facts music-lookup" ref={form} autoComplete="off" method="post"
    onSubmit={event => {event.preventDefault(); if (!preview) void search(savedId);}}>
    <div hidden={!!preview}>
      {!savedId && <>
        <p>Busque álbum, ano e duração da gravação.</p>
        {manual ? <>
          <label>Título<input name="track" required maxLength={200} readOnly={busy} /></label>
          <label>Artista<input name="artist" required maxLength={200} readOnly={busy} /></label>
        </> : <strong>{song.title} — {song.artist}</strong>}
        <p>{manual ? 'Digite os dados de uma fonte independente do Spotify.' :
          'Ao buscar, você confirma que os dados da ficha vieram de uma fonte independente do Spotify.'}</p>
        <button type="button" disabled={busy} onClick={() => {
          setManual(!manual);
          setChoices([]);
          setMessage('');
        }}>{manual ? 'Usar dados da ficha' : 'Informar outra fonte manualmente'}</button>
      </>}
      {!remembered && <label>Chave pessoal do JamHub<input ref={accessKey} type="password" autoComplete="off"
        autoCapitalize="none" spellCheck={false} required pattern="jh_[a-f0-9]{64}" title="Chave pessoal iniciada por jh_" readOnly={busy} /></label>}
      <button type="button" disabled={busy} onClick={changeSession}>
        {remembered ? 'Esquecer acesso neste dispositivo' : 'Lembrar neste dispositivo por 30 dias'}
      </button>
    </div>
    {!preview && <button className="primary" disabled={busy}>
      {savedId ? 'Atualizar dados da gravação' : manual ? 'Consultar MusicBrainz' : 'Confirmar e buscar com os dados da ficha'}
    </button>}
    <span role="status" ref={feedback} tabIndex={-1}>{message}</span>
    {!preview && choices.map(item => <button type="button" key={item.mbid} disabled={busy}
      onClick={() => void search(item.mbid)}>
      {item.title} — {item.artist} {item.version} {item.durationMs !== null && trackDuration(item.durationMs)}
      {' · '}{item.mbid.slice(0, 8)}
    </button>)}
    {preview && <>
      <strong>{preview.title} — {preview.artist} {preview.version}</strong>
      <span>{[preview.album?.title, preview.firstReleaseDate && releaseDate(preview.firstReleaseDate),
        preview.durationMs !== null ? trackDuration(preview.durationMs) : null].filter(Boolean).join(' · ')}</span>
      <a href={'https://musicbrainz.org/recording/' + preview.identifiers.recordingMbid}
        target="_blank" rel="noopener noreferrer">Conferir no MusicBrainz ↗</a>
      <button type="button" className="primary" onClick={() => {
        const confirmedAt = new Date(Math.max(Date.now(), Date.parse(preview.provenance.queriedAt))).toISOString();
        if (onSave({...preview, confirmation: {by: 'user', confirmedAt}, updatedAt: confirmedAt})) {
          reset();
          setMessage('Metadados salvos neste dispositivo.');
        } else setMessage('Não foi possível salvar. Reabra a ficha.');
      }}>Confirmar e salvar</button>
      {!!choices.length && <button type="button" onClick={() => {
        setPreview(undefined);
        setMessage('Escolha outra gravação.');
      }}>Voltar à lista</button>}
    </>}
    <button type="button" onClick={reset}>Cancelar e limpar</button>
  </form>;
}

export function AboutSong(props: SongProps) {
  const metadata = props.song.musicMetadata;
  const [open, setOpen] = useState(false);
  const [available, setAvailable] = useState(false);
  const [session, setSession] = useState(false);
  useEffect(() => {
    if (!open) return;
    const controller = new AbortController();
    fetch('/api/musicbrainz', {
      method: 'HEAD', redirect: 'error', cache: 'no-store', signal: controller.signal,
    }).then(response => {
      if (!controller.signal.aborted) {
        setSession(response.headers.get('X-JamHub-Session') === 'active');
        setAvailable(response.ok && response.headers.get('X-JamHub-Personal-Lookup') === 'enabled');
      }
    }).catch(() => {
      if (!controller.signal.aborted) setAvailable(false);
    });
    return () => controller.abort();
  }, [open]);
  return <details className="disclosure track-extras" onToggle={event => {
    setOpen(event.currentTarget.open);
    if (!event.currentTarget.open) setAvailable(false);
  }}>
    <summary>Álbum, ano e duração</summary>
    {metadata ? <div className="music-facts">
      <dl>
        {metadata.album && <div><dt>Álbum</dt><dd>{metadata.album.title}</dd></div>}
        {metadata.durationMs !== null && <div><dt>Duração</dt><dd>{trackDuration(metadata.durationMs)}</dd></div>}
        {metadata.firstReleaseDate && <div><dt>Primeiro lançamento conhecido</dt>
          <dd>{releaseDate(metadata.firstReleaseDate)}</dd></div>}
        {metadata.album?.editionDate && <div><dt>Data da edição</dt><dd>{releaseDate(metadata.album.editionDate)}</dd></div>}
        <div><dt>Fonte</dt><dd>MusicBrainz</dd></div>
        <div><dt>Licença</dt><dd>CC0 1.0</dd></div>
        <div><dt>Consulta</dt><dd><time dateTime={metadata.provenance.queriedAt}>
          {consultDate.format(new Date(metadata.provenance.queriedAt))}
        </time></dd></div>
      </dl>
      <a href={`https://musicbrainz.org/recording/${metadata.identifiers.recordingMbid}`} target="_blank" rel="noopener noreferrer">
        Ver gravação no MusicBrainz <span aria-hidden="true">↗</span>
      </a>
    </div> : <p className="muted">Sem metadados importados para esta faixa.</p>}
    {open && available && <RecordingSearch {...props} initialSession={session} />}
  </details>;
}

type Review = {
  filename: string;
  source: readonly Song[];
  plan: ReturnType<typeof reviewMetadataImport>;
};

export function MusicMetadataImport({songs, onApply}: {
  songs: readonly Song[];
  onApply: (songs: Song[], reviewed: readonly Song[]) => boolean;
}) {
  const [review, setReview] = useState<Review>();
  const [feedback, setFeedback] = useState<{text: string; error?: boolean}>();
  const [reading, setReading] = useState(false);
  const generation = useRef(0);
  const picker = useRef<HTMLInputElement>(null);
  const heading = useRef<HTMLHeadingElement>(null);
  useEffect(() => () => {generation.current++;}, []);
  useEffect(() => {if (review) heading.current?.focus();}, [review]);

  function reset() {
    generation.current++;
    setReview(undefined);
    setFeedback(undefined);
    setReading(false);
  }

  async function read(file: File) {
    reset();
    const request = generation.current;
    setReading(true);
    try {
      if (file.size > maxMetadataImportBytes) throw new Error('O arquivo de metadados excede 1 MiB.');
      const json = await file.text();
      if (generation.current === request) {
        setReview({filename: file.name, source: songs, plan: reviewMetadataImport(songs, json)});
      }
    } catch (error) {
      if (generation.current === request) setFeedback({
        text: error instanceof Error ? error.message : 'Não foi possível ler o arquivo de metadados.', error: true,
      });
    } finally {
      if (generation.current === request) setReading(false);
    }
  }

  function confirm() {
    if (!review?.plan.updated || review.source !== songs) return;
    if (onApply(review.plan.songs, review.source)) {
      const count = review.plan.updated;
      reset();
      setFeedback({text: count === 1 ? '1 faixa recebeu metadados.' : `${count} faixas receberam metadados.`});
      picker.current?.focus();
    }
  }

  return <details className="disclosure data-tools">
    <summary>Importar metadados</summary>
    <div className="data-tools-content metadata-import">
      <p className="muted metadata-coverage" role="status">Com metadados · {songs.filter(song => song.musicMetadata).length} de {songs.length} {songs.length === 1 ? 'música' : 'músicas'}</p>
      <p className="muted" id="metadata-import-help">Escolha o JSON de metadados do JamHub. Os dados ficam neste dispositivo.</p>
      <label className="file-action">
        Escolher JSON
        <input ref={picker} type="file" accept=".json,application/json" aria-label="Arquivo JSON de metadados"
          aria-describedby="metadata-import-help" onChange={event => {
            const file = event.currentTarget.files?.[0];
            event.currentTarget.value = '';
            if (file) void read(file);
          }} />
      </label>
      {reading && <p role="status">Lendo metadados…</p>}
      {feedback && <p className={feedback.error ? 'form-feedback error' : 'form-feedback'}
        role={feedback.error ? 'alert' : 'status'}>{feedback.text}</p>}
      {review && <section className="backup-review metadata-review" aria-labelledby="metadata-review-heading">
        <h3 id="metadata-review-heading" tabIndex={-1} ref={heading}>Prévia da importação</h3>
        <p className="muted">{review.filename}</p>
        <div className="metadata-review-groups">
          <ReviewGroup title="Compatíveis" items={review.plan.compatible} />
          <ReviewGroup title="Rejeitados" items={[
            ...review.plan.invalid.map(record => `Registro ${record.row} · ${record.reason}`),
            ...review.plan.unmatched.map(track => `${track} · Faixa ausente da biblioteca`),
          ]} />
          <ReviewGroup title="Conflitantes" items={review.plan.conflicts} />
        </div>
        {review.source !== songs ? <p role="alert">O repertório mudou. Escolha o arquivo novamente.</p> :
          <p>{review.plan.updated === 0 ? 'Nenhuma música será atualizada.' :
            review.plan.updated === 1 ? '1 música será atualizada.' : `${review.plan.updated} músicas serão atualizadas.`}</p>}
        <div className="controls">
          <button type="button" className="primary" onClick={confirm}
            disabled={!review.plan.updated || review.source !== songs}>Confirmar importação</button>
          <button type="button" onClick={() => {reset(); picker.current?.focus();}}>Cancelar</button>
        </div>
      </section>}
    </div>
  </details>;
}

function ReviewGroup({title, items}: {title: string; items: readonly string[]}) {
  return <div>
    <h4>{title} <span className="muted">({items.length})</span></h4>
    {items.length > 0 && <ul>{items.map((label, index) => <li key={index}>{label}</li>)}</ul>}
  </div>;
}
