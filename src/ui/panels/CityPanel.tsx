import { formatMoney, formatPeople } from '../../core/format';
import { BALANCE, CITY_TIER_NAMES } from '../../data/balance';
import { BUILDING_LIST, BUILDINGS, type BuildingId } from '../../data/buildings';
import { UNIT_LIST, UNITS, type UnitTypeId } from '../../data/units';
import { cancelQueueItem, constructBuilding, recruitUnit, upgradeCityTier } from '../../engine/commands';
import { buildingCost, tierUpgradeCost, unitCost } from '../../engine/costs';
import { gameStore } from '../../engine/store';
import { unitBlockReason } from '../../engine/systems/army';
import { buildingBlockReason, buildingSlots, freeBuildingSlots } from '../../engine/systems/production';
import type { City } from '../../engine/types';
import { Button } from '../components/Button';
import { Bar, Card, Grid2, Muted, Row, Section } from '../components/Layout';
import { Stat } from '../components/Stat';
import { useGame, usePlayer } from '../hooks/useStore';
import { uiStore } from '../uiStore';
import { Skyline } from './Skyline';

const queueLabel = (kind: string, id: string) =>
  kind === 'unit' ? `${UNITS[id as UnitTypeId].icon} ${UNITS[id as UnitTypeId].name}` : kind === 'building' ? `${BUILDINGS[id as BuildingId].icon} ${BUILDINGS[id as BuildingId].name}` : '🏙️ City expansion';

/** Full management view for a city the player controls. */
export function CityPanel({ city }: { city: City }) {
  const n = usePlayer();
  const costs = useGame((state) =>
    n
      ? {
          tier: tierUpgradeCost(state, city),
          units: Object.fromEntries(UNIT_LIST.map((u) => [u.id, unitCost(state, n, u.id)])),
          buildings: Object.fromEntries(BUILDING_LIST.map((b) => [b.id, buildingCost(state, city, b.id)])),
          population: state.provinces[city.province].population,
        }
      : null,
  );
  if (!n || !costs) return null;
  const maxTier = city.tier >= BALANCE.maxCityTier;

  return (
    <>
      <Section title={`${CITY_TIER_NAMES[city.tier]} · Tier ${city.tier}/${BALANCE.maxCityTier}`}>
        <Skyline city={city} />
        <Stat label="Population (province)" value={formatPeople(costs.population)} />
        <Stat label="Building slots" value={`${buildingSlots(city) - freeBuildingSlots(city)} / ${buildingSlots(city)}`} />
        <Button block disabled={maxTier} onClick={() => gameStore.run(upgradeCityTier, city.id)}>
          {maxTier ? 'Maximum tier' : `⬆️ Expand to ${CITY_TIER_NAMES[city.tier + 1]} (${formatMoney(costs.tier)}, ${BALANCE.tierUpgradeDays * city.tier}d)`}
        </Button>
        <Muted>Higher tiers: bigger buildings, more slots, more GDP and manpower.</Muted>
      </Section>
      <Section title="Crime & Police" extra={<span>{city.crime.toFixed(0)}%</span>}>
        <Bar value={100 - city.crime} />
        <Muted>Build police stations and station police / SWAT units here to fight criminals.</Muted>
      </Section>
      {city.queue.length > 0 && (
        <Section title="Production Queue">
          {city.queue.map((item, i) => (
            <Card key={i} title={<Row><span style={{ flex: 1 }}>{queueLabel(item.kind, item.id)}</span><Button size="small" onClick={() => gameStore.run(cancelQueueItem, city.id, i)}>✕</Button></Row>}>
              <Bar value={(1 - item.daysLeft / item.totalDays) * 100} color="var(--info)" />
            </Card>
          ))}
        </Section>
      )}
      <Section title="Recruit">
        <Grid2>
          {UNIT_LIST.map((u) => {
            const reason = unitBlockReason(n, city, u.id);
            return (
              <Button key={u.id} size="small" disabled={!!reason} title={reason ?? `${u.description}\nCost ${formatMoney(costs.units[u.id])} · ${formatPeople(u.manpower)} manpower · ${u.buildDays} days`} onClick={() => gameStore.run(recruitUnit, city.id, u.id)}>
                {u.icon} {u.name.split(' ')[0]} {reason ? '🔒' : formatMoney(costs.units[u.id])}
              </Button>
            );
          })}
        </Grid2>
      </Section>
      <Section title="Buildings">
        {BUILDING_LIST.map((b) => {
          const level = city.buildings[b.id] ?? 0;
          const reason = buildingBlockReason(city, b.id);
          return (
            <Card key={b.id} title={<Row><span>{b.icon}</span><span style={{ flex: 1 }}>{b.name} <Muted>Lv {level}/{b.maxLevel}</Muted></span><Button size="small" disabled={!!reason} title={reason ?? b.description} onClick={() => gameStore.run(constructBuilding, city.id, b.id)}>{reason ? '🔒' : `${level > 0 ? '⬆ ' : '+ '}${formatMoney(costs.buildings[b.id])}`}</Button></Row>}>
              <Muted>{reason ? `${b.description} (${reason})` : b.description}</Muted>
            </Card>
          );
        })}
      </Section>
      {(city.buildings.missile_silo ?? 0) > 0 && (
        <Section title="🎯 Missile Silo">
          <Row>
            <Button size="small" onClick={() => uiStore.set({ targeting: { source: { kind: 'city', id: city.id }, nuclear: false } })}>🚀 Fire missile</Button>
            <Button size="small" variant="danger" disabled={n.nukes <= 0} onClick={() => uiStore.set({ targeting: { source: { kind: 'city', id: city.id }, nuclear: true } })}>☢️ Nuke ({n.nukes})</Button>
          </Row>
        </Section>
      )}
    </>
  );
}
