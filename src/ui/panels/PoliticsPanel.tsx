import { GOVERNMENTS } from '../../data/governments';
import { LAWS, LAW_GROUPS } from '../../data/laws';
import { annexPuppet, enactLaw, proclaimNation, releasePuppet } from '../../engine/commands';
import { gameStore } from '../../engine/store';
import { formableProgress } from '../../engine/systems/decisions';
import { Button } from '../components/Button';
import { Bar, Card, Muted, NationBadge, Row, Section, Tabs } from '../components/Layout';
import { Stat } from '../components/Stat';
import { useGame, usePlayer } from '../hooks/useStore';
import { DecisionList } from './DecisionList';

export function PoliticsPanel() {
  const n = usePlayer();
  const formables = useGame((state) => (n ? formableProgress(state, n) : []));
  const puppets = useGame((state) => (n ? Object.values(state.nations).filter((p) => p.alive && p.overlord === n.tag) : []));
  if (!n || !formables || !puppets) return null;
  const gov = GOVERNMENTS[n.government];
  return (
    <>
      <Section title="Stability" extra={<span>{n.stability.toFixed(0)}% → {n.stats.stabilityTarget.toFixed(0)}%</span>}>
        <Bar value={n.stability} />
        <Muted>
          {n.stability < 22 ? '🔥 Civil war is imminent!' : n.stability < 35 ? '⚠️ Riots and rising crime.' : 'Bad decisions (high taxes, unpopular laws, wars, nukes) lower stability.'}
        </Muted>
        <Stat label="War exhaustion" value={n.warExhaustion.toFixed(1)} tone={n.warExhaustion > 10 ? 'bad' : undefined} />
        <Stat label="Average crime" value={`${n.stats.avgCrime.toFixed(0)}%`} tone={n.stats.avgCrime > 40 ? 'bad' : undefined} />
      </Section>
      <Section title="Government">
        <Card title={<>{gov.icon} {gov.name}</>}>
          <Muted>Base stability {gov.baseStability}. Unjustified war: -{gov.warDeclarationPenalty} stability.</Muted>
        </Card>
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
      {formables.length > 0 && (
        <Section title="Formable Nations">
          {formables.map((f) => (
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
      {puppets.length > 0 && (
        <Section title="Puppet States">
          {puppets.map((p) => (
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
