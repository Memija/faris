import { formatDate } from '../../core/format';
import { isRelevantToPlayer } from '../../engine/events';
import { Panel } from '../components/Panel';
import { useGame } from '../hooks/useStore';
import { flyTo } from '../uiStore';
import s from './hud.module.css';

const MAX_SHOWN = 60;

export function EventLog() {
  const events = useGame((state) =>
    state.events
      .filter((e) => isRelevantToPlayer(state, e.tags, e.kind))
      .slice(-MAX_SHOWN)
      .reverse()
      .map((e) => ({ ...e, date: formatDate(new Date(state.startTime + e.day * 86400000)) })),
  );
  return (
    <div className={s.eventLog}>
      <Panel title="📰 World News" className={s.fill}>
        {events?.length === 0 && <span className={s.eventDate}>Nothing has happened yet…</span>}
        {events?.map((e) => (
          <button key={e.id} className={`${s.event} ${e.tile !== undefined ? s.clickable : ''}`} onClick={() => e.tile !== undefined && flyTo(e.tile)}>
            <span className={s.eventDate}>{e.date}</span>
            <span className={s[e.kind]}>{e.text}</span>
          </button>
        ))}
      </Panel>
    </div>
  );
}
