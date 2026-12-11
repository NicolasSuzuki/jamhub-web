import {useEffect, useRef, useState} from 'react';
import type {Song} from './domain';
import {maxMetadataImportBytes, reviewMetadataImport} from './music-metadata-import';
import type {StoredMusicMetadata} from './music-metadata';

const consultDate = new Intl.DateTimeFormat('pt-BR', {dateStyle: 'medium', timeZone: 'UTC'});

function releaseDate(date: string) {
  return date.split('-').reverse().join('/');
}

function trackDuration(ms: number) {
  const seconds = Math.floor(ms / 1000);
  return `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, '0')}`;
}

export function AboutSong({metadata}: {metadata?: StoredMusicMetadata}) {
  return <details className="disclosure track-extras">
    <summary>Sobre a música</summary>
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
          <p>{review.plan.updated} {review.plan.updated === 1 ? 'faixa será atualizada' : 'faixas serão atualizadas'}.</p>}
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
