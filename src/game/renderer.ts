import {
  CELL_SIZE,
  WORLD_HEIGHT,
  WORLD_WIDTH,
} from '../shared/simulation';
import type { BiomeId, WorldSnapshot } from '../shared/types';

interface Star {
  x: number;
  y: number;
  size: number;
  speed: number;
  alpha: number;
}

const stars: Star[] = Array.from({ length: 85 }, (_, i) => ({
  x: (i * 197) % WORLD_WIDTH,
  y: (i * 313) % WORLD_HEIGHT,
  size: (i % 3) * 0.7 + 0.9,
  speed: (i % 4) * 14 + 18,
  alpha: 0.25 + ((i * 17) % 60) / 100,
}));

type BackdropMotif =
  | 'STARS'
  | 'WIND'
  | 'SPORES'
  | 'AURORA'
  | 'GRID'
  | 'FIREFLIES'
  | 'WARP_RINGS'
  | 'SAND'
  | 'ECLIPSE';

type ObstacleShape =
  | 'CRYSTAL'
  | 'JAGGED_ROCK'
  | 'HEX_CORAL'
  | 'PRISM_ICE'
  | 'MONOLITH'
  | 'STEPPED_STONE'
  | 'SHARD'
  | 'MESA'
  | 'BASALT_LAVA';

interface BiomeTheme {
  skyStops: [string, string, string];
  glowColor: string;
  glowSecondary: string;
  motif: BackdropMotif;
  particleColor: string;
  obstacleShape: ObstacleShape;
  obstacleFillStrong: string;
  obstacleFillWeak: string;
  obstacleStrokeStrong: string;
  obstacleStrokeWeak: string;
  obstacleFacet: string;
  pedeHeadFill: string;
  pedeHeadStroke: string;
  pedeBodyEven: string;
  pedeBodyOdd: string;
  pedeBodyStroke: string;
  pedeLegColor: string;
  pedeEyeColor: string;
  bannerBorder: string;
  bannerSubColor: string;
}

const BIOME_THEMES: Record<BiomeId, BiomeTheme> = {
  ORBIT: {
    skyStops: ['#050814', '#070B19', '#0C142B'],
    glowColor: 'rgba(34, 211, 238, 0.10)',
    glowSecondary: 'rgba(59, 130, 246, 0.05)',
    motif: 'STARS',
    particleColor: '226, 232, 240',
    obstacleShape: 'CRYSTAL',
    obstacleFillStrong: '#1E3A5F',
    obstacleFillWeak: '#1E293B',
    obstacleStrokeStrong: '#38BDF8',
    obstacleStrokeWeak: '#7DD3FC',
    obstacleFacet: 'rgba(125, 211, 252, 0.28)',
    pedeHeadFill: '#059669',
    pedeHeadStroke: '#6EE7B7',
    pedeBodyEven: '#0F766E',
    pedeBodyOdd: '#115E59',
    pedeBodyStroke: '#2DD4BF',
    pedeLegColor: '#34D399',
    pedeEyeColor: '#FEF08A',
    bannerBorder: 'rgba(34, 211, 238, 0.55)',
    bannerSubColor: '#67E8F9',
  },
  SOLAR: {
    skyStops: ['#1A0609', '#2E0B0E', '#4A180D'],
    glowColor: 'rgba(251, 146, 60, 0.16)',
    glowSecondary: 'rgba(239, 68, 68, 0.08)',
    motif: 'WIND',
    particleColor: '253, 186, 116',
    obstacleShape: 'JAGGED_ROCK',
    obstacleFillStrong: '#451A03',
    obstacleFillWeak: '#29120A',
    obstacleStrokeStrong: '#FB923C',
    obstacleStrokeWeak: '#FBBF24',
    obstacleFacet: 'rgba(251, 146, 60, 0.30)',
    pedeHeadFill: '#EA580C',
    pedeHeadStroke: '#FDE047',
    pedeBodyEven: '#C2410C',
    pedeBodyOdd: '#9A3412',
    pedeBodyStroke: '#FDBA74',
    pedeLegColor: '#FB923C',
    pedeEyeColor: '#FEF9C3',
    bannerBorder: 'rgba(251, 146, 60, 0.65)',
    bannerSubColor: '#FDBA74',
  },
  NEBULA: {
    skyStops: ['#110724', '#1E0D3B', '#2E1065'],
    glowColor: 'rgba(217, 70, 239, 0.15)',
    glowSecondary: 'rgba(163, 230, 53, 0.06)',
    motif: 'SPORES',
    particleColor: '240, 171, 252',
    obstacleShape: 'HEX_CORAL',
    obstacleFillStrong: '#581C87',
    obstacleFillWeak: '#3B0764',
    obstacleStrokeStrong: '#E879F9',
    obstacleStrokeWeak: '#F0ABFC',
    obstacleFacet: 'rgba(232, 121, 249, 0.28)',
    pedeHeadFill: '#65A30D',
    pedeHeadStroke: '#D9F99D',
    pedeBodyEven: '#4D7C0F',
    pedeBodyOdd: '#7E22CE',
    pedeBodyStroke: '#BEF264',
    pedeLegColor: '#A3E635',
    pedeEyeColor: '#FDE047',
    bannerBorder: 'rgba(232, 121, 249, 0.6)',
    bannerSubColor: '#F0ABFC',
  },
  CRYO: {
    skyStops: ['#041526', '#0A2540', '#0F3D5E'],
    glowColor: 'rgba(103, 232, 249, 0.14)',
    glowSecondary: 'rgba(191, 219, 254, 0.08)',
    motif: 'AURORA',
    particleColor: '186, 230, 253',
    obstacleShape: 'PRISM_ICE',
    obstacleFillStrong: '#0C4A6E',
    obstacleFillWeak: '#164E63',
    obstacleStrokeStrong: '#67E8F9',
    obstacleStrokeWeak: '#E0F2FE',
    obstacleFacet: 'rgba(224, 242, 254, 0.38)',
    pedeHeadFill: '#0284C7',
    pedeHeadStroke: '#E0F2FE',
    pedeBodyEven: '#0369A1',
    pedeBodyOdd: '#0E7490',
    pedeBodyStroke: '#7DD3FC',
    pedeLegColor: '#BAE6FD',
    pedeEyeColor: '#FFFFFF',
    bannerBorder: 'rgba(103, 232, 249, 0.65)',
    bannerSubColor: '#BAE6FD',
  },
  CYBER: {
    skyStops: ['#09040C', '#16081D', '#240B29'],
    glowColor: 'rgba(244, 63, 94, 0.14)',
    glowSecondary: 'rgba(250, 204, 21, 0.06)',
    motif: 'GRID',
    particleColor: '253, 164, 175',
    obstacleShape: 'MONOLITH',
    obstacleFillStrong: '#3F0D24',
    obstacleFillWeak: '#270A18',
    obstacleStrokeStrong: '#F43F5E',
    obstacleStrokeWeak: '#FB7185',
    obstacleFacet: 'rgba(251, 113, 133, 0.28)',
    pedeHeadFill: '#E11D48',
    pedeHeadStroke: '#FDE047',
    pedeBodyEven: '#BE123C',
    pedeBodyOdd: '#9F1239',
    pedeBodyStroke: '#FDA4AF',
    pedeLegColor: '#FB7185',
    pedeEyeColor: '#FEF08A',
    bannerBorder: 'rgba(244, 63, 94, 0.65)',
    bannerSubColor: '#FDA4AF',
  },
  JUNGLE: {
    skyStops: ['#031612', '#062821', '#0B3B2E'],
    glowColor: 'rgba(52, 211, 153, 0.15)',
    glowSecondary: 'rgba(250, 204, 21, 0.06)',
    motif: 'FIREFLIES',
    particleColor: '190, 242, 100',
    obstacleShape: 'STEPPED_STONE',
    obstacleFillStrong: '#14532D',
    obstacleFillWeak: '#1A2E05',
    obstacleStrokeStrong: '#4ADE80',
    obstacleStrokeWeak: '#A3E635',
    obstacleFacet: 'rgba(250, 204, 21, 0.25)',
    pedeHeadFill: '#16A34A',
    pedeHeadStroke: '#FEF08A',
    pedeBodyEven: '#15803D',
    pedeBodyOdd: '#3F6212',
    pedeBodyStroke: '#86EFAC',
    pedeLegColor: '#FACC15',
    pedeEyeColor: '#FEF9C3',
    bannerBorder: 'rgba(74, 222, 128, 0.6)',
    bannerSubColor: '#BEF264',
  },
  QUANTUM: {
    skyStops: ['#090617', '#130D2B', '#1D1442'],
    glowColor: 'rgba(167, 139, 250, 0.16)',
    glowSecondary: 'rgba(34, 211, 238, 0.08)',
    motif: 'WARP_RINGS',
    particleColor: '196, 181, 253',
    obstacleShape: 'SHARD',
    obstacleFillStrong: '#312E81',
    obstacleFillWeak: '#1E1B4B',
    obstacleStrokeStrong: '#A78BFA',
    obstacleStrokeWeak: '#C4B5FD',
    obstacleFacet: 'rgba(233, 213, 255, 0.35)',
    pedeHeadFill: '#7C3AED',
    pedeHeadStroke: '#67E8F9',
    pedeBodyEven: '#6D28D9',
    pedeBodyOdd: '#4338CA',
    pedeBodyStroke: '#C4B5FD',
    pedeLegColor: '#22D3EE',
    pedeEyeColor: '#F0FDFA',
    bannerBorder: 'rgba(167, 139, 250, 0.65)',
    bannerSubColor: '#DDD6FE',
  },
  DESERT: {
    skyStops: ['#211106', '#3A1E0A', '#5C2F0E'],
    glowColor: 'rgba(245, 158, 11, 0.15)',
    glowSecondary: 'rgba(217, 119, 6, 0.08)',
    motif: 'SAND',
    particleColor: '253, 224, 71',
    obstacleShape: 'MESA',
    obstacleFillStrong: '#78350F',
    obstacleFillWeak: '#451A03',
    obstacleStrokeStrong: '#F59E0B',
    obstacleStrokeWeak: '#FCD34D',
    obstacleFacet: 'rgba(253, 230, 138, 0.25)',
    pedeHeadFill: '#D97706',
    pedeHeadStroke: '#FEF08A',
    pedeBodyEven: '#B45309',
    pedeBodyOdd: '#991B1B',
    pedeBodyStroke: '#FBBF24',
    pedeLegColor: '#F59E0B',
    pedeEyeColor: '#FEF9C3',
    bannerBorder: 'rgba(245, 158, 11, 0.65)',
    bannerSubColor: '#FDE68A',
  },
  MAGMA: {
    skyStops: ['#0A0608', '#1C0A0C', '#330B0D'],
    glowColor: 'rgba(239, 68, 68, 0.17)',
    glowSecondary: 'rgba(251, 146, 60, 0.10)',
    motif: 'ECLIPSE',
    particleColor: '251, 146, 60',
    obstacleShape: 'BASALT_LAVA',
    obstacleFillStrong: '#291518',
    obstacleFillWeak: '#1C1113',
    obstacleStrokeStrong: '#EF4444',
    obstacleStrokeWeak: '#F97316',
    obstacleFacet: 'rgba(251, 146, 60, 0.45)',
    pedeHeadFill: '#DC2626',
    pedeHeadStroke: '#FDBA74',
    pedeBodyEven: '#7F1D1D',
    pedeBodyOdd: '#27272A',
    pedeBodyStroke: '#F87171',
    pedeLegColor: '#FB923C',
    pedeEyeColor: '#FEF08A',
    bannerBorder: 'rgba(239, 68, 68, 0.65)',
    bannerSubColor: '#FCA5A5',
  },
};

function drawBiomeBackdrop(
  ctx: CanvasRenderingContext2D,
  world: WorldSnapshot,
  theme: BiomeTheme,
  timeSec: number,
) {
  const isHoriz = world.orientation === 'HORIZONTAL';

  // 1. Sky gradient
  const bg = isHoriz
    ? ctx.createLinearGradient(0, 0, WORLD_WIDTH, 0)
    : ctx.createLinearGradient(0, 0, 0, WORLD_HEIGHT);
  bg.addColorStop(0, theme.skyStops[0]);
  bg.addColorStop(0.55, theme.skyStops[1]);
  bg.addColorStop(1, theme.skyStops[2]);
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, WORLD_WIDTH, WORLD_HEIGHT);

  // 2. Atmospheric radial glow
  const gx = isHoriz ? WORLD_WIDTH * 0.78 : WORLD_WIDTH * 0.5;
  const gy = isHoriz ? WORLD_HEIGHT * 0.5 : 150;
  const nebula = ctx.createRadialGradient(gx, gy, 24, gx, gy, 420);
  nebula.addColorStop(0, theme.glowColor);
  nebula.addColorStop(0.55, theme.glowSecondary);
  nebula.addColorStop(1, 'rgba(0, 0, 0, 0)');
  ctx.fillStyle = nebula;
  ctx.fillRect(0, 0, WORLD_WIDTH, WORLD_HEIGHT);

  // 3. Signature motif overlays
  if (theme.motif === 'GRID') {
    ctx.save();
    ctx.strokeStyle = 'rgba(244, 63, 94, 0.14)';
    ctx.lineWidth = 1;
    const scrollY = (timeSec * 42) % 42;
    for (let y = scrollY; y < WORLD_HEIGHT; y += 42) {
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(WORLD_WIDTH, y);
      ctx.stroke();
    }
    const cx = WORLD_WIDTH / 2;
    for (let offset = -5; offset <= 5; offset++) {
      ctx.beginPath();
      ctx.moveTo(cx + offset * 48, 0);
      ctx.lineTo(cx + offset * 96, WORLD_HEIGHT);
      ctx.stroke();
    }
    ctx.restore();
  } else if (theme.motif === 'AURORA') {
    ctx.save();
    for (let band = 0; band < 3; band++) {
      ctx.strokeStyle =
        band === 0
          ? 'rgba(103, 232, 249, 0.12)'
          : band === 1
          ? 'rgba(52, 211, 153, 0.09)'
          : 'rgba(191, 219, 254, 0.08)';
      ctx.lineWidth = 24;
      ctx.beginPath();
      for (let x = 0; x <= WORLD_WIDTH; x += 24) {
        const y =
          140 +
          band * 240 +
          Math.sin(x * 0.012 + timeSec * (0.9 + band * 0.25) + band) * 32;
        if (x === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      }
      ctx.stroke();
    }
    ctx.restore();
  } else if (theme.motif === 'WARP_RINGS') {
    ctx.save();
    for (let i = 0; i < 6; i++) {
      const phase = ((timeSec * 0.28 + i / 6) % 1);
      const radius = 30 + phase * 420;
      ctx.strokeStyle = `rgba(167, 139, 250, ${(0.22 * (1 - phase)).toFixed(3)})`;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(WORLD_WIDTH / 2, WORLD_HEIGHT * 0.34, radius, 0, Math.PI * 2);
      ctx.stroke();
    }
    ctx.restore();
  } else if (theme.motif === 'ECLIPSE') {
    ctx.save();
    const ex = WORLD_WIDTH / 2;
    const ey = 175;
    const pulse = 1 + Math.sin(timeSec * 2.2) * 0.05;
    const corona = ctx.createRadialGradient(ex, ey, 42, ex, ey, 140 * pulse);
    corona.addColorStop(0, 'rgba(251, 146, 60, 0.55)');
    corona.addColorStop(0.5, 'rgba(239, 68, 68, 0.22)');
    corona.addColorStop(1, 'rgba(0, 0, 0, 0)');
    ctx.fillStyle = corona;
    ctx.beginPath();
    ctx.arc(ex, ey, 145 * pulse, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = '#090406';
    ctx.strokeStyle = 'rgba(251, 146, 60, 0.85)';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(ex, ey, 50, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.restore();
  }

  // 4. Parallax particles scrolling along stage direction
  for (const s of stars) {
    const px = isHoriz
      ? (WORLD_WIDTH - ((s.x + timeSec * s.speed * 1.45) % WORLD_WIDTH))
      : s.x;
    const py = isHoriz
      ? s.y
      : (s.y + timeSec * s.speed) % WORLD_HEIGHT;
    const twinkle = s.alpha * (0.72 + 0.28 * Math.sin(timeSec * 3.2 + s.x));
    ctx.fillStyle = `rgba(${theme.particleColor}, ${twinkle.toFixed(2)})`;

    if (theme.motif === 'WIND' || theme.motif === 'SAND') {
      const len = theme.motif === 'WIND' ? 16 + s.size * 8 : 10 + s.size * 5;
      ctx.fillRect(px, py, len, Math.max(1.2, s.size * 0.7));
    } else if (theme.motif === 'SPORES' || theme.motif === 'FIREFLIES') {
      const drift = Math.sin(timeSec * 2.1 + s.x) * 8;
      ctx.beginPath();
      ctx.arc(px + (isHoriz ? 0 : drift), py + (isHoriz ? drift : 0), s.size * 1.45, 0, Math.PI * 2);
      ctx.fill();
    } else {
      ctx.beginPath();
      ctx.arc(px, py, s.size, 0, Math.PI * 2);
      ctx.fill();
    }
  }
}

function drawObstacle(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  r: number,
  poisoned: boolean,
  hp: number,
  theme: BiomeTheme,
) {
  ctx.save();
  ctx.translate(cx, cy);

  if (poisoned) {
    ctx.fillStyle = '#A855F7';
    ctx.strokeStyle = '#F0ABFC';
  } else {
    ctx.fillStyle = hp >= 3 ? theme.obstacleFillStrong : theme.obstacleFillWeak;
    ctx.strokeStyle = hp >= 3 ? theme.obstacleStrokeStrong : theme.obstacleStrokeWeak;
  }
  ctx.lineWidth = 2;

  switch (theme.obstacleShape) {
    case 'JAGGED_ROCK': {
      ctx.beginPath();
      ctx.moveTo(0, -r * 1.05);
      ctx.lineTo(r * 0.75, -r * 0.6);
      ctx.lineTo(r * 1.02, 0.15 * r);
      ctx.lineTo(r * 0.55, r * 0.92);
      ctx.lineTo(-r * 0.62, r * 0.85);
      ctx.lineTo(-r * 0.98, -r * 0.15);
      ctx.lineTo(-r * 0.52, -r * 0.78);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.strokeStyle = poisoned ? 'rgba(240, 171, 252, 0.45)' : theme.obstacleFacet;
      ctx.beginPath();
      ctx.moveTo(-r * 0.4, -r * 0.35);
      ctx.lineTo(r * 0.35, r * 0.25);
      ctx.stroke();
      break;
    }
    case 'HEX_CORAL': {
      ctx.beginPath();
      for (let i = 0; i < 6; i++) {
        const a = (Math.PI / 3) * i - Math.PI / 6;
        const px = Math.cos(a) * r;
        const py = Math.sin(a) * r;
        if (i === 0) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      }
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = poisoned ? 'rgba(240, 171, 252, 0.45)' : theme.obstacleFacet;
      ctx.beginPath();
      ctx.arc(0, 0, r * 0.38, 0, Math.PI * 2);
      ctx.fill();
      break;
    }
    case 'PRISM_ICE': {
      ctx.beginPath();
      ctx.moveTo(0, -r * 1.1);
      ctx.lineTo(r * 0.95, 0);
      ctx.lineTo(0, r * 1.1);
      ctx.lineTo(-r * 0.95, 0);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = poisoned ? 'rgba(240, 171, 252, 0.45)' : theme.obstacleFacet;
      ctx.beginPath();
      ctx.moveTo(0, -r * 0.75);
      ctx.lineTo(r * 0.48, 0);
      ctx.lineTo(0, r * 0.35);
      ctx.lineTo(-r * 0.48, 0);
      ctx.closePath();
      ctx.fill();
      break;
    }
    case 'MONOLITH': {
      ctx.beginPath();
      ctx.roundRect(-r * 0.85, -r * 0.95, r * 1.7, r * 1.9, 3);
      ctx.fill();
      ctx.stroke();
      ctx.strokeStyle = poisoned ? 'rgba(240, 171, 252, 0.45)' : theme.obstacleFacet;
      ctx.lineWidth = 1.6;
      ctx.strokeRect(-r * 0.45, -r * 0.52, r * 0.9, r * 1.04);
      break;
    }
    case 'STEPPED_STONE': {
      ctx.beginPath();
      ctx.roundRect(-r * 0.92, -r * 0.85, r * 1.84, r * 1.7, 6);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = poisoned ? 'rgba(240, 171, 252, 0.4)' : theme.obstacleFacet;
      ctx.fillRect(-r * 0.55, -r * 0.45, r * 1.1, r * 0.35);
      ctx.fillRect(-r * 0.4, r * 0.1, r * 0.8, r * 0.3);
      break;
    }
    case 'SHARD': {
      ctx.beginPath();
      ctx.moveTo(-r * 0.25, -r * 1.12);
      ctx.lineTo(r * 0.85, -r * 0.2);
      ctx.lineTo(r * 0.35, r * 1.02);
      ctx.lineTo(-r * 0.88, r * 0.42);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = poisoned ? 'rgba(240, 171, 252, 0.45)' : theme.obstacleFacet;
      ctx.beginPath();
      ctx.moveTo(-r * 0.1, -r * 0.65);
      ctx.lineTo(r * 0.4, -r * 0.05);
      ctx.lineTo(-r * 0.2, r * 0.45);
      ctx.closePath();
      ctx.fill();
      break;
    }
    case 'MESA': {
      ctx.beginPath();
      ctx.moveTo(-r * 0.62, -r * 0.82);
      ctx.lineTo(r * 0.62, -r * 0.82);
      ctx.lineTo(r * 0.98, r * 0.82);
      ctx.lineTo(-r * 0.98, r * 0.82);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = poisoned ? 'rgba(240, 171, 252, 0.4)' : theme.obstacleFacet;
      ctx.fillRect(-r * 0.58, -r * 0.18, r * 1.16, r * 0.26);
      break;
    }
    case 'BASALT_LAVA': {
      ctx.beginPath();
      ctx.moveTo(-r * 0.5, -r * 0.95);
      ctx.lineTo(r * 0.55, -r * 0.88);
      ctx.lineTo(r * 0.96, -r * 0.1);
      ctx.lineTo(r * 0.68, r * 0.9);
      ctx.lineTo(-r * 0.58, r * 0.92);
      ctx.lineTo(-r * 0.95, r * 0.08);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.strokeStyle = poisoned ? '#F0ABFC' : theme.obstacleFacet;
      ctx.lineWidth = 1.8;
      ctx.beginPath();
      ctx.moveTo(-r * 0.45, -r * 0.45);
      ctx.lineTo(0, 0);
      ctx.lineTo(r * 0.5, -r * 0.2);
      ctx.moveTo(0, 0);
      ctx.lineTo(-r * 0.15, r * 0.58);
      ctx.stroke();
      break;
    }
    case 'CRYSTAL':
    default: {
      ctx.beginPath();
      ctx.moveTo(0, -r);
      ctx.lineTo(r * 0.88, -r * 0.35);
      ctx.lineTo(r * 0.65, r * 0.85);
      ctx.lineTo(-r * 0.65, r * 0.85);
      ctx.lineTo(-r * 0.88, -r * 0.35);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = poisoned ? 'rgba(240, 171, 252, 0.35)' : theme.obstacleFacet;
      ctx.beginPath();
      ctx.moveTo(0, -r * 0.7);
      ctx.lineTo(r * 0.45, -r * 0.15);
      ctx.lineTo(0, r * 0.45);
      ctx.lineTo(-r * 0.45, -r * 0.15);
      ctx.closePath();
      ctx.fill();
      break;
    }
  }

  ctx.restore();
}

export function renderWorld(
  ctx: CanvasRenderingContext2D,
  world: WorldSnapshot,
  timeSec: number,
  localPlayerId?: 1 | 2,
) {
  const theme = BIOME_THEMES[world.biome] ?? BIOME_THEMES.ORBIT;
  const isHoriz = world.orientation === 'HORIZONTAL';

  // 1 & 2. Biome sky, glow, atmospheric motifs & directional particles
  drawBiomeBackdrop(ctx, world, theme, timeSec);

  // 3. In Local 2P mode, draw touch-zone split divider
  if (world.mode === 'LOCAL_2P') {
    ctx.save();
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.12)';
    ctx.lineWidth = 1.5;
    ctx.setLineDash([8, 8]);

    if (isHoriz) {
      ctx.beginPath();
      ctx.moveTo(12, WORLD_HEIGHT / 2);
      ctx.lineTo(WORLD_WIDTH * 0.48, WORLD_HEIGHT / 2);
      ctx.stroke();

      ctx.font = '600 11px "Plus Jakarta Sans", sans-serif';
      ctx.textAlign = 'left';
      ctx.fillStyle = 'rgba(34, 211, 238, 0.48)';
      ctx.fillText('P1 ZONE (TOP)', 16, WORLD_HEIGHT / 2 - 12);

      ctx.fillStyle = 'rgba(251, 146, 60, 0.48)';
      ctx.fillText('P2 ZONE (BOTTOM)', 16, WORLD_HEIGHT / 2 + 22);
    } else {
      ctx.beginPath();
      ctx.moveTo(WORLD_WIDTH / 2, WORLD_HEIGHT - 160);
      ctx.lineTo(WORLD_WIDTH / 2, WORLD_HEIGHT - 12);
      ctx.stroke();

      ctx.font = '600 11px "Plus Jakarta Sans", sans-serif';
      ctx.fillStyle = 'rgba(34, 211, 238, 0.48)';
      ctx.textAlign = 'left';
      ctx.fillText('P1 DRAG ZONE', 18, WORLD_HEIGHT - 12);

      ctx.fillStyle = 'rgba(251, 146, 60, 0.48)';
      ctx.textAlign = 'right';
      ctx.fillText('P2 DRAG ZONE', WORLD_WIDTH - 18, WORLD_HEIGHT - 12);
    }
    ctx.restore();
  }

  // 4. World Obstacles (crystals / rocks / coral / icebergs / monoliths / mesas / basalt)
  for (const c of world.crystals) {
    const cx = c.col * CELL_SIZE + CELL_SIZE / 2;
    const cy = c.row * CELL_SIZE + CELL_SIZE / 2;
    const scale = 0.55 + (c.hp / c.maxHp) * 0.45;
    const r = 12 * scale;
    drawObstacle(ctx, cx, cy, r, c.poisoned, c.hp, theme);
  }

  // 5. Power-Ups
  for (const pu of world.powerUps) {
    ctx.save();
    ctx.translate(pu.x, pu.y);
    const pulse = 1 + 0.08 * Math.sin(timeSec * 8);
    ctx.scale(pulse, pulse);

    const colorMap = {
      TRIPLE: '#22D3EE',
      RAPID: '#FBBF24',
      SHIELD: '#34D399',
      HEART: '#FB7185',
    };
    const labelMap = {
      TRIPLE: '3X',
      RAPID: '⚡',
      SHIELD: '◈',
      HEART: '♥',
    };
    const col = colorMap[pu.kind];

    ctx.fillStyle = 'rgba(15, 23, 42, 0.9)';
    ctx.strokeStyle = col;
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.arc(0, 0, pu.radius, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = col;
    ctx.font = '700 13px "Outfit", sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(labelMap[pu.kind], 0, 1);
    ctx.restore();
  }

  // 5b. Floating Math Bonus Capsules (optional fly-into bonuses)
  for (const drop of world.mathDrops) {
    ctx.save();
    ctx.translate(drop.x, drop.y);
    const pulse = 1 + 0.04 * Math.sin(timeSec * 6);
    ctx.scale(pulse, pulse);

    const iconMap = {
      TRIPLE: '3X',
      RAPID: '⚡',
      SHIELD: '◈',
      HEART: '♥',
    };
    const expr = drop.prompt.expression.replace(' = ?', '');
    const label = `${iconMap[drop.reward]} ${expr}`;

    ctx.fillStyle = 'rgba(17, 24, 46, 0.94)';
    ctx.strokeStyle = '#FDE047';
    ctx.lineWidth = 2.4;
    ctx.beginPath();
    ctx.roundRect(-58, -18, 116, 36, 18);
    ctx.fill();
    ctx.stroke();

    ctx.font = '700 15px "Outfit", sans-serif';
    ctx.fillStyle = '#FEF08A';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(label, 0, 1);
    ctx.restore();
  }

  // 6. Centipede Chains (biome-themed palettes)
  for (const chain of world.centipedes) {
    for (let i = chain.segments.length - 1; i >= 0; i--) {
      const seg = chain.segments[i];
      ctx.save();
      ctx.translate(seg.x, seg.y);
      const wiggle = Math.sin(timeSec * 14 + i * 0.8) * 2.5;

      // Energy legs
      ctx.strokeStyle = seg.diving ? '#F472B6' : theme.pedeLegColor;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(-12, -5 + wiggle * 0.4);
      ctx.lineTo(-16, -9 + wiggle);
      ctx.moveTo(12, -5 - wiggle * 0.4);
      ctx.lineTo(16, -9 - wiggle);
      ctx.moveTo(-12, 5 - wiggle * 0.4);
      ctx.lineTo(-16, 9 - wiggle);
      ctx.moveTo(12, 5 + wiggle * 0.4);
      ctx.lineTo(16, 9 + wiggle);
      ctx.stroke();

      // Segment shell
      const r = seg.isHead ? 13.5 : 11.5;
      ctx.beginPath();
      ctx.arc(0, 0, r, 0, Math.PI * 2);
      if (seg.diving) {
        ctx.fillStyle = '#DB2777';
        ctx.strokeStyle = '#FBCFE8';
      } else if (seg.isHead) {
        ctx.fillStyle = theme.pedeHeadFill;
        ctx.strokeStyle = seg.hp >= 2 ? '#FBBF24' : theme.pedeHeadStroke;
      } else {
        ctx.fillStyle = i % 2 === 0 ? theme.pedeBodyEven : theme.pedeBodyOdd;
        ctx.strokeStyle = seg.hp >= 2 ? '#FBBF24' : theme.pedeBodyStroke;
      }
      ctx.lineWidth = seg.hp >= 2 ? 3.2 : 2.2;
      ctx.fill();
      ctx.stroke();

      if (seg.isHead) {
        const headAngle = isHoriz
          ? seg.diving
            ? Math.PI
            : seg.dy >= 0
            ? Math.PI / 2
            : -Math.PI / 2
          : seg.diving
          ? Math.PI / 2
          : seg.dx >= 0
          ? 0
          : Math.PI;
        ctx.rotate(headAngle);

        ctx.fillStyle = theme.pedeEyeColor;
        ctx.beginPath();
        ctx.arc(5, -4.5, 2.8, 0, Math.PI * 2);
        ctx.arc(5, 4.5, 2.8, 0, Math.PI * 2);
        ctx.fill();

        ctx.strokeStyle = theme.pedeHeadStroke;
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(10, -4);
        ctx.lineTo(17, -7);
        ctx.moveTo(10, 4);
        ctx.lineTo(17, 7);
        ctx.stroke();
      } else {
        ctx.fillStyle = 'rgba(255, 255, 255, 0.45)';
        ctx.beginPath();
        ctx.arc(0, 0, 3.3, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    }
  }

  // 7. Hazards (Spider, Flea, Scorpion)
  for (const hz of world.hazards) {
    ctx.save();
    ctx.translate(hz.x, hz.y);
    if (hz.kind === 'SPIDER') {
      const legWave = Math.sin(timeSec * 18) * 4;
      ctx.strokeStyle = '#FB7185';
      ctx.lineWidth = 2.2;
      for (const side of [-1, 1]) {
        for (const offset of [-6, 0, 6]) {
          ctx.beginPath();
          ctx.moveTo(side * 8, offset * 0.5);
          ctx.lineTo(side * 19, offset + legWave * side);
          ctx.stroke();
        }
      }
      ctx.fillStyle = '#9F1239';
      ctx.strokeStyle = '#FDA4AF';
      ctx.beginPath();
      ctx.arc(0, 0, 11, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#FEF08A';
      ctx.beginPath();
      ctx.arc(-4, -2, 2.3, 0, Math.PI * 2);
      ctx.arc(4, -2, 2.3, 0, Math.PI * 2);
      ctx.fill();
    } else if (hz.kind === 'FLEA') {
      if (isHoriz) ctx.rotate(Math.PI / 2);
      ctx.fillStyle = '#7C3AED';
      ctx.strokeStyle = '#DDD6FE';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(0, 14);
      ctx.lineTo(12, -8);
      ctx.lineTo(0, -14);
      ctx.lineTo(-12, -8);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
    } else {
      // SCORPION
      if (isHoriz) ctx.rotate(Math.PI / 2);
      ctx.fillStyle = '#C026D3';
      ctx.strokeStyle = '#F5D0FE';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.ellipse(0, 0, 16, 9, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#FEF08A';
      ctx.beginPath();
      ctx.arc((isHoriz ? hz.vy : hz.vx) > 0 ? 9 : -9, -2, 2.5, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }

  // 8. Distinct Bosses (Cyber Bee, Titan Beetle, Nebula Tarantula)
  if (world.boss) {
    const boss = world.boss;

    if (boss.actionState === 'TELEGRAPH' || boss.actionState === 'SWOOPING') {
      ctx.save();
      const warnAlpha =
        boss.actionState === 'TELEGRAPH' ? 0.16 + 0.1 * Math.sin(timeSec * 28) : 0.12;
      ctx.fillStyle = `rgba(251, 146, 60, ${warnAlpha.toFixed(2)})`;
      ctx.fillRect(
        boss.x - boss.width * 0.36,
        boss.y,
        boss.width * 0.72,
        WORLD_HEIGHT - boss.y,
      );
      ctx.strokeStyle = 'rgba(251, 146, 60, 0.45)';
      ctx.setLineDash([8, 6]);
      ctx.lineWidth = 2;
      ctx.strokeRect(
        boss.x - boss.width * 0.36,
        boss.y,
        boss.width * 0.72,
        WORLD_HEIGHT - boss.y,
      );
      ctx.restore();
    }

    ctx.save();
    ctx.translate(boss.x, boss.y);

    // Boss HP Bar + Name
    const barW = 210;
    const barH = 9;
    const hpRatio = Math.max(0, boss.hp / boss.maxHp);
    ctx.font = '700 12px "Outfit", sans-serif';
    ctx.fillStyle = '#F8FAFC';
    ctx.textAlign = 'center';
    ctx.fillText(boss.name.toUpperCase(), 0, -boss.height / 2 - 28);

    ctx.fillStyle = 'rgba(15, 23, 42, 0.9)';
    ctx.fillRect(-barW / 2, -boss.height / 2 - 20, barW, barH);
    ctx.fillStyle = boss.phase === 2 ? '#FB923C' : '#F43F5E';
    ctx.fillRect(-barW / 2 + 1, -boss.height / 2 - 19, (barW - 2) * hpRatio, barH - 2);
    ctx.strokeStyle = 'rgba(255,255,255,0.35)';
    ctx.lineWidth = 1;
    ctx.strokeRect(-barW / 2, -boss.height / 2 - 20, barW, barH);

    const flash = boss.hitFlash > 0;

    if (boss.kind === 'BEE') {
      const flap = Math.sin(timeSec * 36) * 8;
      ctx.fillStyle = 'rgba(186, 230, 253, 0.35)';
      ctx.strokeStyle = '#7DD3FC';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.ellipse(-48, -14 + flap * 0.4, 42, 18, -0.35, 0, Math.PI * 2);
      ctx.ellipse(48, -14 + flap * 0.4, 42, 18, 0.35, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = flash ? '#FEF08A' : '#F59E0B';
      ctx.strokeStyle = boss.phase === 2 ? '#F43F5E' : '#FDE047';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.ellipse(0, 0, 56, 32, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = '#1E1B18';
      ctx.fillRect(-34, -22, 12, 44);
      ctx.fillRect(-6, -28, 12, 56);
      ctx.fillRect(22, -22, 12, 44);

      ctx.fillStyle = '#FB7185';
      ctx.beginPath();
      ctx.moveTo(-8, 28);
      ctx.lineTo(0, 44);
      ctx.lineTo(8, 28);
      ctx.closePath();
      ctx.fill();

      ctx.fillStyle = boss.phase === 2 ? '#EF4444' : '#22D3EE';
      ctx.beginPath();
      ctx.arc(-20, 8, 8, 0, Math.PI * 2);
      ctx.arc(20, 8, 8, 0, Math.PI * 2);
      ctx.fill();
    } else if (boss.kind === 'BEETLE') {
      ctx.strokeStyle = '#38BDF8';
      ctx.lineWidth = 3;
      for (const side of [-1, 1]) {
        for (const oy of [-16, 0, 16]) {
          ctx.beginPath();
          ctx.moveTo(side * 44, oy);
          ctx.lineTo(side * 76, oy + 8);
          ctx.stroke();
        }
      }

      ctx.fillStyle = flash ? '#FEF08A' : boss.phase === 2 ? '#0F766E' : '#1D4ED8';
      ctx.strokeStyle = boss.phase === 2 ? '#34D399' : '#60A5FA';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.ellipse(0, -4, 58, 36, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      ctx.strokeStyle = 'rgba(255,255,255,0.4)';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(0, -38);
      ctx.lineTo(0, 30);
      ctx.stroke();

      ctx.strokeStyle = '#FBBF24';
      ctx.lineWidth = 5;
      ctx.beginPath();
      ctx.moveTo(-22, 24);
      ctx.quadraticCurveTo(-30, 48, -10, 46);
      ctx.moveTo(22, 24);
      ctx.quadraticCurveTo(30, 48, 10, 46);
      ctx.stroke();

      ctx.fillStyle = '#FDE047';
      ctx.beginPath();
      ctx.arc(-18, 18, 6, 0, Math.PI * 2);
      ctx.arc(18, 18, 6, 0, Math.PI * 2);
      ctx.fill();
    } else {
      const wiggle = Math.sin(timeSec * 16) * 5;
      ctx.strokeStyle = flash ? '#FEF08A' : '#C084FC';
      ctx.lineWidth = 3.5;
      for (const side of [-1, 1]) {
        for (let l = 0; l < 4; l++) {
          const baseY = -20 + l * 13;
          const kneeX = side * 66;
          const kneeY = baseY - 12 + (l % 2 === 0 ? wiggle : -wiggle);
          const footX = side * 88;
          const footY = baseY + 14 + (l % 2 === 0 ? -wiggle : wiggle);
          ctx.beginPath();
          ctx.moveTo(side * 34, baseY);
          ctx.lineTo(kneeX, kneeY);
          ctx.lineTo(footX, footY);
          ctx.stroke();
        }
      }

      ctx.fillStyle = flash ? '#FEF08A' : boss.phase === 2 ? '#881337' : '#581C87';
      ctx.strokeStyle = boss.phase === 2 ? '#FB7185' : '#E879F9';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.ellipse(0, -6, 48, 34, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = '#F43F5E';
      ctx.beginPath();
      ctx.moveTo(0, -24);
      ctx.lineTo(12, -8);
      ctx.lineTo(0, 6);
      ctx.lineTo(-12, -8);
      ctx.closePath();
      ctx.fill();

      ctx.fillStyle = '#FEF08A';
      for (const ex of [-16, -7, 0, 7, 16]) {
        ctx.beginPath();
        ctx.arc(ex, 16, ex === 0 ? 4 : 3, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.strokeStyle = '#F8FAFC';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(-12, 26);
      ctx.lineTo(-6, 38);
      ctx.moveTo(12, 26);
      ctx.lineTo(6, 38);
      ctx.stroke();
    }

    ctx.restore();
  }

  // 9. Distinct Boss Projectiles
  for (const bp of world.bossProjectiles) {
    ctx.save();
    ctx.translate(bp.x, bp.y);
    if (bp.kind === 'STINGER') {
      const ang = Math.atan2(bp.vy, bp.vx) - Math.PI / 2;
      ctx.rotate(ang);
      ctx.fillStyle = '#FDE047';
      ctx.strokeStyle = '#F97316';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(0, 12);
      ctx.lineTo(5, -8);
      ctx.lineTo(-5, -8);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
    } else if (bp.kind === 'SHELL') {
      ctx.fillStyle = '#34D399';
      ctx.strokeStyle = '#A7F3D0';
      ctx.lineWidth = 2.2;
      ctx.beginPath();
      ctx.arc(0, 0, bp.radius, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    } else {
      const r = bp.radius;
      const fade = bp.vy === 0 && bp.trappedTimer < 1 ? Math.max(0.3, bp.trappedTimer) : 1;
      ctx.globalAlpha = fade;
      ctx.fillStyle = 'rgba(243, 232, 255, 0.12)';
      ctx.strokeStyle = '#E9D5FF';
      ctx.lineWidth = 1.8;
      ctx.beginPath();
      ctx.arc(0, 0, r, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      for (let i = 0; i < 8; i++) {
        const a = (Math.PI * 2 * i) / 8;
        ctx.beginPath();
        ctx.moveTo(0, 0);
        ctx.lineTo(Math.cos(a) * r, Math.sin(a) * r);
        ctx.stroke();
      }
      ctx.beginPath();
      ctx.arc(0, 0, r * 0.55, 0, Math.PI * 2);
      ctx.stroke();
    }
    ctx.restore();
  }

  // 10. Player Bullets (aligned along flight direction)
  for (const b of world.bullets) {
    ctx.save();
    ctx.translate(b.x, b.y);
    ctx.rotate(Math.atan2(b.vy, b.vx) + Math.PI / 2);
    ctx.fillStyle = b.color;
    ctx.shadowColor = b.color;
    ctx.shadowBlur = 8;
    ctx.fillRect(-2.5, -10, 5, 18);
    ctx.fillStyle = '#FFFFFF';
    ctx.fillRect(-1, -8, 2, 12);
    ctx.restore();
  }

  // 11. Player Starfighters (oriented along stage + 180-deg flipAnim)
  for (const p of world.players) {
    if (!p.alive) continue;
    const blink = p.invulnTimer > 0 && Math.floor(timeSec * 14) % 2 === 0;
    const shipAngle = (isHoriz ? Math.PI / 2 : 0) + p.flipAnim * Math.PI;

    ctx.save();
    ctx.translate(p.x, p.y);
    if (blink) ctx.globalAlpha = 0.45;

    // Rotated starfighter body
    ctx.save();
    ctx.rotate(shipAngle);

    const flameH = 10 + Math.sin(timeSec * 36) * 4;
    ctx.fillStyle = p.id === 1 ? '#38BDF8' : '#FBBF24';
    ctx.beginPath();
    ctx.moveTo(-6, 14);
    ctx.lineTo(0, 14 + flameH);
    ctx.lineTo(6, 14);
    ctx.closePath();
    ctx.fill();

    ctx.fillStyle = p.id === 1 ? '#0E7490' : '#B45309';
    ctx.strokeStyle = p.color;
    ctx.lineWidth = 2.4;
    ctx.beginPath();
    ctx.moveTo(0, -20);
    ctx.lineTo(18, 12);
    ctx.lineTo(7, 8);
    ctx.lineTo(5, 15);
    ctx.lineTo(-5, 15);
    ctx.lineTo(-7, 8);
    ctx.lineTo(-18, 12);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = '#E0F2FE';
    ctx.beginPath();
    ctx.ellipse(0, -3, 4.5, 7.5, 0, 0, Math.PI * 2);
    ctx.fill();

    if (p.facingFlip) {
      ctx.strokeStyle = '#FDE047';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(-5, -24);
      ctx.lineTo(0, -30);
      ctx.lineTo(5, -24);
      ctx.stroke();
    }

    ctx.restore();

    // Unrotated shield bubble
    if (p.shieldTimer > 0) {
      ctx.strokeStyle = 'rgba(52, 211, 153, 0.85)';
      ctx.fillStyle = 'rgba(52, 211, 153, 0.14)';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(0, 0, 26, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    }

    // Unrotated per-life 3-hit hull health meter directly under ship
    const pipW = 8;
    const pipH = 4;
    const pipGap = 3;
    const totalW = p.maxHp * pipW + (p.maxHp - 1) * pipGap;
    const startX = -totalW / 2;
    const fillColor =
      p.hp >= 3 ? '#34D399' : p.hp === 2 ? '#FBBF24' : '#FB7185';
    for (let segIdx = 0; segIdx < p.maxHp; segIdx++) {
      const px = startX + segIdx * (pipW + pipGap);
      ctx.fillStyle = segIdx < p.hp ? fillColor : 'rgba(148, 163, 184, 0.28)';
      ctx.fillRect(px, 23, pipW, pipH);
    }

    if (p.facingFlip) {
      ctx.font = '700 9px "JetBrains Mono", monospace';
      ctx.fillStyle = '#FDE047';
      ctx.textAlign = 'center';
      ctx.fillText('REV', 0, 36);
    } else if (localPlayerId && p.id === localPlayerId && world.mode === 'ONLINE_2P') {
      ctx.font = '700 10px "Plus Jakarta Sans", sans-serif';
      ctx.fillStyle = p.color;
      ctx.textAlign = 'center';
      ctx.fillText('YOU', 0, 37);
    }

    ctx.restore();
  }

  // 12. Particles
  for (const pt of world.particles) {
    const alpha = Math.max(0, pt.life / pt.maxLife);
    ctx.fillStyle = pt.color;
    ctx.globalAlpha = alpha;
    ctx.beginPath();
    ctx.arc(pt.x, pt.y, pt.size * alpha, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;

  // 13. Floating Score Text
  for (const ft of world.floatingTexts) {
    const alpha = Math.max(0, ft.life / ft.maxLife);
    ctx.save();
    ctx.globalAlpha = alpha;
    ctx.font = '700 15px "Outfit", sans-serif';
    ctx.fillStyle = ft.color;
    ctx.textAlign = 'center';
    ctx.fillText(ft.text, ft.x, ft.y);
    ctx.restore();
  }

  // 14. Level Announcement Banner
  if (world.bannerText && world.bannerTimer > 0) {
    ctx.save();
    const alpha = Math.min(1, world.bannerTimer * 2);
    ctx.globalAlpha = alpha;
    ctx.fillStyle = 'rgba(15, 23, 42, 0.88)';
    ctx.strokeStyle = theme.bannerBorder;
    ctx.lineWidth = 1.5;
    const bw = 520;
    const bh = world.bannerSubtext ? 70 : 48;
    const bx = (WORLD_WIDTH - bw) / 2;
    const by = WORLD_HEIGHT * 0.4;
    ctx.beginPath();
    ctx.roundRect(bx, by, bw, bh, 14);
    ctx.fill();
    ctx.stroke();

    ctx.font = '700 20px "Outfit", sans-serif';
    ctx.fillStyle = '#F8FAFC';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(
      world.bannerText,
      WORLD_WIDTH / 2,
      world.bannerSubtext ? by + 24 : by + bh / 2,
    );

    if (world.bannerSubtext) {
      ctx.font = '500 13px "Plus Jakarta Sans", sans-serif';
      ctx.fillStyle = theme.bannerSubColor;
      ctx.fillText(world.bannerSubtext, WORLD_WIDTH / 2, by + 48);
    }
    ctx.restore();
  }
}
