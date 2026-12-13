import { UNITS } from '../../data/units';
import { disbandUnits } from '../../engine/commands';
import { cityAtTile, cityController, cityDisplayName } from '../../engine/queries';
import { gameStore } from '../../engine/store';
import { isEmbarked } from '../../engine/systems/movement';
import { Button } from '../components/Button';
import { Bar, Card, Muted, Row, Section } from '../components/Layout';
import { useGame, usePlayer } from '../hooks/useStore';
import { clearSelection, uiStore } from '../uiStore';

export function UnitsPanel({ unitIds }: { unitIds: number[] }) {
  const player = usePlayer();
  const data = useGame((state) => {
    const list = state.units.filter((u) => unitIds.includes(u.id)).map((u) => ({ u, embarked: isEmbarked(state, u) }));
    const first = list[0]?.u;
    const city = first ? cityAtTile(state, first.tile) : undefined;
    const friendlyCity = city && cityController(state, city) === state.player ? { province: city.province, name: cityDisplayName(state, city.defId), tier: city.tier } : null;
    return { units: list, city: friendlyCity };
  });
  if (!data || !player) return null;
  const { units, city } = data;
  if (units.length === 0) return <Muted>Selected units were destroyed.</Muted>;
  const launchers = units.filter(({ u }) => UNITS[u.type].canLaunchMissiles);
  return (
    <>
      {city && (
        <Button block variant="primary" onClick={() => uiStore.set({ selectedUnits: [], selectedProvince: city.province })}>
          🏙️ Manage {city.name} (Tier {city.tier})
        </Button>
      )}
      <Section title={`${units.length} unit(s) selected`}>
        <Muted>Click anywhere on the map (or right-click) to move / attack. Land units crossing the sea turn into 3D transport ships.</Muted>
        {units.slice(0, 40).map(({ u, embarked }) => (
          <Card key={u.id} title={<Row><span>{embarked ? '🚤' : UNITS[u.type].icon}</span><span style={{ flex: 1 }}>{UNITS[u.type].name}{embarked ? ' (at sea)' : ''}</span><Muted>{u.path.length ? '➡️ moving' : 'idle'}</Muted></Row>}>
            <Bar value={u.hp} />
          </Card>
        ))}
      </Section>
      {launchers.length > 0 && (
        <Section title="🚀 Missile Strikes">
          <Row>
            <Button size="small" onClick={() => uiStore.set({ targeting: { source: { kind: 'unit', id: launchers[0].u.id }, nuclear: false } })}>Fire missile</Button>
            <Button size="small" variant="danger" disabled={player.nukes <= 0} onClick={() => uiStore.set({ targeting: { source: { kind: 'unit', id: launchers[0].u.id }, nuclear: true } })}>
              ☢️ Launch nuke ({player.nukes})
            </Button>
          </Row>
          <Muted>Then click a target within the range circle.</Muted>
        </Section>
      )}
      <Button variant="danger" onClick={() => { gameStore.run(disbandUnits, unitIds); clearSelection(); }}>
        Disband selected
      </Button>
    </>
  );
}
