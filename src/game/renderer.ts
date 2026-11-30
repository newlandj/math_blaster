import {
  CELL_SIZE,
  PLAYER_MIN_Y,
  WORLD_HEIGHT,
  WORLD_WIDTH,
} from '../shared/simulation';
import type { WorldSnapshot } from '../shared/types';

interface Star {
  x: number;
  y: number;
  size: number;
  speed: number;
  alpha: number;
}

const stars: Star[] = Array.from({ length: 85 }, (_, i) => ({
  x: ((i * 197) % WORLD_WIDTH),
  y: ((i * 313) % WORLD_HEIGHT),
  size: (i % 3) * 0.7 + 0.9,
  speed: (i % 4) * 10 + 12,
  alpha: 0.25 + ((i * 17) % 60) / 100,
}));

export function renderWorld(
  ctx: CanvasRenderingContext2D,
  world: WorldSnapshot,
  timeSec: number,
  localPlayerId?: 1 | 2,
) {
  // 1. Deep space background
  const bg = ctx.createLinearGradient(0, 0, 0, WORLD_HEIGHT);
  bg.addColorStop(0, '#050814');
  bg.addColorStop(0.65, '#070B19');
  bg.addColorStop(1, '#0C142B');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, WORLD_WIDTH, WORLD_HEIGHT);

  // Subtle top cosmic nebula glow
  const nebula = ctx.createRadialGradient(
    WORLD_WIDTH * 0.5,
    140,
    20,
    WORLD_WIDTH * 0.5,
    140,
    360,
  );
  nebula.addColorStop(0, 'rgba(34, 211, 238, 0.08)');
  nebula.addColorStop(0.5, 'rgba(59, 130, 246, 0.04)');
  nebula.addColorStop(1, 'rgba(7, 11, 25, 0)');
  ctx.fillStyle = nebula;
  ctx.fillRect(0, 0, WORLD_WIDTH, 480);

  // 2. Parallax Starfield
  for (const s of stars) {
    const sy = (s.y + timeSec * s.speed) % WORLD_HEIGHT;
    const twinkle = s.alpha * (0.75 + 0.25 * Math.sin(timeSec * 3 + s.x));
    ctx.fillStyle = `rgba(226, 232, 240, ${twinkle.toFixed(2)})`;
    ctx.beginPath();
    ctx.arc(s.x, sy, s.size, 0, Math.PI * 2);
    ctx.fill();
  }

  // 3. Player defense zone boundary line
  ctx.save();
  ctx.strokeStyle = 'rgba(34, 211, 238, 0.14)';
  ctx.lineWidth = 1.5;
  ctx.setLineDash([8, 8]);
  ctx.beginPath();
  ctx.moveTo(16, PLAYER_MIN_Y - 16);
  ctx.lineTo(WORLD_WIDTH - 16, PLAYER_MIN_Y - 16);
  ctx.stroke();

  // In Local 2P mode, draw subtle left/right touch divider in player zone
  if (world.mode === 'LOCAL_2P') {
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.1)';
    ctx.beginPath();
    ctx.moveTo(WORLD_WIDTH / 2, PLAYER_MIN_Y - 12);
    ctx.lineTo(WORLD_WIDTH / 2, WORLD_HEIGHT - 12);
    ctx.stroke();

    ctx.font = '600 11px "Plus Jakarta Sans", sans-serif';
    ctx.fillStyle = 'rgba(34, 211, 238, 0.45)';
    ctx.textAlign = 'left';
    ctx.fillText('P1 DRAG ZONE', 18, WORLD_HEIGHT - 12);

    ctx.fillStyle = 'rgba(251, 146, 60, 0.45)';
    ctx.textAlign = 'right';
    ctx.fillText('P2 DRAG ZONE', WORLD_WIDTH - 18, WORLD_HEIGHT - 12);
  }
  ctx.restore();

  // 4. Space Crystal Asteroids
  for (const c of world.crystals) {
    const cx = c.col * CELL_SIZE + CELL_SIZE / 2;
    const cy = c.row * CELL_SIZE + CELL_SIZE / 2;
    const scale = 0.55 + (c.hp / c.maxHp) * 0.45;
    const r = 12 * scale;

    ctx.save();
    ctx.translate(cx, cy);
    ctx.beginPath();
    ctx.moveTo(0, -r);
    ctx.lineTo(r * 0.88, -r * 0.35);
    ctx.lineTo(r * 0.65, r * 0.85);
    ctx.lineTo(-r * 0.65, r * 0.85);
    ctx.lineTo(-r * 0.88, -r * 0.35);
    ctx.closePath();

    if (c.poisoned) {
      ctx.fillStyle = '#A855F7';
      ctx.strokeStyle = '#F0ABFC';
    } else {
      ctx.fillStyle = c.hp >= 3 ? '#1E3A5F' : '#1E293B';
      ctx.strokeStyle = c.hp >= 3 ? '#38BDF8' : '#7DD3FC';
    }
    ctx.lineWidth = 2;
    ctx.fill();
    ctx.stroke();

    // Inner facet highlight
    ctx.fillStyle = c.poisoned ? 'rgba(240, 171, 252, 0.35)' : 'rgba(125, 211, 252, 0.25)';
    ctx.beginPath();
    ctx.moveTo(0, -r * 0.7);
    ctx.lineTo(r * 0.45, -r * 0.15);
    ctx.lineTo(0, r * 0.45);
    ctx.lineTo(-r * 0.45, -r * 0.15);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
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

  // 6. Centipede Chains
  for (const chain of world.centipedes) {
    // Draw from tail to head so heads render on top
    for (let i = chain.segments.length - 1; i >= 0; i--) {
      const seg = chain.segments[i];
      ctx.save();
      ctx.translate(seg.x, seg.y);
      const wiggle = Math.sin(timeSec * 14 + i * 0.8) * 2.5;

      // Little energy legs
      ctx.strokeStyle = seg.diving ? '#F472B6' : '#34D399';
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
        ctx.fillStyle = '#059669';
        ctx.strokeStyle = '#6EE7B7';
      } else {
        ctx.fillStyle = i % 2 === 0 ? '#0F766E' : '#115E59';
        ctx.strokeStyle = '#2DD4BF';
      }
      ctx.lineWidth = 2.2;
      ctx.fill();
      ctx.stroke();

      if (seg.isHead) {
        // Glowing eyes + mandibles facing dx
        const eyeX = seg.dx * 5;
        ctx.fillStyle = '#FEF08A';
        ctx.beginPath();
        ctx.arc(eyeX, -4.5, 2.8, 0, Math.PI * 2);
        ctx.arc(eyeX, 4.5, 2.8, 0, Math.PI * 2);
        ctx.fill();

        ctx.strokeStyle = '#A7F3D0';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(seg.dx * 10, -4);
        ctx.lineTo(seg.dx * 17, -7);
        ctx.moveTo(seg.dx * 10, 4);
        ctx.lineTo(seg.dx * 17, 7);
        ctx.stroke();
      } else {
        // Core dot
        ctx.fillStyle = 'rgba(167, 243, 208, 0.55)';
        ctx.beginPath();
        ctx.arc(0, 0, 3.5, 0, Math.PI * 2);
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
      ctx.fillStyle = '#C026D3';
      ctx.strokeStyle = '#F5D0FE';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.ellipse(0, 0, 16, 9, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#FEF08A';
      ctx.beginPath();
      ctx.arc(hz.vx > 0 ? 9 : -9, -2, 2.5, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }

  // 8. Mothership Boss
  if (world.boss) {
    const boss = world.boss;
    ctx.save();
    ctx.translate(boss.x, boss.y);

    // Boss HP Bar
    const barW = 210;
    const barH = 9;
    const hpRatio = Math.max(0, boss.hp / boss.maxHp);
    ctx.fillStyle = 'rgba(15, 23, 42, 0.9)';
    ctx.fillRect(-barW / 2, -boss.height / 2 - 22, barW, barH);
    ctx.fillStyle = boss.phase === 2 ? '#FB923C' : '#F43F5E';
    ctx.fillRect(-barW / 2 + 1, -boss.height / 2 - 21, (barW - 2) * hpRatio, barH - 2);
    ctx.strokeStyle = 'rgba(255,255,255,0.35)';
    ctx.lineWidth = 1;
    ctx.strokeRect(-barW / 2, -boss.height / 2 - 22, barW, barH);

    // Winged Mothership Hull
    ctx.fillStyle = boss.hitFlash > 0 ? '#FEF08A' : boss.phase === 2 ? '#9A3412' : '#4C1D95';
    ctx.strokeStyle = boss.phase === 2 ? '#FB923C' : '#C084FC';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(0, -boss.height / 2);
    ctx.lineTo(boss.width / 2, -8);
    ctx.lineTo(boss.width * 0.34, boss.height / 2);
    ctx.lineTo(-boss.width * 0.34, boss.height / 2);
    ctx.lineTo(-boss.width / 2, -8);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Pulsing Reactor Core
    const corePulse = 14 + Math.sin(timeSec * 10) * 3;
    ctx.fillStyle = boss.phase === 2 ? '#FDE047' : '#22D3EE';
    ctx.beginPath();
    ctx.arc(0, 4, corePulse, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = '#0F172A';
    ctx.beginPath();
    ctx.arc(-28, -6, 6, 0, Math.PI * 2);
    ctx.arc(28, -6, 6, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  // 9. Boss Projectiles
  for (const bp of world.bossProjectiles) {
    ctx.save();
    ctx.translate(bp.x, bp.y);
    ctx.fillStyle = '#FB923C';
    ctx.strokeStyle = '#FEF08A';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(0, 0, bp.radius, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.restore();
  }

  // 10. Player Bullets
  for (const b of world.bullets) {
    ctx.save();
    ctx.translate(b.x, b.y);
    ctx.fillStyle = b.color;
    ctx.shadowColor = b.color;
    ctx.shadowBlur = 8;
    ctx.fillRect(-2.5, -10, 5, 18);
    ctx.fillStyle = '#FFFFFF';
    ctx.fillRect(-1, -8, 2, 12);
    ctx.restore();
  }

  // 11. Player Starfighters
  for (const p of world.players) {
    if (!p.alive) continue;
    const blink = p.invulnTimer > 0 && Math.floor(timeSec * 14) % 2 === 0;
    ctx.save();
    ctx.translate(p.x, p.y);
    if (blink) ctx.globalAlpha = 0.45;

    // Thruster flame
    const flameH = 10 + Math.sin(timeSec * 36) * 4;
    ctx.fillStyle = p.id === 1 ? '#38BDF8' : '#FBBF24';
    ctx.beginPath();
    ctx.moveTo(-6, 14);
    ctx.lineTo(0, 14 + flameH);
    ctx.lineTo(6, 14);
    ctx.closePath();
    ctx.fill();

    // Ship wings & fuselage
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

    // Cockpit canopy
    ctx.fillStyle = '#E0F2FE';
    ctx.beginPath();
    ctx.ellipse(0, -3, 4.5, 7.5, 0, 0, Math.PI * 2);
    ctx.fill();

    // Shield bubble
    if (p.shieldTimer > 0) {
      ctx.strokeStyle = 'rgba(52, 211, 153, 0.85)';
      ctx.fillStyle = 'rgba(52, 211, 153, 0.14)';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(0, 0, 26, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    }

    // Online co-op indicator ring for local player
    if (localPlayerId && p.id === localPlayerId && world.mode === 'ONLINE_2P') {
      ctx.font = '700 10px "Plus Jakarta Sans", sans-serif';
      ctx.fillStyle = p.color;
      ctx.textAlign = 'center';
      ctx.fillText('YOU', 0, 32);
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

  // 14. Wave Banner
  if (world.bannerText && world.bannerTimer > 0) {
    ctx.save();
    const alpha = Math.min(1, world.bannerTimer * 2);
    ctx.globalAlpha = alpha;
    ctx.fillStyle = 'rgba(15, 23, 42, 0.82)';
    ctx.strokeStyle = 'rgba(34, 211, 238, 0.45)';
    ctx.lineWidth = 1.5;
    const bw = 460;
    const bh = 46;
    const bx = (WORLD_WIDTH - bw) / 2;
    const by = WORLD_HEIGHT * 0.42;
    ctx.beginPath();
    ctx.roundRect(bx, by, bw, bh, 12);
    ctx.fill();
    ctx.stroke();

    ctx.font = '700 20px "Outfit", sans-serif';
    ctx.fillStyle = '#F8FAFC';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(world.bannerText, WORLD_WIDTH / 2, by + bh / 2);
    ctx.restore();
  }
}
