import { formatMoney } from '../../core/format';
import { BALANCE } from '../../data/balance';
import { UNIT_LIST } from '../../data/units';
import { buildNuke } from '../../engine/commands';
import { nukeCost } from '../../engine/costs';
import { cityDisplayName, hasTech } from '../../engine/queries';
import { gameStore } from '../../engine/store';
import { Button } from '../components/Button';
import { Bar, Card, Muted, Row, Section } from '../components/Layout';
import { Stat } from '../components/Stat';
import { useGame, usePlayer } from '../hooks/useStore';
import { flyTo, uiStore } from '../uiStore';

export function MilitaryPanel() {
  const n = usePlayer();
  const data = useGame((state) => {
    if (!n) return null;
    const units = state.units.filter((u) => u.owner === n.tag);
    const silos = state.cities.filter((c) => state.provinces[c.province].controller === n.tag && (c.buildings.missile_silo ?? 0) > 0);
    return { units, silos: silos.map((c) => ({ id: c.id, tile: c.tile, name: cityDisplayName(state, c.defId) })), cost: nukeCost(state) };
  });
  if (!n || !data) return null;
  const selectType = (type: string) => uiStore.set({ selectedUnits: data.units.filter((u) => u.type === type).map((u) => u.id), selectedProvince: null });

  return (
    <>
      <Section title="Armed Forces" extra={<span>{data.units.length} units</span>}>
        <Stat label="Military upkeep" value={`${formatMoney(n.stats.militaryUpkeep)}/yr`} />
        <Button block onClick={() => uiStore.set({ selectedUnits: data.units.filter((u) => u.type !== 'police' && u.type !== 'swat').map((u) => u.id) })}>
          Select all military units
        </Button>
        {UNIT_LIST.map((def) => {
          const list = data.units.filter((u) => u.type === def.id);
          if (!list.length) return null;
          const hp = list.reduce((a, u) => a + u.hp, 0) / list.length;
          return (
            <Card key={def.id} title={<Row><span>{def.icon}</span><span style={{ flex: 1 }}>{def.name} × {list.length}</span><Button size="small" onClick={() => selectType(def.id)}>Select</Button></Row>}>
              <Bar value={hp} />
            </Card>
          );
        })}
        <Muted>Recruit troops, tanks, aircraft and ships by clicking one of your cities.</Muted>
      </Section>
      <Section title="☢️ Nuclear Arsenal" extra={<span>{n.nukes} warheads</span>}>
        {!hasTech(n, 'atomic_bomb') ? (
          <Muted>Research the Atomic Bomb to build nuclear weapons.</Muted>
        ) : (
          <>
            {n.nukeBuildDays > 0 ? (
              <>
                <Muted>Warhead in production: {n.nukeBuildDays} days left</Muted>
                <Bar value={(1 - n.nukeBuildDays / BALANCE.nukeBuildDays) * 100} color="var(--nuke)" />
              </>
            ) : (
              <Button block onClick={() => gameStore.run(buildNuke)}>
                Build warhead ({formatMoney(data.cost)}, {BALANCE.nukeBuildDays} days)
              </Button>
            )}
          </>
        )}
        {data.silos.map((silo) => (
          <Card key={silo.id} title={<Row><span>🎯</span><span style={{ flex: 1 }}>Silo: {silo.name}</span></Row>}>
            <Row>
              <Button size="small" onClick={() => { flyTo(silo.tile); uiStore.set({ targeting: { source: { kind: 'city', id: silo.id }, nuclear: false } }); }}>
                🚀 Missile
              </Button>
              <Button size="small" variant="danger" disabled={n.nukes <= 0} onClick={() => { flyTo(silo.tile); uiStore.set({ targeting: { source: { kind: 'city', id: silo.id }, nuclear: true } }); }}>
                ☢️ Launch Nuke
              </Button>
            </Row>
          </Card>
        ))}
        <Muted>Nuking anyone destroys cities, causes fallout and makes the whole world hate you. Nuclear powers retaliate.</Muted>
      </Section>
    </>
  );
}
