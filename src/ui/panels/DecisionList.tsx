import { DECISIONS, type DecisionDef } from '../../data/decisions';
import { takeDecision } from '../../engine/commands';
import { gameStore } from '../../engine/store';
import { decisionBlockReason } from '../../engine/systems/decisions';
import { Button } from '../components/Button';
import { Card, Muted, Row } from '../components/Layout';
import { useGame, usePlayer } from '../hooks/useStore';

/** Lists decisions of the given categories with their availability. */
export function DecisionList({ categories }: { categories: DecisionDef['category'][] }) {
  const player = usePlayer();
  const reasons = useGame((state) =>
    player ? DECISIONS.filter((d) => categories.includes(d.category)).map((d) => ({ d, reason: decisionBlockReason(state, player, d) })) : [],
  );
  if (!player || !reasons) return null;
  return (
    <>
      {reasons.map(({ d, reason }) => (
        <Card
          key={d.id}
          title={
            <Row>
              <span>{d.icon}</span>
              <span style={{ flex: 1 }}>{d.name}</span>
              <Button size="small" disabled={!!reason} onClick={() => gameStore.run(takeDecision, d.id)}>
                Enact
              </Button>
            </Row>
          }
        >
          <Muted>{reason ? `⛔ ${reason}` : d.description}</Muted>
        </Card>
      ))}
    </>
  );
}
