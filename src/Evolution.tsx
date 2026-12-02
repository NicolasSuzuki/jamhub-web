import {useState} from 'react';
import type {Song} from './domain';
import {eventKey, practiceSummary, shiftDay, type PracticeEvent} from './practice';

const monthFormat = new Intl.DateTimeFormat('pt-BR', {month: 'long', year: 'numeric', timeZone: 'UTC'});
const dateFormat = new Intl.DateTimeFormat('pt-BR', {dateStyle: 'long', timeZone: 'UTC'});
const weekdays = ['Seg', 'Ter', 'Qua', 'Qui', 'Sex', 'Sáb', 'Dom'];
const pageSize = 10;

function calendarDate(day: string) {
  return new Date(`${day}T00:00:00.000Z`);
}

export default function Evolution({songs, events, today}: {songs: Song[]; events: PracticeEvent[]; today: string}) {
  const [period, setPeriod] = useState<'week' | 'month'>('week');
  const [historyLimit, setHistoryLimit] = useState(pageSize);
  const summary = practiceSummary(events, today, period);
  const byId = new Map(songs.map(song => [song.id, song]));
  const ranked = songs.filter(song => summary.ranking.has(song.id)).sort((a, b) =>
    (summary.ranking.get(b.id) ?? 0) - (summary.ranking.get(a.id) ?? 0) ||
    a.title.localeCompare(b.title, 'pt-BR') || a.artist.localeCompare(b.artist, 'pt-BR')).slice(0, 5);
  const history = [...events].sort((a, b) => b.recordedAt.localeCompare(a.recordedAt));
  const month = today.slice(0, 7);
  const first = `${month}-01`;
  const calendarStart = (calendarDate(first).getUTCDay() + 6) % 7;
  const days: string[] = [];
  for (let day = first; day.startsWith(month); day = shiftDay(day, 1)) days.push(day);

  return <>
    <section className="panel evolution-panel" aria-labelledby="evolution-summary">
      <h2 id="evolution-summary">Resumo da prática</h2>
      <div className="library-scopes" role="group" aria-label="Período do resumo">
        <button aria-pressed={period === 'week'} onClick={() => setPeriod('week')}>Esta semana</button>
        <button aria-pressed={period === 'month'} onClick={() => setPeriod('month')}>Este mês</button>
      </div>
      {!events.length && <p>Marque <strong>Toquei hoje</strong> em uma música para começar seu histórico.</p>}
      <dl className="evolution-metrics">
        <div><dt>Práticas no período</dt><dd>{summary.total}</dd></div>
        <div><dt>Dias ativos no período</dt><dd>{summary.activeDays}</dd></div>
        <div><dt>Sequência atual em dias</dt><dd>{summary.current}</dd></div>
        <div><dt>Maior sequência em dias</dt><dd>{summary.longest}</dd></div>
        <div><dt>Músicas dominadas</dt><dd>{songs.filter(song => song.status === 'Dominada').length}</dd></div>
      </dl>
    </section>
    <section className="panel evolution-panel" aria-labelledby="evolution-calendar">
      <h2 id="evolution-calendar">Calendário de prática</h2>
      <p>{monthFormat.format(calendarDate(first))}</p>
      <div className="practice-calendar" aria-hidden="true">{weekdays.map(day => <span key={day}>{day}</span>)}</div>
      <ol className="practice-calendar practice-days" aria-label="Práticas por dia">
        {days.map((day, index) => {
          const count = summary.counts.get(day) ?? 0;
          return <li key={day} className={count ? 'practice-day active' : 'practice-day'}
            style={index ? undefined : {gridColumnStart: calendarStart + 1}} aria-current={day === today ? 'date' : undefined}>
            <span className="sr-only">{dateFormat.format(calendarDate(day))}, {count} {count === 1 ? 'prática' : 'práticas'}</span>
            <span aria-hidden="true">{index + 1}</span>
            {count > 0 && <strong aria-hidden="true">{count}</strong>}
          </li>;
        })}
      </ol>
    </section>
    <section className="panel evolution-panel" aria-labelledby="evolution-ranking">
      <h2 id="evolution-ranking">Mais praticadas no período</h2>
      {ranked.length ? <ol className="evolution-list">{ranked.map(song => {
        const count = summary.ranking.get(song.id);
        return <li key={song.id}><strong>{song.title}</strong><span>{song.artist} · {count} {count === 1 ? 'dia' : 'dias'}</span></li>;
      })}</ol> : <p>Nenhuma faixa praticada neste período.</p>}
    </section>
    <section className="panel evolution-panel" aria-labelledby="evolution-history">
      <h2 id="evolution-history">Histórico recente</h2>
      {history.length ? <ol className="evolution-list">{history.slice(0, historyLimit).map(event => {
        const song = byId.get(event.songId);
        return <li key={eventKey(event)}>
          <strong>{song?.title} · {song?.artist}</strong>
          <span><time dateTime={event.localDate}>{dateFormat.format(calendarDate(event.localDate))}</time>
            {' · '}{event.kind === 'practice' ? 'Prática registrada' : `${event.from} → ${event.to}`}</span>
        </li>;
      })}</ol> : <p>Nenhuma atividade registrada.</p>}
      {history.length > historyLimit && <button onClick={() => setHistoryLimit(limit => limit + pageSize)}>Mostrar mais atividades</button>}
    </section>
  </>;
}
