import { TECHNOLOGIES, TECH_CATEGORIES, type TechCategory } from '../../data/technologies';
import { UNIT_LIST } from '../../data/units';
import { researchTech } from '../../engine/commands';
import { currentYear, hasTech } from '../../engine/queries';
import { gameStore } from '../../engine/store';
import { canResearch, researchCost } from '../../engine/systems/research';
import { Button } from '../components/Button';
import { Bar, Card, Muted, Row, Section } from '../components/Layout';
import { useGame, usePlayer } from '../hooks/useStore';

const unlocksOf = (techId: string) => UNIT_LIST.filter((u) => u.requiresTech === techId).map((u) => `${u.icon} ${u.name}`);

export function ResearchPanel() {
  const n = usePlayer();
  const info = useGame((state) => ({
    year: currentYear(state),
    costs: Object.fromEntries(TECHNOLOGIES.map((t) => [t.id, researchCost(state, t)])),
  }));
  if (!n || !info) return null;
  const current = n.researching ? TECHNOLOGIES.find((t) => t.id === n.researching) : null;
  return (
    <>
      <Section title="Current Research" extra={<span>{n.stats.researchPerDay.toFixed(1)} pts/day</span>}>
        {current ? (
          <Card title={<>{TECH_CATEGORIES[current.category].icon} {current.name}</>}>
            <Bar value={(n.researchProgress / info.costs[current.id]) * 100} color="var(--info)" />
            <Muted>
              {n.researchProgress.toFixed(0)} / {info.costs[current.id].toFixed(0)} · ~{Math.ceil((info.costs[current.id] - n.researchProgress) / Math.max(0.1, n.stats.researchPerDay))} days
            </Muted>
          </Card>
        ) : (
          <Muted>⚠️ Nothing is being researched. Pick a technology below.</Muted>
        )}
      </Section>
      {(Object.keys(TECH_CATEGORIES) as TechCategory[]).map((cat) => (
        <Section key={cat} title={`${TECH_CATEGORIES[cat].icon} ${TECH_CATEGORIES[cat].name}`}>
          {TECHNOLOGIES.filter((t) => t.category === cat).map((tech) => {
            const done = hasTech(n, tech.id);
            const available = canResearch(n, tech);
            const ahead = tech.year > info.year;
            const unlocks = unlocksOf(tech.id);
            return (
              <Card
                key={tech.id}
                title={
                  <Row>
                    <span style={{ flex: 1, opacity: done ? 0.6 : 1 }}>
                      {done ? '✅ ' : ''}
                      {tech.name} <Muted>({tech.year})</Muted>
                    </span>
                    {!done && (
                      <Button size="small" active={n.researching === tech.id} disabled={!available} onClick={() => gameStore.run(researchTech, tech.id)}>
                        {info.costs[tech.id].toFixed(0)} pts
                      </Button>
                    )}
                  </Row>
                }
              >
                {!done && (
                  <Muted>
                    {tech.description}
                    {unlocks.length > 0 && ` Unlocks: ${unlocks.join(', ')}.`}
                    {ahead && ' ⏳ Ahead of its time: more expensive.'}
                    {!available && ` Requires: ${tech.requires.map((r) => TECHNOLOGIES.find((t) => t.id === r)?.name).join(', ')}.`}
                  </Muted>
                )}
              </Card>
            );
          })}
        </Section>
      ))}
    </>
  );
}
