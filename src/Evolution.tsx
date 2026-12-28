import {useEffect, useRef, useState} from 'react';
import type {Song} from './domain';
import {loadGoal, parseGoal, saveGoal} from './weeklyGoal';
import {eventKey, practiceSummary, shiftDay, type PracticeEvent} from './practice';
import trackIcon from './assets/ui/track.svg';
import './evolution.css';

const monthFormat = new Intl.DateTimeFormat('pt-BR', {month: 'long', year: 'numeric', timeZone: 'UTC'});
const dateFormat = new Intl.DateTimeFormat('pt-BR', {dateStyle: 'long', timeZone: 'UTC'});
const weekdays = ['Seg', 'Ter', 'Qua', 'Qui', 'Sex', 'Sáb', 'Dom'];
const pageSize = 10;

function calendarDate(day: string) {
  return new Date(`${day}T00:00:00.000Z`);
}

function WeeklyGoal({count}: {count: number}) {
  const [{goal, error}, setState] = useState(() => loadGoal());
  const [draft, setDraft] = useState(String(goal ?? ''));

  function update(next: number | null) {
    if (!saveGoal(next)) {
      setState({goal, error: 'Não foi possível salvar a alteração neste navegador.'});
      return;
    }
    setState({goal: next, error: ''});
    setDraft(String(next ?? ''));
  }

  return <section className="evolution-panel evolution-goal" aria-labelledby="weekly-goal">
    <h2 id="weekly-goal">Meta semanal</h2>
    <span>Músicas distintas praticadas de segunda a domingo</span>
    <strong role="status">{goal === null ? 'Sem meta definida' :
      `${count} de ${goal} · ${count >= goal ? 'Meta atingida!' : 'Em andamento'}`}</strong>
    {goal !== null && <progress aria-label="Progresso da meta semanal" value={Math.min(count, goal)} max={goal} />}
    <form onSubmit={event => {
      event.preventDefault();
      const next = parseGoal(draft);
      if (next === null) setState({goal, error: 'Informe um número inteiro positivo.'});
      else update(next);
    }}>
      <label htmlFor="weekly-target">Músicas por semana</label>
      <input id="weekly-target" type="text" inputMode="numeric" required value={draft}
        onChange={event => setDraft(event.target.value)} />
      <button type="submit">{goal === null ? 'Definir meta' : 'Salvar meta'}</button>
      {goal !== null && <button type="button" onClick={() => update(null)}>Desativar</button>}
    </form>
    {error && <span role="alert">{error}</span>}
  </section>;
}

export default function Evolution({songs, events, today}: {songs: Song[]; events: PracticeEvent[]; today: string}) {
  const [period, setPeriod] = useState<'week' | 'month'>('week');
  const [historyLimit, setHistoryLimit] = useState(pageSize);
  const firstNewActivity = useRef<HTMLLIElement>(null);
  useEffect(() => {
    if (historyLimit > pageSize) firstNewActivity.current?.focus();
  }, [historyLimit]);

  const summary = practiceSummary(events, today, period);
  const byId = new Map(songs.map(song => [song.id, song]));
  const ranked = songs.flatMap(song => {
    const count = summary.ranking.get(song.id);
    return count === undefined ? [] : [{song, count}];
  }).sort((a, b) => b.count - a.count ||
    a.song.title.localeCompare(b.song.title, 'pt-BR') || a.song.artist.localeCompare(b.song.artist, 'pt-BR')).slice(0, 5);
  const highestCount = ranked[0]?.count ?? 1;
  const history = [...events].sort((a, b) => b.recordedAt.localeCompare(a.recordedAt));
  const month = today.slice(0, 7);
  const first = `${month}-01`;
  const calendarStart = (calendarDate(first).getUTCDay() + 6) % 7;
  const days: string[] = [];
  for (let day = first; day.startsWith(month); day = shiftDay(day, 1)) days.push(day);

  return <div className="evolution-view">
    <section className="evolution-panel evolution-overview" aria-labelledby="evolution-summary">
      <div className="evolution-summary-header">
        <h2 id="evolution-summary">Resumo da prática</h2>
        <div className="evolution-period" role="group" aria-label="Período do resumo">
          <button aria-pressed={period === 'week'} onClick={() => setPeriod('week')}>Esta semana</button>
          <button aria-pressed={period === 'month'} onClick={() => setPeriod('month')}>Este mês</button>
        </div>
      </div>
      <dl className="evolution-metrics">
        <div className="evolution-metric-primary"><dt>Práticas no período</dt><dd>{summary.total}</dd></div>
        <div className="evolution-metric-primary"><dt>Sequência atual</dt><dd>{summary.current} <span>{summary.current === 1 ? 'dia' : 'dias'}</span></dd></div>
        <div><dt>Dias ativos no período</dt><dd>{summary.activeDays}</dd></div>
        <div><dt>Maior sequência</dt><dd>{summary.longest} <span>{summary.longest === 1 ? 'dia' : 'dias'}</span></dd></div>
        <div><dt>Músicas dominadas</dt><dd>{songs.filter(song => song.status === 'Dominada').length}</dd></div>
      </dl>
      {history.length === 0 && <p className="evolution-empty">Marque <strong>Toquei hoje</strong> em uma música para começar seu histórico.</p>}
    </section>
    <WeeklyGoal count={(period === 'week' ? summary : practiceSummary(events, today, 'week')).ranking.size} />
    <section className="evolution-panel evolution-calendar" aria-labelledby="evolution-calendar">
      <div className="evolution-calendar-heading">
        <h2 id="evolution-calendar">Calendário de prática</h2>
        <p>{monthFormat.format(calendarDate(first))}</p>
      </div>
      <div className="practice-calendar" aria-hidden="true">{weekdays.map(day => <span key={day}>{day}</span>)}</div>
      <ol className="practice-calendar practice-days" role="list" aria-label="Práticas por dia">
        {days.map((day, index) => {
          const count = summary.counts.get(day) ?? 0;
          return <li key={day} className={count > 1 ? 'practice-day active intense' : count ? 'practice-day active' : 'practice-day'}
            style={index ? undefined : {gridColumnStart: calendarStart + 1}} aria-current={day === today ? 'date' : undefined}>
            <span className="sr-only">{`${dateFormat.format(calendarDate(day))}, ${count} ${count === 1 ? 'prática' : 'práticas'}`}</span>
            <span aria-hidden="true">{index + 1}</span>
            {count > 0 && <strong aria-hidden="true">{count}</strong>}
          </li>;
        })}
      </ol>
    </section>
    {history.length > 0 && <section className="evolution-panel" aria-labelledby="evolution-ranking">
      <h2 id="evolution-ranking">Mais praticadas no período</h2>
      {ranked.length ? <ol className="evolution-list evolution-ranking-list" role="list">
        {ranked.map(({song, count}) => <li key={song.id}>
          <div className="evolution-rank-track"><strong>{song.title}</strong><span>{song.artist}</span></div>
          <span className="evolution-rank-count">{count} {count === 1 ? 'dia' : 'dias'}</span>
          <div className="evolution-rank-bar" aria-hidden="true"><span style={{inlineSize: `${count / highestCount * 100}%`}} /></div>
        </li>)}
      </ol> : <p className="evolution-empty">Nenhuma faixa praticada neste período.</p>}
    </section>}
    {history.length > 0 && <section className="evolution-panel evolution-history" aria-labelledby="evolution-history">
      <h2 id="evolution-history">Histórico recente</h2>
      <ol className="evolution-list evolution-history-list" role="list">{history.slice(0, historyLimit).map((event, index) => {
        const song = byId.get(event.songId);
        const newlyShown = historyLimit > pageSize && index === historyLimit - pageSize;
        return <li key={eventKey(event)} ref={newlyShown ? firstNewActivity : undefined} tabIndex={newlyShown ? -1 : undefined}>
          <span className="evolution-history-art" aria-hidden="true"><img src={trackIcon} alt="" /></span>
          <div className="evolution-history-track"><strong>{song?.title}</strong><span>{song?.artist}</span></div>
          <div className="evolution-history-event">
            <span>{event.kind === 'practice' ? 'Prática registrada' : `${event.from} → ${event.to}`}</span>
            <time dateTime={event.localDate}>{dateFormat.format(calendarDate(event.localDate))}</time>
          </div>
        </li>;
      })}</ol>
      {history.length > historyLimit && <button className="evolution-history-more" onClick={() => setHistoryLimit(limit => limit + pageSize)}>Mostrar mais atividades</button>}
    </section>}
  </div>;
}
