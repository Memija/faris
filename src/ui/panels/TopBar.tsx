import { formatDate, formatMoney, formatPeople, formatSigned } from '../../core/format';
import { tileLat } from '../../core/grid';
import { DIFFICULTIES } from '../../data/difficulty';
import { GOVERNMENTS } from '../../data/governments';
import { TECH_BY_ID } from '../../data/technologies';
import { gameStore } from '../../engine/store';
import { capitalOf, currentDate } from '../../engine/queries';
import { netBudget } from '../../engine/systems/economy';
import { researchCost } from '../../engine/systems/research';
import { monthOf, seasonAt } from '../../engine/systems/seasons';
import { NationBadge } from '../components/Layout';
import { useGame, useSpeed, usePlayer } from '../hooks/useStore';
import { uiStore } from '../uiStore';
import s from './TopBar.module.css';

const SEASON_ICONS = { Winter: '❄️', Spring: '🌱', Summer: '☀️', Autumn: '🍂' } as const;
const SPEEDS = [1, 2, 3, 4, 5];

function TopStat({ icon, value, sub, tone, title }: { icon: string; value: string; sub?: string; tone?: 'good' | 'bad'; title: string }) {
  return (
    <div className={s.stat} title={title}>
      <span className={s.icon}>{icon}</span>
      <span className={s.values}>
        <span className={s.value}>{value}</span>
        {sub && <span className={`${s.sub} ${tone ? s[tone] : ''}`}>{sub}</span>}
      </span>
    </div>
  );
}

export function TopBar({ onExit }: { onExit: () => void }) {
  const player = usePlayer();
  const speed = useSpeed();
  const info = useGame((state) => {
    const date = currentDate(state);
    const capital = player ? capitalOf(state, player) : undefined;
    const lat = capital ? tileLat(capital.tile) : 45;
    const research = player?.researching ? TECH_BY_ID[player.researching] : null;
    return {
      date: formatDate(date),
      season: seasonAt(monthOf(state), lat),
      difficulty: DIFFICULTIES[state.difficulty],
      research: research ? { name: research.name, pct: (player!.researchProgress / researchCost(state, research)) * 100 } : null,
    };
  });
  if (!info) return null;

  return (
    <header className={s.bar}>
      {player ? (
        <div className={s.nation}>
          <NationBadge color={player.color} />
          <div className={s.nationText}>
            <span className={s.nationName}>{player.name}</span>
            <span className={s.gov}>
              {GOVERNMENTS[player.government].icon} {GOVERNMENTS[player.government].name} · {info.difficulty.icon} {info.difficulty.name}
            </span>
          </div>
        </div>
      ) : (
        <div className={s.nation}>
          <span className={s.nationName}>Choose a nation</span>
        </div>
      )}
      {player && (
        <div className={s.stats}>
          <TopStat icon="💰" title="Treasury (net budget per year)" value={formatMoney(player.money)} sub={`${formatSigned(netBudget(player), 1)}B/yr`} tone={netBudget(player) >= 0 ? 'good' : 'bad'} />
          <TopStat icon="📈" title="GDP (yearly growth)" value={formatMoney(player.stats.gdp)} sub={`${formatSigned(player.stats.gdpGrowth)}%`} tone={player.stats.gdpGrowth >= 0 ? 'good' : 'bad'} />
          <TopStat icon="👑" title="Political Power (justify war: 50 PP · declare war: 25 PP)" value={`${Math.floor(player.politicalPower)} PP`} sub={`+${player.stats.politicalPowerPerDay.toFixed(1)}/d`} tone="good" />
          <TopStat icon="🪖" title="Manpower / cap" value={formatPeople(player.manpower)} sub={`/ ${formatPeople(player.stats.manpowerCap)}`} />
          <TopStat icon="⚖️" title="Stability (target)" value={`${player.stability.toFixed(0)}%`} sub={`→ ${player.stats.stabilityTarget.toFixed(0)}%`} tone={player.stability < 35 ? 'bad' : player.stability > 60 ? 'good' : undefined} />
          <TopStat icon="🔬" title="Research" value={info.research ? `${info.research.pct.toFixed(0)}%` : 'Idle'} sub={info.research?.name ?? 'Pick a tech'} tone={info.research ? undefined : 'bad'} />
          {player.nukes > 0 && <TopStat icon="☢️" title="Nuclear warheads" value={String(player.nukes)} />}
        </div>
      )}
      <div className={s.right}>
        <div className={s.date}>
          {SEASON_ICONS[info.season]} {info.date}
        </div>
        <div className={s.speeds}>
          <button className={`${s.speedBtn} ${speed === 0 ? s.paused : ''}`} onClick={() => gameStore.togglePause()} title="Pause (Space)">
            {speed === 0 ? '▶' : '⏸'}
          </button>
          {SPEEDS.map((v) => (
            <button key={v} className={`${s.speedBtn} ${speed === v ? s.activeSpeed : ''}`} onClick={() => gameStore.setSpeed(v)} title={`Speed ${v}`}>
              {v}
            </button>
          ))}
        </div>
        <button className={s.speedBtn} onClick={() => uiStore.set({ showHelp: true })} title="Help">
          ?
        </button>
        <button className={s.speedBtn} onClick={onExit} title="Main menu">
          ☰
        </button>
      </div>
    </header>
  );
}
