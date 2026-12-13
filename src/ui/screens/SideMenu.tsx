import type { ReactNode } from 'react';
import { DiplomacyPanel } from '../panels/DiplomacyPanel';
import { EconomyPanel } from '../panels/EconomyPanel';
import { MilitaryPanel } from '../panels/MilitaryPanel';
import { PoliticsPanel } from '../panels/PoliticsPanel';
import { ResearchPanel } from '../panels/ResearchPanel';
import { Panel } from '../components/Panel';
import { useGame, usePlayer, useUi } from '../hooks/useStore';
import { uiStore, type TabId } from '../uiStore';
import s from './hud.module.css';

const TABS: { id: TabId; icon: string; title: string; Component: () => ReactNode }[] = [
  { id: 'economy', icon: '💰', title: 'Economy', Component: EconomyPanel },
  { id: 'politics', icon: '🏛️', title: 'Politics & Stability', Component: PoliticsPanel },
  { id: 'military', icon: '🎖️', title: 'Military & Nukes', Component: MilitaryPanel },
  { id: 'research', icon: '🔬', title: 'Research', Component: ResearchPanel },
  { id: 'diplomacy', icon: '🤝', title: 'Diplomacy', Component: DiplomacyPanel },
];

/** Left vertical tab bar plus the open tab's panel. */
export function SideMenu() {
  const tab = useUi((u) => u.tab);
  const player = usePlayer();
  const hasDisaster = useGame((state) => !!player && state.disasters.some((d) => d.nationTag === player.tag && !d.relieved));
  if (!player) return null;
  const active = TABS.find((t) => t.id === tab);
  const alerts: Partial<Record<TabId, boolean>> = {
    research: !player.researching,
    politics: player.stability < 35 || !!hasDisaster,
  };
  return (
    <>
      <nav className={s.sideMenu}>
        {TABS.map((t) => (
          <button key={t.id} className={`${s.sideBtn} ${tab === t.id ? s.sideBtnActive : ''}`} title={t.title} onClick={() => uiStore.set({ tab: tab === t.id ? null : t.id })}>
            {t.icon}
            {alerts[t.id] && <span className={s.dot} />}
          </button>
        ))}
      </nav>
      {active && (
        <div className={s.leftPanel}>
          <Panel title={active.title} icon={<span>{active.icon}</span>} onClose={() => uiStore.set({ tab: null })} className={s.fill}>
            <active.Component />
          </Panel>
        </div>
      )}
    </>
  );
}
