import { formatMoney, formatPeople } from '../../core/format';
import { BALANCE } from '../../data/balance';
import { GOVERNMENTS } from '../../data/governments';
import { declareWarOn, improveRelations, justifyWar, offerPeace, requestAlliance } from '../../engine/commands';
import { areAllied, atWar, enemiesOf, opinionOf } from '../../engine/relations';
import { gameStore } from '../../engine/store';
import { acceptsPeace, hasWarJustification, isJustified, PEACE_TERM_LABELS } from '../../engine/systems/diplomacy';
import { isFullyOccupied, warScore } from '../../engine/systems/territory';
import type { PeaceTerm } from '../../engine/types';
import { Button } from '../components/Button';
import { Card, Muted, NationBadge, Row, Section } from '../components/Layout';
import { Stat } from '../components/Stat';
import { toneFor } from '../tone';
import { useGame, usePlayer, useUi } from '../hooks/useStore';
import { flyTo, uiStore } from '../uiStore';
import { NationList } from './NationList';

const TERMS: PeaceTerm[] = ['white_peace', 'take_occupied', 'puppet', 'annex'];

export function DiplomacyPanel() {
  const player = usePlayer();
  const target = useUi((u) => u.selectedNation);
  const info = useGame((state) => {
    if (!player || !target || target === player.tag || !state.nations[target]?.alive) return null;
    const n = state.nations[target];
    const war = atWar(state, player.tag, target);
    return {
      n,
      war,
      allied: areAllied(state, player.tag, target),
      opinion: opinionOf(state, target, player.tag),
      hasWarGoal: hasWarJustification(state, player.tag, target),
      justified: isJustified(state, player.tag, target),
      score: war ? warScore(state, player.tag, target) : 0,
      fullyOccupied: war && isFullyOccupied(state, target),
      accepts: Object.fromEntries(
        TERMS.map((term) => [term, war && acceptsPeace(state, { id: 0, from: player.tag, to: target, winner: term === 'white_peace' ? null : player.tag, term, day: state.day })]),
      ) as Record<PeaceTerm, boolean>,
      capital: n.capitalCity !== null ? state.cities[n.capitalCity].tile : null,
    };
  });
  const wars = useGame((state) => (player ? enemiesOf(state, player.tag).map((t) => state.nations[t]) : []));
  if (!player) return null;

  return (
    <>
      {wars && wars.length > 0 && (
        <Section title="⚔️ At war with">
          {wars.map((w) => (
            <Button key={w.tag} size="small" onClick={() => uiStore.set({ selectedNation: w.tag })}>
              <NationBadge color={w.color} /> {w.name}
            </Button>
          ))}
        </Section>
      )}
      <Section title="Nations">
        <NationList selected={target} onSelect={(tag) => uiStore.set({ selectedNation: tag })} />
      </Section>
      {info && (
        <Section title="Relations">
          <Card title={<Row><NationBadge color={info.n.color} /><span style={{ flex: 1 }}>{info.n.name}</span>{info.capital !== null && <Button size="small" onClick={() => flyTo(info.capital!)}>📍</Button>}</Row>}>
            <Stat label="Government" value={`${GOVERNMENTS[info.n.government].icon} ${GOVERNMENTS[info.n.government].name}`} />
            <Stat label="GDP" value={formatMoney(info.n.stats.gdp)} />
            <Stat label="Population" value={formatPeople(info.n.stats.population)} />
            <Stat label="Stability" value={`${info.n.stability.toFixed(0)}%`} tone={toneFor(info.n.stability, 60, 35)} />
            <Stat label="Military units" value={info.n.stats.unitCount} />
            <Stat label="Alliance" value={info.n.alliance ?? (info.n.overlord ? `Puppet of ${gameStore.state?.nations[info.n.overlord]?.name}` : 'None')} />
            <Stat label="Opinion of you" value={info.opinion.toFixed(0)} tone={toneFor(info.opinion, 30, -30)} />
            {info.n.nukes > 0 && <Stat label="☢️ Nuclear warheads" value={info.n.nukes} tone="bad" />}
          </Card>
          {info.war ? (
            <Card title="🕊️ Peace Negotiations">
              <Stat label="War score" value={`${info.score > 0 ? '+' : ''}${info.score}`} tone={toneFor(info.score, 20, -20)} />
              {info.fullyOccupied && <Muted>🏳️ They are fully occupied – they must accept any terms!</Muted>}
              {TERMS.map((term) => (
                <Button key={term} size="small" variant={info.accepts[term] ? 'primary' : 'default'} onClick={() => gameStore.run(offerPeace, info.n.tag, term)}>
                  {PEACE_TERM_LABELS[term]} {info.accepts[term] ? '✔ will accept' : '✖ refuses'}
                </Button>
              ))}
            </Card>
          ) : (
            <Card title="Actions">
              <Button size="small" onClick={() => gameStore.run(improveRelations, info.n.tag)}>🤝 Improve relations (+15)</Button>
              <Button size="small" disabled={info.allied} onClick={() => gameStore.run(requestAlliance, info.n.tag)}>📜 Propose alliance (needs opinion ≥ 40)</Button>
              <Button
                size="small"
                variant={info.hasWarGoal ? 'primary' : 'default'}
                disabled={info.hasWarGoal || player.politicalPower < BALANCE.justifyWarCost}
                onClick={() => gameStore.run(justifyWar, info.n.tag)}
              >
                {info.hasWarGoal ? '✅ War Goal Justified (0 stability loss)' : `📜 Justify War Goal (${BALANCE.justifyWarCost} PP)`}
              </Button>
              <Button
                size="small"
                variant="danger"
                disabled={player.politicalPower < BALANCE.declareWarCost}
                onClick={() => gameStore.run(declareWarOn, info.n.tag)}
              >
                ⚔️ Declare War ({BALANCE.declareWarCost} PP) {info.justified ? '· justified' : `· -${GOVERNMENTS[player.government].warDeclarationPenalty} stability`}
              </Button>
              {info.n.alliance && <Muted>⚠️ All members of the {info.n.alliance} will defend them.</Muted>}
            </Card>
          )}
        </Section>
      )}
      {!info && <Muted>Select a nation from the list or click a country on the map.</Muted>}
    </>
  );
}
