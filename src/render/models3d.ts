import { shadeHex } from '../core/math';
import type { BuildingId } from '../data/buildings';
import type { UnitTypeId } from '../data/units';

/** Draws a lit 3D isometric box anchored at ground-center (cx, cy). */
export function isoBox(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  w: number,
  d: number,
  h: number,
  color: string,
  windows = false,
) {
  const hw = w * 0.5;
  const hd = d * 0.5;
  // Top face
  ctx.fillStyle = shadeHex(color, 0.28);
  ctx.beginPath();
  ctx.moveTo(cx, cy - h - hd);
  ctx.lineTo(cx + hw, cy - h);
  ctx.lineTo(cx, cy - h + hd);
  ctx.lineTo(cx - hw, cy - h);
  ctx.closePath();
  ctx.fill();

  // Left face
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.moveTo(cx - hw, cy - h);
  ctx.lineTo(cx, cy - h + hd);
  ctx.lineTo(cx, cy + hd);
  ctx.lineTo(cx - hw, cy);
  ctx.closePath();
  ctx.fill();

  // Right face (shaded)
  ctx.fillStyle = shadeHex(color, -0.32);
  ctx.beginPath();
  ctx.moveTo(cx, cy - h + hd);
  ctx.lineTo(cx + hw, cy - h);
  ctx.lineTo(cx + hw, cy);
  ctx.lineTo(cx, cy + hd);
  ctx.closePath();
  ctx.fill();

  // Crisp subtle edge highlight
  ctx.strokeStyle = 'rgba(0,0,0,0.38)';
  ctx.lineWidth = Math.max(0.6, w * 0.04);
  ctx.beginPath();
  ctx.moveTo(cx, cy - h - hd);
  ctx.lineTo(cx + hw, cy - h);
  ctx.lineTo(cx + hw, cy);
  ctx.lineTo(cx, cy + hd);
  ctx.lineTo(cx - hw, cy);
  ctx.lineTo(cx - hw, cy - h);
  ctx.closePath();
  ctx.stroke();

  if (windows && h > 5 && w > 5) {
    const rows = Math.min(7, Math.max(1, Math.floor(h / 4)));
    ctx.fillStyle = 'rgba(255, 236, 165, 0.55)';
    for (let r = 0; r < rows; r++) {
      const t = (r + 0.5) / (rows + 0.3);
      const wy = cy - h * (1 - t);
      ctx.fillRect(cx - hw * 0.72, wy + hd * 0.35, hw * 0.48, Math.max(1, h * 0.07));
      ctx.fillStyle = 'rgba(180, 220, 255, 0.38)';
      ctx.fillRect(cx + hw * 0.24, wy + hd * 0.35, hw * 0.48, Math.max(1, h * 0.07));
      ctx.fillStyle = 'rgba(255, 236, 165, 0.55)';
    }
  }
}

/** Draws a lit 3D vertical cylinder anchored at base (cx, cy). */
export function isoCylinder(ctx: CanvasRenderingContext2D, cx: number, cy: number, rx: number, ry: number, h: number, color: string) {
  ctx.fillStyle = shadeHex(color, -0.22);
  ctx.beginPath();
  ctx.ellipse(cx, cy, rx, ry, 0, 0, Math.PI);
  ctx.lineTo(cx - rx, cy - h);
  ctx.ellipse(cx, cy - h, rx, ry, 0, Math.PI, 0, true);
  ctx.closePath();
  ctx.fill();

  ctx.fillStyle = shadeHex(color, 0.25);
  ctx.beginPath();
  ctx.ellipse(cx, cy - h, rx, ry, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = 'rgba(0,0,0,0.35)';
  ctx.lineWidth = Math.max(0.5, rx * 0.12);
  ctx.stroke();
}

function drawShadow(ctx: CanvasRenderingContext2D, x: number, y: number, rx: number, ry: number, alpha = 0.38) {
  ctx.fillStyle = `rgba(0,0,0,${alpha})`;
  ctx.beginPath();
  ctx.ellipse(x, y, rx, ry, 0, 0, Math.PI * 2);
  ctx.fill();
}

function drawWake(ctx: CanvasRenderingContext2D, x: number, y: number, s: number) {
  ctx.strokeStyle = 'rgba(180,235,255,0.45)';
  ctx.lineWidth = Math.max(1, s * 0.06);
  ctx.beginPath();
  ctx.ellipse(x, y + s * 0.12, s * 0.62, s * 0.24, 0, 0, Math.PI * 2);
  ctx.stroke();
}

/** Renders a 3D isometric unit model (troops, tanks, aircraft, carriers, ships, police, etc.). */
export function drawUnit3D(
  ctx: CanvasRenderingContext2D,
  type: UnitTypeId,
  embarked: boolean,
  x: number,
  y: number,
  size: number,
  color: string,
  selected: boolean,
  time: number,
) {
  const s = size;
  if (selected) {
    ctx.strokeStyle = '#ffe066';
    ctx.fillStyle = 'rgba(255,224,102,0.18)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.ellipse(x, y + s * 0.12, s * 0.72, s * 0.36, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  }

  if (embarked) {
    // 3D Transport Ship carrying land troops across the sea
    drawWake(ctx, x, y, s);
    isoBox(ctx, x, y + s * 0.08, s * 1.05, s * 0.42, s * 0.22, '#5c6b78');
    isoBox(ctx, x - s * 0.24, y - s * 0.08, s * 0.3, s * 0.28, s * 0.24, '#e5ebf0');
    isoBox(ctx, x + s * 0.14, y - s * 0.08, s * 0.34, s * 0.24, s * 0.14, color);
    return;
  }

  switch (type) {
    case 'infantry': {
      drawShadow(ctx, x, y + s * 0.14, s * 0.56, s * 0.24);
      const offsets = [[-0.24, 0.06], [0.22, 0.05], [0, -0.06]] as const;
      for (const [ox, oy] of offsets) {
        const sx = x + ox * s;
        const sy = y + oy * s;
        // Boots & legs
        isoBox(ctx, sx, sy + s * 0.12, s * 0.17, s * 0.11, s * 0.18, '#2d3339');
        // Torso in team color
        isoBox(ctx, sx, sy - s * 0.04, s * 0.22, s * 0.14, s * 0.24, color);
        // 3D Helmet
        isoCylinder(ctx, sx, sy - s * 0.28, s * 0.1, s * 0.07, s * 0.08, shadeHex(color, -0.25));
        // Rifle
        ctx.strokeStyle = '#1f2328';
        ctx.lineWidth = Math.max(1.2, s * 0.065);
        ctx.beginPath();
        ctx.moveTo(sx + s * 0.06, sy - s * 0.14);
        ctx.lineTo(sx + s * 0.28, sy - s * 0.28);
        ctx.stroke();
      }
      return;
    }

    case 'tank': {
      drawShadow(ctx, x, y + s * 0.18, s * 0.62, s * 0.28);
      // Armored tracks
      isoBox(ctx, x, y + s * 0.14, s * 0.92, s * 0.46, s * 0.15, '#25292e');
      // Sloped 3D hull
      isoBox(ctx, x, y + s * 0.01, s * 0.82, s * 0.38, s * 0.18, color);
      // 3D Turret
      isoBox(ctx, x - s * 0.04, y - s * 0.15, s * 0.44, s * 0.28, s * 0.17, shadeHex(color, 0.1));
      // Long 3D tank cannon barrel
      ctx.strokeStyle = '#1b1f24';
      ctx.lineWidth = Math.max(2.2, s * 0.11);
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(x + s * 0.12, y - s * 0.24);
      ctx.lineTo(x + s * 0.64, y - s * 0.36);
      ctx.stroke();
      ctx.strokeStyle = shadeHex(color, 0.35);
      ctx.lineWidth = Math.max(1, s * 0.045);
      ctx.beginPath();
      ctx.moveTo(x + s * 0.12, y - s * 0.25);
      ctx.lineTo(x + s * 0.62, y - s * 0.37);
      ctx.stroke();
      return;
    }

    case 'artillery': {
      drawShadow(ctx, x, y + s * 0.16, s * 0.56, s * 0.24);
      // Carriage base & wheels
      isoBox(ctx, x - s * 0.06, y + s * 0.1, s * 0.66, s * 0.34, s * 0.14, '#3a4046');
      isoBox(ctx, x + s * 0.06, y - s * 0.02, s * 0.32, s * 0.24, s * 0.22, color);
      // Elevated howitzer barrel
      ctx.strokeStyle = '#20262b';
      ctx.lineWidth = Math.max(2.4, s * 0.11);
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(x + s * 0.04, y - s * 0.16);
      ctx.lineTo(x + s * 0.58, y - s * 0.52);
      ctx.stroke();
      return;
    }

    case 'missile_launcher': {
      drawShadow(ctx, x, y + s * 0.18, s * 0.62, s * 0.26);
      // Heavy truck chassis + cab
      isoBox(ctx, x, y + s * 0.14, s * 0.94, s * 0.4, s * 0.14, '#2a3036');
      isoBox(ctx, x + s * 0.24, y + s * 0.01, s * 0.32, s * 0.32, s * 0.22, color);
      // Elevated missile launch tubes
      ctx.save();
      ctx.translate(x - s * 0.08, y - s * 0.08);
      ctx.rotate(-0.48);
      isoBox(ctx, 0, 0, s * 0.62, s * 0.22, s * 0.18, '#55616d');
      ctx.fillStyle = '#ef5d4f';
      ctx.beginPath();
      ctx.arc(s * 0.32, -s * 0.09, s * 0.075, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
      return;
    }

    case 'police':
    case 'swat': {
      const swat = type === 'swat';
      drawShadow(ctx, x, y + s * 0.14, s * 0.54, s * 0.23);
      isoBox(ctx, x, y + s * 0.1, s * (swat ? 0.84 : 0.72), s * 0.36, s * (swat ? 0.26 : 0.16), swat ? '#222834' : '#e6eef5');
      isoBox(ctx, x, y - s * (swat ? 0.12 : 0.05), s * (swat ? 0.6 : 0.44), s * 0.3, s * 0.14, swat ? '#344156' : '#2856a8');
      // Flashing red / blue strobe
      const flash = Math.floor(time * 7) % 2 === 0;
      ctx.fillStyle = flash ? '#ff3b30' : '#3a9bff';
      ctx.beginPath();
      ctx.arc(x - s * 0.06, y - s * (swat ? 0.28 : 0.2), s * 0.075, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = flash ? '#3a9bff' : '#ff3b30';
      ctx.beginPath();
      ctx.arc(x + s * 0.06, y - s * (swat ? 0.28 : 0.2), s * 0.075, 0, Math.PI * 2);
      ctx.fill();
      return;
    }

    case 'fighter':
    case 'bomber': {
      const bomber = type === 'bomber';
      const alt = s * (bomber ? 0.48 : 0.44);
      const bob = Math.sin(time * 3 + x) * s * 0.04;
      const fy = y - alt + bob;
      // Ground shadow far below gives true 3D flying height
      drawShadow(ctx, x + s * 0.08, y + s * 0.22, s * (bomber ? 0.58 : 0.44), s * 0.19, 0.3);
      // Swept wings
      ctx.fillStyle = shadeHex(color, 0.15);
      ctx.strokeStyle = 'rgba(0,0,0,0.5)';
      ctx.lineWidth = Math.max(0.8, s * 0.04);
      ctx.beginPath();
      if (bomber) {
        ctx.moveTo(x + s * 0.56, fy);
        ctx.lineTo(x - s * 0.22, fy - s * 0.42);
        ctx.lineTo(x - s * 0.45, fy - s * 0.32);
        ctx.lineTo(x - s * 0.28, fy);
        ctx.lineTo(x - s * 0.45, fy + s * 0.32);
        ctx.lineTo(x - s * 0.22, fy + s * 0.42);
      } else {
        ctx.moveTo(x + s * 0.48, fy);
        ctx.lineTo(x - s * 0.18, fy - s * 0.34);
        ctx.lineTo(x - s * 0.34, fy - s * 0.24);
        ctx.lineTo(x - s * 0.18, fy);
        ctx.lineTo(x - s * 0.34, fy + s * 0.24);
        ctx.lineTo(x - s * 0.18, fy + s * 0.34);
      }
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      // 3D Fuselage + cockpit canopy
      isoBox(ctx, x, fy + s * 0.04, s * (bomber ? 0.85 : 0.68), s * 0.16, s * 0.14, shadeHex(color, -0.08));
      ctx.fillStyle = '#9be4ff';
      ctx.beginPath();
      ctx.ellipse(x + s * 0.16, fy - s * 0.09, s * 0.12, s * 0.055, 0, 0, Math.PI * 2);
      ctx.fill();
      return;
    }

    case 'carrier': {
      drawWake(ctx, x, y, s * 1.15);
      // Hull + wide flat angled flight deck
      isoBox(ctx, x, y + s * 0.16, s * 1.25, s * 0.44, s * 0.18, '#414c59');
      isoBox(ctx, x, y - s * 0.01, s * 1.32, s * 0.54, s * 0.09, '#5e6975');
      // Runway centerline
      ctx.strokeStyle = 'rgba(255,255,255,0.85)';
      ctx.lineWidth = Math.max(1, s * 0.045);
      ctx.beginPath();
      ctx.moveTo(x - s * 0.52, y - s * 0.08);
      ctx.lineTo(x + s * 0.52, y - s * 0.08);
      ctx.stroke();
      // Starboard 3D Island Control Tower
      isoBox(ctx, x + s * 0.18, y - s * 0.16, s * 0.24, s * 0.14, s * 0.3, color);
      // Tiny parked fighter jets on flight deck
      ctx.fillStyle = '#dce6f2';
      ctx.fillRect(x - s * 0.32, y - s * 0.12, s * 0.12, s * 0.05);
      ctx.fillRect(x - s * 0.12, y - s * 0.12, s * 0.12, s * 0.05);
      return;
    }

    case 'battleship': {
      drawWake(ctx, x, y, s * 1.08);
      isoBox(ctx, x, y + s * 0.14, s * 1.18, s * 0.4, s * 0.2, '#4a5562');
      isoBox(ctx, x, y - s * 0.05, s * 0.46, s * 0.26, s * 0.34, color);
      isoBox(ctx, x - s * 0.34, y - s * 0.04, s * 0.2, s * 0.18, s * 0.12, '#6a7685');
      isoBox(ctx, x + s * 0.34, y - s * 0.04, s * 0.2, s * 0.18, s * 0.12, '#6a7685');
      return;
    }

    case 'destroyer': {
      drawWake(ctx, x, y, s * 0.92);
      isoBox(ctx, x, y + s * 0.12, s * 0.98, s * 0.32, s * 0.16, '#52606e');
      isoBox(ctx, x - s * 0.06, y - s * 0.03, s * 0.34, s * 0.2, s * 0.26, color);
      return;
    }

    case 'submarine': {
      drawWake(ctx, x, y, s * 0.85);
      isoCylinder(ctx, x, y + s * 0.08, s * 0.48, s * 0.15, s * 0.08, '#2b3642');
      isoBox(ctx, x + s * 0.06, y - s * 0.01, s * 0.2, s * 0.12, s * 0.22, color);
      return;
    }
  }
}

/** Renders a 3D city core whose buildings grow taller & grander with city tier (1..5). */
export function drawCityCore3D(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  tier: number,
  scale: number,
  color: string,
  isCapital: boolean,
) {
  const u = scale * (0.2 + tier * 0.062);
  drawShadow(ctx, x, y + u * 0.2, u * 1.55, u * 0.68, 0.34);
  // Central tower(s) grow dramatically with city tier
  const mainH = u * (0.85 + tier * 0.62);
  const sideH = u * (0.55 + tier * 0.38);
  const baseColor = tier >= 4 ? '#557394' : tier >= 2 ? '#6d7f93' : '#9c866e';
  if (tier >= 2) isoBox(ctx, x - u * 0.64, y + u * 0.08, u * 0.72, u * 0.54, sideH, shadeHex(baseColor, -0.1), true);
  if (tier >= 3) isoBox(ctx, x + u * 0.64, y + u * 0.1, u * 0.68, u * 0.52, sideH * 0.92, shadeHex(baseColor, 0.08), true);
  isoBox(ctx, x, y + u * 0.16, u * 0.9, u * 0.66, mainH, baseColor, tier >= 2);
  // Tier 5 Megacity spire or Capital golden dome/flag
  if (tier >= 5 || isCapital) {
    ctx.strokeStyle = isCapital ? '#ffe066' : '#c9e4ff';
    ctx.lineWidth = Math.max(1.4, u * 0.11);
    ctx.beginPath();
    ctx.moveTo(x, y + u * 0.16 - mainH - u * 0.3);
    ctx.lineTo(x, y + u * 0.16 - mainH - u * 0.95);
    ctx.stroke();
    ctx.fillStyle = isCapital ? '#ffe066' : color;
    ctx.beginPath();
    ctx.arc(x, y + u * 0.16 - mainH - u * 0.97, Math.max(2, u * 0.15), 0, Math.PI * 2);
    ctx.fill();
  }
}

/** Renders a distinct 3D building on the map around a city, scaled by city tier & level. */
export function drawBuilding3D(
  ctx: CanvasRenderingContext2D,
  id: BuildingId,
  level: number,
  cityTier: number,
  x: number,
  y: number,
  scale: number,
  time: number,
) {
  const s = scale * (0.14 + cityTier * 0.036) * (1 + Math.min(5, level - 1) * 0.11);
  drawShadow(ctx, x, y + s * 0.18, s * 0.8, s * 0.38, 0.3);
  switch (id) {
    case 'factory':
      isoBox(ctx, x, y + s * 0.12, s * 1.15, s * 0.72, s * 0.68, '#8f7d6e', false);
      isoCylinder(ctx, x + s * 0.32, y - s * 0.36, s * 0.15, s * 0.09, s * 0.84, '#5b5b5b');
      // Rising smoke puff
      ctx.fillStyle = 'rgba(220,226,232,0.45)';
      ctx.beginPath();
      ctx.arc(x + s * 0.36 + Math.sin(time * 2 + x) * s * 0.12, y - s * 1.32 - ((time * 8) % 6) * s * 0.04, s * 0.18, 0, Math.PI * 2);
      ctx.fill();
      return;
    case 'military_factory':
      isoBox(ctx, x, y + s * 0.12, s * 1.2, s * 0.74, s * 0.74, '#5a6350', false);
      isoBox(ctx, x - s * 0.2, y - s * 0.54, s * 0.48, s * 0.36, s * 0.36, '#3d4438');
      return;
    case 'railway':
      // 3D Train Station terminal + dual rail tracks + parked train car (upgrades to electric high-speed rail)
      isoBox(ctx, x, y + s * 0.18, s * 1.45, s * 0.42, s * 0.08, '#4a433d');
      ctx.strokeStyle = level >= 3 ? '#7ad8ff' : '#d5dce3';
      ctx.lineWidth = Math.max(1, s * 0.06);
      ctx.beginPath();
      ctx.moveTo(x - s * 0.68, y + s * 0.12);
      ctx.lineTo(x + s * 0.68, y + s * 0.12);
      ctx.stroke();
      isoBox(ctx, x - s * 0.14, y + s * 0.04, s * 0.88, s * 0.48, s * (0.48 + level * 0.08), '#8a6f56', true);
      isoBox(ctx, x + s * 0.34, y + s * 0.12, s * 0.44, s * 0.18, s * 0.22, level >= 3 ? '#e8f1f8' : '#c74a3a');
      return;
    case 'barracks':
      isoBox(ctx, x - s * 0.12, y + s * 0.12, s * 0.94, s * 0.62, s * 0.58, '#7c6c52', true);
      isoBox(ctx, x + s * 0.38, y + s * 0.04, s * 0.32, s * 0.28, s * 1.05, '#625641');
      return;
    case 'airbase':
      // Expanded 3D Airport: runway(s), glass terminal, control tower & parked jet (bigger with level!)
      isoBox(ctx, x, y + s * 0.2, s * (1.45 + level * 0.08), s * 0.58, s * 0.08, '#363d45');
      ctx.strokeStyle = 'rgba(255,255,255,0.85)';
      ctx.lineWidth = Math.max(1, s * 0.05);
      ctx.setLineDash([s * 0.16, s * 0.12]);
      ctx.beginPath();
      ctx.moveTo(x - s * 0.6, y + s * 0.14);
      ctx.lineTo(x + s * 0.6, y + s * 0.14);
      ctx.stroke();
      ctx.setLineDash([]);
      isoBox(ctx, x - s * 0.26, y + s * 0.02, s * 0.76, s * 0.5, s * (0.46 + level * 0.08), '#5c7a99', true);
      isoBox(ctx, x + s * 0.4, y + s * 0.02, s * 0.28, s * 0.24, s * (0.95 + level * 0.1), '#c2d1de');
      return;
    case 'port':
      // Expanded 3D Naval Docks: long pier, cargo containers & tall orange gantry crane (scales with level!)
      isoBox(ctx, x, y + s * 0.16, s * (1.35 + level * 0.08), s * 0.58, s * 0.2, '#5c7388');
      isoBox(ctx, x - s * 0.28, y - s * 0.02, s * 0.44, s * 0.28, s * (0.34 + level * 0.05), '#d45a3d');
      isoBox(ctx, x + s * 0.22, y - s * 0.02, s * 0.44, s * 0.28, s * (0.34 + level * 0.05), '#2d8ac4');
      // Tall 3D dock gantry crane
      ctx.strokeStyle = '#f0a63a';
      ctx.lineWidth = Math.max(1.5, s * 0.09);
      ctx.beginPath();
      ctx.moveTo(x - s * 0.02, y - s * 0.02);
      ctx.lineTo(x - s * 0.02, y - s * 0.95);
      ctx.lineTo(x + s * 0.55, y - s * 0.95);
      ctx.stroke();
      return;
    case 'research_lab':
      isoBox(ctx, x, y + s * 0.12, s * 1.0, s * 0.72, s * 0.62, '#c8dce6', true);
      isoCylinder(ctx, x, y - s * 0.5, s * 0.38, s * 0.24, s * 0.42, '#5cc2d6');
      return;
    case 'police_station':
      isoBox(ctx, x, y + s * 0.12, s * 0.96, s * 0.66, s * 0.68, '#3f5a96', true);
      ctx.fillStyle = Math.floor(time * 5) % 2 ? '#59b2ff' : '#ff5252';
      ctx.beginPath();
      ctx.arc(x, y - s * 0.62, s * 0.13, 0, Math.PI * 2);
      ctx.fill();
      return;
    case 'hospital':
      isoBox(ctx, x, y + s * 0.12, s * 1.0, s * 0.72, s * 0.84, '#e4ecf2', true);
      ctx.fillStyle = '#e53935';
      ctx.fillRect(x - s * 0.22, y - s * 0.78, s * 0.44, s * 0.12);
      ctx.fillRect(x - s * 0.06, y - s * 0.92, s * 0.12, s * 0.4);
      return;
    case 'housing':
      isoBox(ctx, x - s * 0.26, y + s * 0.14, s * 0.58, s * 0.48, s * (0.85 + level * 0.12), '#b88f6c', true);
      isoBox(ctx, x + s * 0.28, y + s * 0.1, s * 0.56, s * 0.48, s * (0.7 + level * 0.12), '#9c785c', true);
      return;
    case 'bunker':
      isoBox(ctx, x, y + s * 0.14, s * 1.1, s * 0.8, s * 0.44, '#757980');
      ctx.fillStyle = '#1b1d20';
      ctx.fillRect(x - s * 0.34, y - s * 0.1, s * 0.24, s * 0.1);
      ctx.fillRect(x + s * 0.1, y - s * 0.1, s * 0.24, s * 0.1);
      return;
    case 'missile_silo':
      isoBox(ctx, x, y + s * 0.14, s * 1.06, s * 0.78, s * 0.3, '#545b68');
      isoCylinder(ctx, x, y - s * 0.14, s * 0.32, s * 0.2, s * 0.14, '#252a33');
      isoCylinder(ctx, x, y - s * 0.2, s * 0.12, s * 0.08, s * 0.56, '#e6edf5');
      ctx.fillStyle = '#ef5d4f';
      ctx.beginPath();
      ctx.arc(x, y - s * 0.78, s * 0.11, 0, Math.PI * 2);
      ctx.fill();
      return;
  }
}
