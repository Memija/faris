import { useState } from 'react';
import { formatMoney } from '../../core/format';
import { atWar, areAllied } from '../../engine/relations';
import { NationBadge } from '../components/Layout';
import { useGame } from '../hooks/useStore';
import s from './NationList.module.css';

interface NationListProps {
  selected: string | null;
  onSelect: (tag: string) => void;
  /** Max rows to render. */
  limit?: number;
}

/** Searchable list of living nations sorted by GDP (shared by picker and diplomacy). */
export function NationList({ selected, onSelect, limit = 60 }: NationListProps) {
  const [query, setQuery] = useState('');
  const rows = useGame((state) =>
    Object.values(state.nations)
      .filter((n) => n.alive && n.name.toLowerCase().includes(query.toLowerCase()))
      .sort((a, b) => b.stats.gdp - a.stats.gdp)
      .slice(0, limit)
      .map((n) => ({
        tag: n.tag,
        name: n.name,
        color: n.color,
        gdp: n.stats.gdp,
        status: state.player && state.player !== n.tag ? (atWar(state, state.player, n.tag) ? '⚔️' : areAllied(state, state.player, n.tag) ? '🤝' : '') : '',
      })),
  );
  return (
    <div className={s.wrap}>
      <input className={s.search} placeholder="Search nations…" value={query} onChange={(e) => setQuery(e.target.value)} />
      <div className={s.list}>
        {rows?.map((r) => (
          <button key={r.tag} className={`${s.row} ${selected === r.tag ? s.selected : ''}`} onClick={() => onSelect(r.tag)}>
            <NationBadge color={r.color} />
            <span className={s.name}>{r.name}</span>
            <span>{r.status}</span>
            <span className={s.gdp}>{formatMoney(r.gdp)}</span>
          </button>
        ))}
      </div>
    </div>
  );
}
