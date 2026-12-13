import { shadeHex } from '../../core/math';
import { hash01 } from '../../core/random';
import { BUILDINGS, type BuildingId } from '../../data/buildings';
import type { City } from '../../engine/types';

const W = 320;
const H = 136;

/** Draws one 3D isometric SVG building anchored at ground base (cx, baseY). */
function IsoBuildingSvg({
  cx,
  baseY,
  w,
  d,
  h,
  color,
  icon,
}: {
  cx: number;
  baseY: number;
  w: number;
  d: number;
  h: number;
  color: string;
  icon: string | null;
}) {
  const hw = w / 2;
  const hd = d / 2;
  const top = `${cx},${baseY - h - hd} ${cx + hw},${baseY - h} ${cx},${baseY - h + hd} ${cx - hw},${baseY - h}`;
  const left = `${cx - hw},${baseY - h} ${cx},${baseY - h + hd} ${cx},${baseY + hd} ${cx - hw},${baseY}`;
  const right = `${cx},${baseY - h + hd} ${cx + hw},${baseY - h} ${cx + hw},${baseY} ${cx},${baseY + hd}`;
  const rows = Math.min(7, Math.max(1, Math.floor(h / 10)));
  return (
    <g>
      <polygon points={left} fill={color} stroke="rgba(0,0,0,0.35)" strokeWidth={0.7} />
      <polygon points={right} fill={shadeHex(color, -0.32)} stroke="rgba(0,0,0,0.35)" strokeWidth={0.7} />
      <polygon points={top} fill={shadeHex(color, 0.28)} stroke="rgba(0,0,0,0.35)" strokeWidth={0.7} />
      {Array.from({ length: rows }, (_, r) => {
        const wy = baseY - h + 4 + r * 9;
        return (
          <g key={r}>
            <line x1={cx - hw + 2.5} y1={wy + hd * 0.2} x2={cx - 2} y2={wy + hd * 0.8} stroke="rgba(255,235,155,0.6)" strokeWidth={2} />
            <line x1={cx + 2} y1={wy + hd * 0.8} x2={cx + hw - 2.5} y2={wy + hd * 0.2} stroke="rgba(170,215,255,0.4)" strokeWidth={2} />
          </g>
        );
      })}
      {icon && (
        <text x={cx} y={baseY - h - hd - 3} fontSize={12} textAnchor="middle">
          {icon}
        </text>
      )}
    </g>
  );
}

/** 3D isometric city skyline: buildings visibly grow taller and denser as city tier increases. */
export function Skyline({ city }: { city: City }) {
  const entries = (Object.entries(city.buildings) as [BuildingId, number][]).filter(([, l]) => l > 0);
  const towers = 2 + city.tier * 2;
  const tierScale = 0.48 + city.tier * 0.16;
  const items = [
    ...Array.from({ length: towers }, (_, i) => ({
      key: `t${i}`,
      color: city.tier >= 4 ? '#526e8e' : '#4a5a70',
      h: (18 + hash01(city.id, i) * 38) * tierScale,
      icon: null as string | null,
      row: i % 2,
    })),
    ...entries.map(([id, level], i) => ({
      key: id,
      color: BUILDINGS[id].color,
      h: (20 + level * 7) * tierScale,
      icon: BUILDINGS[id].icon,
      row: (i + 1) % 2,
    })),
  ].sort((a, b) => a.row - b.row || hash01(a.key.length, a.h) - hash01(b.key.length, b.h));

  const spacing = Math.min(26, (W - 32) / Math.max(1, items.length));
  const bw = Math.max(14, Math.min(24, spacing * 1.15));
  return (
    <svg viewBox={`0 0 ${W} ${H}`} width="100%" style={{ background: 'linear-gradient(#1a3152, #0b1422)', borderRadius: 6 }}>
      <polygon points={`0,${H - 22} ${W},${H - 22} ${W},${H} 0,${H}`} fill="#242c36" />
      <line x1={0} y1={H - 22} x2={W} y2={H - 22} stroke="rgba(255,255,255,0.12)" />
      {items.map((it, i) => (
        <IsoBuildingSvg
          key={it.key}
          cx={20 + i * spacing}
          baseY={H - (it.row === 0 ? 18 : 10)}
          w={bw}
          d={bw * 0.45}
          h={Math.min(H - 40, it.h)}
          color={it.color}
          icon={it.icon}
        />
      ))}
    </svg>
  );
}
