import { useState } from 'react';
import { formatMoney, formatPeople } from '../../core/format';
import { DIFFICULTIES } from '../../data/difficulty';
import { GOVERNMENTS, MAIN_PARTIES } from '../../data/governments';
import type { GovernmentId } from '../../data/types';
import { choosePlayer } from '../../engine/commands';
import { scenarioOf } from '../../engine/queries';
import { gameStore } from '../../engine/store';
import { Button } from '../components/Button';
import { Card, Muted, NationBadge, Row, Section, Tabs } from '../components/Layout';
import { Panel } from '../components/Panel';
import { Stat } from '../components/Stat';
import { useGame, useUi } from '../hooks/useStore';
import { NationList } from '../panels/NationList';
import { flyTo, uiStore } from '../uiStore';
import s from './hud.module.css';

/** Shown until the player picks a nation & optional starting political party. */
export function NationPicker() {
  const selected = useUi((u) => u.selectedNation);
  const [party, setParty] = useState<GovernmentId | null>(null);
  const info = useGame((state) => {
    if (state.player) return null;
    const n = selected ? state.nations[selected] : undefined;
    return {
      scenario: scenarioOf(state),
      difficulty: DIFFICULTIES[state.difficulty],
      nation: n?.alive ? n : null,
      capital: n?.capitalCity != null ? state.cities[n.capitalCity].tile : null,
      atWar: n ? [...state.wars].filter((k) => k.split('|').includes(n.tag)).length : 0,
    };
  });
  if (!info) return null;
  const select = (tag: string) => {
    uiStore.set({ selectedNation: tag });
    setParty(null);
    const st = gameStore.state;
    const cap = st?.nations[tag]?.capitalCity;
    if (st && cap != null) flyTo(st.cities[cap].tile);
  };
  const play = () => {
    if (!info.nation) return;
    gameStore.run(choosePlayer, info.nation.tag, party ?? undefined);
    uiStore.set({ selectedProvince: null, tab: null });
    if (info.capital !== null) flyTo(info.capital);
  };
  const chosenGov = party ?? info.nation?.government;

  return (
    <div className={s.picker}>
      <Panel title={`${info.scenario.icon} ${info.scenario.name} · ${info.difficulty.icon} ${info.difficulty.name}`}>
        <span className={s.bigTitle}>Choose your nation</span>
        <Muted>Click any country on the map or pick one below. Choose your starting political party too.</Muted>
        {info.nation && (
          <Card title={<Row><NationBadge color={info.nation.color} /> <span style={{ flex: 1 }}>{info.nation.name}</span></Row>}>
            <Stat label="Government" value={`${GOVERNMENTS[chosenGov!].icon} ${GOVERNMENTS[chosenGov!].name}`} />
            <Stat label="GDP" value={formatMoney(info.nation.stats.gdp)} />
            <Stat label="Population" value={formatPeople(info.nation.stats.population)} />
            <Stat label="Provinces / Cities" value={`${info.nation.stats.provinces} / ${info.nation.stats.cities}`} />
            <Stat label="Military units" value={info.nation.stats.unitCount} />
            {info.nation.alliance && <Stat label="Alliance" value={info.nation.alliance} />}
            {info.nation.nukes > 0 && <Stat label="☢️ Warheads" value={info.nation.nukes} />}
            {info.atWar > 0 && <Stat label="At war with" value={`${info.atWar} nations`} tone="bad" />}
            <Section title="Starting Political Party">
              <Tabs>
                <Button size="small" active={party === null} onClick={() => setParty(null)}>
                  Historical
                </Button>
                {MAIN_PARTIES.map((p) => (
                  <Button key={p.id} size="small" active={party === p.id} title={p.tagline} onClick={() => setParty(p.id)}>
                    {GOVERNMENTS[p.id].icon} {p.partyName.replace(' Party', '')}
                  </Button>
                ))}
              </Tabs>
            </Section>
            <Button variant="primary" block onClick={play}>
              ▶ Play as {info.nation.name}
            </Button>
          </Card>
        )}
        <Section title="All nations">
          <NationList selected={selected} onSelect={select} limit={250} />
        </Section>
      </Panel>
    </div>
  );
}
