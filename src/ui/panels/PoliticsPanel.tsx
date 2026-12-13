import { formatMoney } from '../../core/format';
import { BALANCE } from '../../data/balance';
import { DISASTERS } from '../../data/disasters';
import { GOVERNMENT_LIST, GOVERNMENTS, MAIN_PARTIES } from '../../data/governments';
import { LAWS, LAW_GROUPS } from '../../data/laws';
import { annexPuppet, choosePoliticalParty, enactLaw, proclaimNation, releasePuppet, sendDisasterRelief } from '../../engine/commands';
import { gameStore } from '../../engine/store';
import { formableProgress } from '../../engine/systems/decisions';
import { Button } from '../components/Button';
import { Bar, Card, Muted, NationBadge, Row, Section, Tabs } from '../components/Layout';
import { Stat } from '../components/Stat';
import { useGame, usePlayer } from '../hooks/useStore';
import { flyTo } from '../uiStore';
import { DecisionList } from './DecisionList';

export function PoliticsPanel() {
  const n = usePlayer();
  const data = useGame((state) => {
    if (!n) return null;
    return {
      day: state.day,
      formables: formableProgress(state, n),
      puppets: Object.values(state.nations).filter((p) => p.alive && p.overlord === n.tag),
      disasters: state.disasters.filter((d) => d.nationTag === n.tag),
    };
  });
  if (!n || !data) return null;
  const gov = GOVERNMENTS[n.government];
  const reliefCost = n.stats.gdp * BALANCE.disasterReliefGdpShare;

  return (
    <>
      <Section title="👑 Political Power" extra={<span>{Math.floor(n.politicalPower)} PP (+{n.stats.politicalPowerPerDay.toFixed(1)}/d)</span>}>
        <Muted>
          Justify War costs {BALANCE.justifyWarCost} PP · Declare War costs {BALANCE.declareWarCost} PP · Switch Party costs {BALANCE.partySwitchPpCost} PP.
        </Muted>
      </Section>

      {data.disasters.length > 0 && (
        <Section title="🚨 Active Disasters">
          {data.disasters.map((d) => {
            const def = DISASTERS[d.defId];
            return (
              <Card
                key={d.id}
                title={
                  <Row>
                    <span>{def.icon}</span>
                    <span style={{ flex: 1 }}>{def.name}</span>
                    <Button size="small" onClick={() => flyTo(d.tile)}>📍</Button>
                  </Row>
                }
              >
                <Muted>
                  {d.category === 'natural' ? 'Natural disaster' : 'Man-made disaster'} · {Math.max(1, d.endDay - data.day)} days left. {def.description}
                </Muted>
                <Button
                  size="small"
                  variant="primary"
                  disabled={d.relieved || n.politicalPower < BALANCE.disasterReliefPpCost}
                  onClick={() => gameStore.run(sendDisasterRelief, d.id)}
                >
                  {d.relieved ? '✅ Relief deployed' : `🚑 Send Relief (${BALANCE.disasterReliefPpCost} PP, ${formatMoney(reliefCost)})`}
                </Button>
              </Card>
            );
          })}
        </Section>
      )}

      <Section title="Ruling Political Party">
        <Card title={<>{gov.icon} Current: {gov.name}</>}>
          <Muted>Base stability {gov.baseStability}. Unjustified war: -{gov.warDeclarationPenalty} stability. Switch ruling party ({BALANCE.partySwitchPpCost} PP, -{BALANCE.partySwitchStabilityCost} stability):</Muted>
          <Tabs>
            {MAIN_PARTIES.map((p) => (
              <Button
                key={p.id}
                size="small"
                variant={n.government === p.id ? 'primary' : 'default'}
                active={n.government === p.id}
                disabled={n.government === p.id}
                title={p.tagline}
                onClick={() => gameStore.run(choosePoliticalParty, p.id)}
              >
                {GOVERNMENTS[p.id].icon} {p.partyName}
              </Button>
            ))}
          </Tabs>
          <Tabs>
            {GOVERNMENT_LIST.filter((g) => !MAIN_PARTIES.some((m) => m.id === g.id)).map((g) => (
              <Button
                key={g.id}
                size="small"
                active={n.government === g.id}
                disabled={n.government === g.id}
                onClick={() => gameStore.run(choosePoliticalParty, g.id)}
              >
                {g.icon} {g.name}
              </Button>
            ))}
          </Tabs>
        </Card>
      </Section>

      <Section title="Stability" extra={<span>{n.stability.toFixed(0)}% → {n.stats.stabilityTarget.toFixed(0)}%</span>}>
        <Bar value={n.stability} />
        <Muted>
          {n.stability < 22 ? '🔥 Civil war is imminent!' : n.stability < 35 ? '⚠️ Riots and rising crime.' : 'Bad decisions (high taxes, unpopular laws, wars, nukes) lower stability.'}
        </Muted>
        <Stat label="War exhaustion" value={n.warExhaustion.toFixed(1)} tone={n.warExhaustion > 10 ? 'bad' : undefined} />
        <Stat label="Average crime" value={`${n.stats.avgCrime.toFixed(0)}%`} tone={n.stats.avgCrime > 40 ? 'bad' : undefined} />
      </Section>

      <Section title="Laws">
        {LAW_GROUPS.map((group) => (
          <Card key={group.id} title={group.name}>
            <Tabs>
              {group.laws.map((lawId) => {
                const law = LAWS[lawId];
                const disliked = law.disliked?.includes(n.government);
                return (
                  <Button key={lawId} size="small" active={n.laws[group.id] === lawId} title={`${law.description}${disliked ? ' — Your people hate this law!' : ''}`} onClick={() => gameStore.run(enactLaw, lawId)}>
                    {disliked ? '⚠️ ' : ''}
                    {law.name}
                  </Button>
                );
              })}
            </Tabs>
            <Muted>{LAWS[n.laws[group.id]].description}</Muted>
          </Card>
        ))}
      </Section>

      {data.formables.length > 0 && (
        <Section title="Formable Nations">
          {data.formables.map((f) => (
            <Card key={f.def.id} title={<Row><NationBadge color={f.def.color} /> <span style={{ flex: 1 }}>{f.def.name}</span><Button size="small" variant="primary" disabled={!f.canForm} onClick={() => gameStore.run(proclaimNation, f.def.id)}>Form</Button></Row>}>
              <Muted>{f.def.description}</Muted>
              <Bar value={(f.controlled.length / f.needed) * 100} color="var(--accent)" />
              <Muted>
                Cities {f.controlled.length}/{f.needed}
                {f.missing.length > 0 && ` · Missing: ${f.missing.slice(0, 6).join(', ')}${f.missing.length > 6 ? '…' : ''}`}
              </Muted>
            </Card>
          ))}
        </Section>
      )}

      {data.puppets.length > 0 && (
        <Section title="Puppet States">
          {data.puppets.map((p) => (
            <Card key={p.tag} title={<Row><NationBadge color={p.color} /> {p.name}</Row>}>
              <Row>
                <Button size="small" onClick={() => gameStore.run(annexPuppet, p.tag)}>Integrate</Button>
                <Button size="small" onClick={() => gameStore.run(releasePuppet, p.tag)}>Release</Button>
              </Row>
            </Card>
          ))}
        </Section>
      )}

      <Section title="Society">
        <DecisionList categories={['society']} />
      </Section>
      <Section title="Government Decisions">
        <DecisionList categories={['government']} />
      </Section>
    </>
  );
}
