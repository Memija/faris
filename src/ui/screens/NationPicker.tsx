import { formatMoney, formatPeople } from '../../core/format';
import { GOVERNMENTS } from '../../data/governments';
import { choosePlayer } from '../../engine/commands';
import { gameStore } from '../../engine/store';
import { scenarioOf } from '../../engine/queries';
import { Button } from '../components/Button';
import { Card, Muted, NationBadge, Row, Section } from '../components/Layout';
import { Panel } from '../components/Panel';
import { Stat } from '../components/Stat';
import { useGame, useUi } from '../hooks/useStore';
import { NationList } from '../panels/NationList';
import { flyTo, uiStore } from '../uiStore';
import s from './hud.module.css';

/** Shown until the player picks a nation: click the map or the list. */
export function NationPicker() {
  const selected = useUi((u) => u.selectedNation);
  const info = useGame((state) => {
    if (state.player) return null;
    const n = selected ? state.nations[selected] : undefined;
    return {
      scenario: scenarioOf(state),
      nation: n?.alive ? n : null,
      capital: n?.capitalCity != null ? state.cities[n.capitalCity].tile : null,
      atWar: n ? [...state.wars].filter((k) => k.split('|').includes(n.tag)).length : 0,
    };
  });
  if (!info) return null;
  const select = (tag: string) => {
    uiStore.set({ selectedNation: tag });
    const st = gameStore.state;
    const cap = st?.nations[tag]?.capitalCity;
    if (st && cap != null) flyTo(st.cities[cap].tile);
  };
  const play = () => {
    if (!info.nation) return;
    gameStore.run(choosePlayer, info.nation.tag);
    uiStore.set({ selectedProvince: null, tab: null });
    if (info.capital !== null) flyTo(info.capital);
  };
  return (
    <div className={s.picker}>
      <Panel title={`${info.scenario.icon} ${info.scenario.name} — ${info.scenario.subtitle}`}>
        <span className={s.bigTitle}>Choose your nation</span>
        <Muted>Click any country on the map, or pick one from the list. Every nation is playable.</Muted>
        {info.nation && (
          <Card title={<Row><NationBadge color={info.nation.color} /> <span style={{ flex: 1 }}>{info.nation.name}</span></Row>}>
            <Stat label="Government" value={`${GOVERNMENTS[info.nation.government].icon} ${GOVERNMENTS[info.nation.government].name}`} />
            <Stat label="GDP" value={formatMoney(info.nation.stats.gdp)} />
            <Stat label="Population" value={formatPeople(info.nation.stats.population)} />
            <Stat label="Provinces / Cities" value={`${info.nation.stats.provinces} / ${info.nation.stats.cities}`} />
            <Stat label="Military units" value={info.nation.stats.unitCount} />
            {info.nation.alliance && <Stat label="Alliance" value={info.nation.alliance} />}
            {info.nation.nukes > 0 && <Stat label="☢️ Warheads" value={info.nation.nukes} />}
            {info.atWar > 0 && <Stat label="At war with" value={`${info.atWar} nations`} tone="bad" />}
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
