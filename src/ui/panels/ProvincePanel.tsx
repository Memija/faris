import { formatMoney, formatPeople } from '../../core/format';
import { tileLat } from '../../core/grid';
import { CITY_TIER_NAMES } from '../../data/balance';
import { BIOMES, BIOME_ORDER } from '../../data/biomes';
import { cityDisplayName } from '../../engine/queries';
import { isSnowTile, monthOf, seasonAt } from '../../engine/systems/seasons';
import { provinceOutput } from '../../engine/systems/stats';
import { Button } from '../components/Button';
import { NationBadge, Row, Section } from '../components/Layout';
import { Stat } from '../components/Stat';
import { useGame } from '../hooks/useStore';
import { uiStore } from '../uiStore';
import { CityPanel } from './CityPanel';

export function ProvincePanel({ provinceId }: { provinceId: number }) {
  const info = useGame((state) => {
    const p = state.provinces[provinceId];
    const city = p.cityId !== null ? state.cities[p.cityId] : null;
    const month = monthOf(state);
    return {
      p,
      city,
      cityName: city ? cityDisplayName(state, city.defId) : null,
      owner: p.owner ? state.nations[p.owner] : null,
      controller: p.controller ? state.nations[p.controller] : null,
      biome: BIOMES[BIOME_ORDER[state.world.biome[p.center]]],
      season: seasonAt(month, tileLat(p.center)),
      snow: isSnowTile(state.world.kind[p.center], state.world.biome[p.center], p.center, month),
      output: provinceOutput(state, p),
      isPlayers: !!state.player && p.controller === state.player,
    };
  });
  if (!info) return null;
  const { p, city } = info;
  return (
    <>
      <Section title={info.cityName ? `${info.cityName} (${CITY_TIER_NAMES[city!.tier]})` : `Province of ${p.region}`}>
        {info.owner && (
          <Row>
            <NationBadge color={info.owner.color} />
            <span style={{ flex: 1 }}>{info.owner.name}</span>
            <Button size="small" onClick={() => uiStore.set({ tab: 'diplomacy', selectedNation: info.owner!.tag })}>Diplomacy</Button>
          </Row>
        )}
        {info.controller && info.controller !== info.owner && <Stat label="Occupied by" value={info.controller.name} tone="bad" />}
        <Stat label="Terrain" value={`${info.biome.name}${info.snow ? ' ❄️' : ''}`} />
        <Stat label="Season" value={info.season} />
        <Stat label="Defense bonus" value={`+${Math.round(info.biome.defense * 100)}%`} />
        <Stat label="Population" value={formatPeople(p.population)} />
        <Stat label="Economic output" value={`${formatMoney(info.output)}/yr`} />
        {p.devastation > 0.02 && <Stat label="Devastation" value={`${Math.round(p.devastation * 100)}%`} tone="bad" />}
        {city && <Stat label="Crime" value={`${city.crime.toFixed(0)}%`} tone={city.crime > 50 ? 'bad' : undefined} />}
      </Section>
      {city && info.isPlayers && <CityPanel city={city} />}
    </>
  );
}
