import { hash01 } from '../../core/random';
import { BUILDINGS, type BuildingId } from '../../data/buildings';
import type { City } from '../../engine/types';

const W = 300;
const H = 120;

/** A little skyline: generic towers grow with the city tier, buildings grow with their level. */
export function Skyline({ city }: { city: City }) {
  const entries = (Object.entries(city.buildings) as [BuildingId, number][]).filter(([, l]) => l > 0);
  const towers = city.tier * 3;
  const tierScale = 0.45 + city.tier * 0.13;
  const items = [
    ...Array.from({ length: towers }, (_, i) => ({ key: `t${i}`, color: '#3d4b5f', h: (18 + hash01(city.id, i) * 40) * tierScale, icon: null as string | null })),
    ...entries.map(([id, level]) => ({ key: id, color: BUILDINGS[id].color, h: (22 + level * 7) * tierScale, icon: BUILDINGS[id].icon })),
  ].sort((a, b) => hash01(a.key.length, a.h) - hash01(b.key.length, b.h));
  const width = Math.min(26, (W - 10) / Math.max(1, items.length));
  return (
    <svg viewBox={`0 0 ${W} ${H}`} width="100%" style={{ background: 'linear-gradient(#1c3150, #0c1522)', borderRadius: 6 }}>
      <rect x={0} y={H - 8} width={W} height={8} fill="#2a2f36" />
      {items.map((it, i) => {
        const h = Math.min(H - 22, it.h);
        const x = 5 + i * width;
        return (
          <g key={it.key}>
            <rect x={x} y={H - 8 - h} width={width - 2} height={h} fill={it.color} rx={1.5} />
            {Array.from({ length: Math.floor(h / 9) }, (_, w) => (
              <rect key={w} x={x + 3} y={H - 8 - h + 4 + w * 9} width={Math.max(2, width - 8)} height={3} fill="rgba(255,230,150,0.35)" />
            ))}
            {it.icon && (
              <text x={x + (width - 2) / 2} y={H - 11 - h} fontSize={Math.min(14, width)} textAnchor="middle">
                {it.icon}
              </text>
            )}
          </g>
        );
      })}
    </svg>
  );
}
