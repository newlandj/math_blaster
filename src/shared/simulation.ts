import {
  createInitialMathState,
  evaluateMathAnswer,
  startMathChallenge,
} from './mathEngine';
import type {
  BossState,
  Bullet,
  CentipedeChain,
  CentipedeSegment,
  Crystal,
  GameMode,
  GameSoundEvent,
  Hazard,
  PlayerInputPayload,
  PlayerState,
  PowerUp,
  PowerUpKind,
  WorldSnapshot,
} from './types';

export const WORLD_WIDTH = 720;
export const WORLD_HEIGHT = 840;
export const CELL_SIZE = 30;
export const GRID_COLS = WORLD_WIDTH / CELL_SIZE; // 24
export const GRID_ROWS = WORLD_HEIGHT / CELL_SIZE; // 28
export const PLAYER_MIN_Y = 24;
export const PLAYER_MAX_Y = WORLD_HEIGHT - 24; // 816
export const PLAYER_MIN_X = 24;
export const PLAYER_MAX_X = WORLD_WIDTH - 24;
const SPIDER_MIN_Y = 18 * CELL_SIZE; // 540
const SEGMENT_SPACING = 26;

let uidCounter = 1;
function nextId(prefix: string): string {
  uidCounter += 1;
  return `${prefix}-${uidCounter}`;
}

function clamp(val: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, val));
}

function cellKey(col: number, row: number): string {
  return `${col},${row}`;
}

function toCol(x: number): number {
  return clamp(Math.floor(x / CELL_SIZE), 0, GRID_COLS - 1);
}

function toRow(y: number): number {
  return clamp(Math.floor(y / CELL_SIZE), 0, GRID_ROWS - 1);
}

function createPlayers(mode: GameMode, names?: [string?, string?]): PlayerState[] {
  if (mode === 'SOLO') {
    return [
      {
        id: 1,
        name: names?.[0] || 'Pilot 1',
        x: WORLD_WIDTH / 2,
        y: WORLD_HEIGHT - 60,
        targetX: WORLD_WIDTH / 2,
        targetY: WORLD_HEIGHT - 60,
        firing: false,
        fireCooldown: 0,
        lives: 3,
        maxLives: 5,
        shieldTimer: 2.5,
        invulnTimer: 2.5,
        weaponType: 'STANDARD',
        weaponTimer: 0,
        score: 0,
        color: '#22D3EE',
        alive: true,
      },
    ];
  }

  return [
    {
      id: 1,
      name: names?.[0] || 'Pilot 1',
      x: WORLD_WIDTH * 0.3,
      y: WORLD_HEIGHT - 60,
      targetX: WORLD_WIDTH * 0.3,
      targetY: WORLD_HEIGHT - 60,
      firing: false,
      fireCooldown: 0,
      lives: 3,
      maxLives: 5,
      shieldTimer: 2.5,
      invulnTimer: 2.5,
      weaponType: 'STANDARD',
      weaponTimer: 0,
      score: 0,
      color: '#22D3EE',
      alive: true,
    },
    {
      id: 2,
      name: names?.[1] || 'Pilot 2',
      x: WORLD_WIDTH * 0.7,
      y: WORLD_HEIGHT - 60,
      targetX: WORLD_WIDTH * 0.7,
      targetY: WORLD_HEIGHT - 60,
      firing: false,
      fireCooldown: 0,
      lives: 3,
      maxLives: 5,
      shieldTimer: 2.5,
      invulnTimer: 2.5,
      weaponType: 'STANDARD',
      weaponTimer: 0,
      score: 0,
      color: '#FB923C',
      alive: true,
    },
  ];
}

function generateCrystalField(existing?: Crystal[]): Crystal[] {
  const map = new Map<string, Crystal>();
  if (existing) {
    for (const c of existing) {
      map.set(c.key, { ...c, poisoned: false });
    }
  }
  const targetCount = 14;
  let attempts = 0;
  while (map.size < targetCount && attempts < 200) {
    attempts++;
    const col = Math.floor(Math.random() * GRID_COLS);
    const row = 2 + Math.floor(Math.random() * 18); // rows 2..19
    const key = cellKey(col, row);
    if (!map.has(key)) {
      map.set(key, {
        key,
        col,
        row,
        hp: 4,
        maxHp: 4,
        poisoned: false,
      });
    }
  }
  return Array.from(map.values());
}

function spawnCentipedeChain(
  length: number,
  speed: number,
  startRow = 1,
  dx: 1 | -1 = 1,
): CentipedeChain {
  const segments: CentipedeSegment[] = [];
  const headX =
    dx === 1
      ? clamp(24 + (length - 1) * SEGMENT_SPACING, 24, WORLD_WIDTH - 24)
      : clamp(WORLD_WIDTH - 24 - (length - 1) * SEGMENT_SPACING, 24, WORLD_WIDTH - 24);
  for (let i = 0; i < length; i++) {
    const x = clamp(headX - dx * i * SEGMENT_SPACING, 16, WORLD_WIDTH - 16);
    const y = startRow * CELL_SIZE + CELL_SIZE / 2;
    segments.push({
      id: nextId('seg'),
      x,
      y,
      dx,
      dy: 1,
      isHead: i === 0,
      diving: false,
      targetRowY: null,
      hp: 1,
    });
  }
  return {
    id: nextId('chain'),
    segments,
    speed,
  };
}

function spawnBoss(wave: number): BossState {
  const tier = Math.floor(wave / 3);
  const maxHp = 26 + tier * 14;
  return {
    name: tier === 1 ? 'Starpede Queen' : `Omega Mothership Mk.${tier}`,
    x: WORLD_WIDTH / 2,
    y: 112,
    vx: 115 + tier * 18,
    width: 196,
    height: 76,
    hp: maxHp,
    maxHp,
    phase: 1,
    attackTimer: 1.4,
    droneTimer: 5.5,
    hitFlash: 0,
  };
}

export function isBossWave(wave: number): boolean {
  return wave > 0 && wave % 3 === 0;
}

export function createNewWorld(
  mode: GameMode,
  names?: [string?, string?],
): WorldSnapshot {
  const players = createPlayers(mode, names);
  const wave = 1;
  return {
    mode,
    phase: 'PLAYING',
    players,
    centipedes: [spawnCentipedeChain(10, 145, 1, 1)],
    crystals: generateCrystalField(),
    bullets: [],
    hazards: [],
    powerUps: [],
    boss: null,
    bossProjectiles: [],
    particles: [],
    floatingTexts: [],
    math: createInitialMathState(),
    stats: {
      totalScore: 0,
      wave,
      centipedesDefeated: 0,
      bossesDefeated: 0,
    },
    bannerText: 'WAVE 1 · BLAST THE STARPEDE!',
    bannerTimer: 2.2,
    events: [],
    tick: 0,
  };
}

function spawnParticles(
  world: WorldSnapshot,
  x: number,
  y: number,
  color: string,
  count = 10,
) {
  for (let i = 0; i < count; i++) {
    const angle = (Math.PI * 2 * i) / count + Math.random() * 0.4;
    const spd = 60 + Math.random() * 170;
    world.particles.push({
      id: nextId('pt'),
      x,
      y,
      vx: Math.cos(angle) * spd,
      vy: Math.sin(angle) * spd,
      life: 0.42,
      maxLife: 0.42,
      color,
      size: 2.5 + Math.random() * 3,
    });
  }
}

function addFloatingText(
  world: WorldSnapshot,
  x: number,
  y: number,
  text: string,
  color = '#F8FAFC',
) {
  world.floatingTexts.push({
    id: nextId('ft'),
    x,
    y,
    text,
    color,
    life: 0.85,
    maxLife: 0.85,
  });
}

function addScore(world: WorldSnapshot, ownerId: 1 | 2, points: number) {
  world.stats.totalScore += points;
  const p = world.players.find((pl) => pl.id === ownerId);
  if (p) {
    p.score += points;
  }
}

function maybeDropPowerUp(world: WorldSnapshot, x: number, y: number, chance: number) {
  if (Math.random() > chance) return;
  const kinds: PowerUpKind[] = ['TRIPLE', 'RAPID', 'SHIELD', 'HEART'];
  const kind = kinds[Math.floor(Math.random() * kinds.length)];
  world.powerUps.push({
    id: nextId('pu'),
    kind,
    x,
    y,
    vy: 95,
    radius: 15,
  });
}

function setupWave(world: WorldSnapshot, wave: number) {
  world.stats.wave = wave;
  world.bullets = [];
  world.bossProjectiles = [];
  world.hazards = [];
  world.crystals = generateCrystalField(world.crystals);

  if (isBossWave(wave)) {
    world.boss = spawnBoss(wave);
    world.centipedes = [spawnCentipedeChain(6, 150 + wave * 6, 1, 1)];
    world.bannerText = `BOSS WAVE ${wave} · ${world.boss.name.toUpperCase()}!`;
    world.bannerTimer = 2.8;
    world.events.push('BOSS_ALERT');
  } else {
    world.boss = null;
    const len = Math.min(18, 9 + wave * 2);
    const speed = Math.min(285, 140 + wave * 15);
    const chains: CentipedeChain[] = [spawnCentipedeChain(len, speed, 1, 1)];
    if (wave >= 4) {
      chains.push(spawnCentipedeChain(4 + Math.min(4, Math.floor(wave / 2)), speed * 1.06, 2, -1));
    }
    world.centipedes = chains;
    world.bannerText = `WAVE ${wave} · INCOMING STARPEDES!`;
    world.bannerTimer = 2.2;
  }
}

export function applyPlayerInput(world: WorldSnapshot, input: PlayerInputPayload) {
  const player = world.players.find((p) => p.id === input.playerId);
  if (!player) return;
  player.targetX = clamp(input.targetX, PLAYER_MIN_X, PLAYER_MAX_X);
  player.targetY = clamp(input.targetY, PLAYER_MIN_Y, PLAYER_MAX_Y);
  player.firing = input.firing;
}

export function applyPowerUpToPlayers(world: WorldSnapshot, kind: PowerUpKind) {
  for (const p of world.players) {
    if (!p.alive && kind !== 'HEART') continue;
    if (kind === 'HEART') {
      p.alive = true;
      p.lives = Math.min(p.maxLives, p.lives + 1);
      p.invulnTimer = Math.max(p.invulnTimer, 2.0);
    } else if (kind === 'SHIELD') {
      p.shieldTimer = Math.max(p.shieldTimer, 10);
      p.invulnTimer = Math.max(p.invulnTimer, 2.5);
    } else if (kind === 'TRIPLE') {
      p.weaponType = 'TRIPLE';
      p.weaponTimer = 14;
    } else if (kind === 'RAPID') {
      p.weaponType = 'RAPID';
      p.weaponTimer = 14;
    }
  }
}

export function submitMathChoice(world: WorldSnapshot, choice: number): boolean {
  if (world.phase !== 'MATH_RESCUE' && world.phase !== 'WAVE_VAULT') {
    return false;
  }
  const { nextMath, correct, challengeComplete } = evaluateMathAnswer(world.math, choice);
  world.math = nextMath;

  if (correct) {
    world.events.push('MATH_CORRECT');
    if (challengeComplete) {
      if (world.phase === 'MATH_RESCUE') {
        const isBoss = world.math.isBossRescue;
        if (isBoss) {
          world.math.bossRetries += 1;
        } else {
          world.math.rescuesUsed += 1;
        }
        for (const p of world.players) {
          p.alive = true;
          p.lives = 2;
          p.invulnTimer = 3.2;
          p.shieldTimer = 4.0;
          p.x = p.id === 1 && world.players.length === 2 ? WORLD_WIDTH * 0.3 : p.id === 2 ? WORLD_WIDTH * 0.7 : WORLD_WIDTH / 2;
          p.y = WORLD_HEIGHT - 60;
          p.targetX = p.x;
          p.targetY = p.y;
        }
        // Clear hazards & immediate bottom-row threats so revival feels safe!
        world.bossProjectiles = [];
        world.hazards = [];
        for (const chain of world.centipedes) {
          for (const seg of chain.segments) {
            if (seg.y > WORLD_HEIGHT - 220) {
              seg.y = 4 * CELL_SIZE + CELL_SIZE / 2;
              seg.diving = false;
              seg.dy = 1;
              seg.targetRowY = null;
            }
          }
        }
        world.phase = 'PLAYING';
        world.bannerText = isBoss ? 'SHIELDS RECHARGED · BOSS REMATCH!' : 'SHIELDS RESTORED · +2 LIVES!';
        world.bannerTimer = 2.4;
        world.events.push('POWERUP');
      } else if (world.phase === 'WAVE_VAULT') {
        const reward = world.math.rewardPending;
        if (reward !== 'REVIVE' && reward !== 'BOSS_RETRY') {
          applyPowerUpToPlayers(world, reward);
        }
        world.phase = 'PLAYING';
        setupWave(world, world.stats.wave + 1);
        world.events.push('POWERUP');
      }
    }
  } else {
    world.events.push('MATH_WRONG');
  }
  return correct;
}

export function skipMathChallenge(world: WorldSnapshot) {
  if (world.phase === 'MATH_RESCUE') {
    world.phase = 'GAME_OVER';
  } else if (world.phase === 'WAVE_VAULT') {
    world.phase = 'PLAYING';
    setupWave(world, world.stats.wave + 1);
  }
}

function damagePlayer(world: WorldSnapshot, player: PlayerState) {
  if (!player.alive || player.invulnTimer > 0) return;
  if (player.shieldTimer > 0) {
    player.shieldTimer = 0;
    player.invulnTimer = 2.0;
    spawnParticles(world, player.x, player.y, '#34D399', 14);
    addFloatingText(world, player.x, player.y - 24, 'SHIELD SAVED!', '#34D399');
    world.events.push('POWERUP');
    return;
  }

  player.lives -= 1;
  player.invulnTimer = 2.4;
  player.weaponType = 'STANDARD';
  player.weaponTimer = 0;
  spawnParticles(world, player.x, player.y, player.color, 18);
  world.events.push('PLAYER_HIT');

  if (player.lives <= 0) {
    player.lives = 0;
    player.alive = false;
  }

  const anyAlive = world.players.some((p) => p.alive);
  if (!anyAlive) {
    // Check if Math Rescue is available!
    const isBoss = Boolean(world.boss);
    const canRescue = isBoss ? world.math.bossRetries < 3 : world.math.rescuesUsed < 2;
    if (canRescue) {
      const requiredCount = isBoss ? Math.min(2, 1 + world.math.bossRetries) : world.math.rescuesUsed + 1;
      world.math = startMathChallenge(world.math, {
        requiredCount,
        rewardPending: isBoss ? 'BOSS_RETRY' : 'REVIVE',
        isBossRescue: isBoss,
      });
      world.phase = 'MATH_RESCUE';
    } else {
      world.phase = 'GAME_OVER';
    }
  }
}

export function stepWorld(world: WorldSnapshot, rawDt: number): WorldSnapshot {
  world.events = [];
  if (world.phase !== 'PLAYING') {
    return world;
  }

  const dt = Math.min(0.05, Math.max(0.001, rawDt));
  world.tick += 1;

  if (world.bannerTimer > 0) {
    world.bannerTimer = Math.max(0, world.bannerTimer - dt);
    if (world.bannerTimer === 0) {
      world.bannerText = null;
    }
  }

  // Build quick crystal lookup
  const crystalMap = new Map<string, Crystal>();
  for (const c of world.crystals) {
    crystalMap.set(c.key, c);
  }

  // 1. Update players & auto-fire
  for (const p of world.players) {
    if (!p.alive) continue;
    p.invulnTimer = Math.max(0, p.invulnTimer - dt);
    p.shieldTimer = Math.max(0, p.shieldTimer - dt);
    if (p.weaponTimer > 0) {
      p.weaponTimer = Math.max(0, p.weaponTimer - dt);
      if (p.weaponTimer === 0) {
        p.weaponType = 'STANDARD';
      }
    }

    // Smooth responsive tracking toward targetX / targetY
    const lerp = Math.min(1, dt * 22);
    p.x = clamp(p.x + (p.targetX - p.x) * lerp, PLAYER_MIN_X, PLAYER_MAX_X);
    p.y = clamp(p.y + (p.targetY - p.y) * lerp, PLAYER_MIN_Y, PLAYER_MAX_Y);

    p.fireCooldown = Math.max(0, p.fireCooldown - dt);
    if (p.firing && p.fireCooldown <= 0 && world.bullets.length < 36) {
      const cooldown = p.weaponType === 'RAPID' ? 0.095 : 0.175;
      p.fireCooldown = cooldown;
      if (p.weaponType === 'TRIPLE') {
        world.bullets.push(
          { id: nextId('b'), ownerId: p.id, x: p.x, y: p.y - 18, vx: 0, vy: -900, color: p.color },
          { id: nextId('b'), ownerId: p.id, x: p.x - 8, y: p.y - 14, vx: -155, vy: -875, color: p.color },
          { id: nextId('b'), ownerId: p.id, x: p.x + 8, y: p.y - 14, vx: 155, vy: -875, color: p.color },
        );
      } else {
        world.bullets.push({
          id: nextId('b'),
          ownerId: p.id,
          x: p.x,
          y: p.y - 18,
          vx: 0,
          vy: -920,
          color: p.color,
        });
      }
      world.events.push('LASER');
    }
  }

  // 2. Move bullets & check collisions (crystals, hazards, centipedes, boss)
  const remainingBullets: Bullet[] = [];
  for (const b of world.bullets) {
    b.x += b.vx * dt;
    b.y += b.vy * dt;
    if (b.y < -20 || b.x < -20 || b.x > WORLD_WIDTH + 20) {
      continue;
    }

    let consumed = false;

    // Check Boss hit
    if (world.boss) {
      const boss = world.boss;
      if (
        Math.abs(b.x - boss.x) <= boss.width / 2 &&
        Math.abs(b.y - boss.y) <= boss.height / 2
      ) {
        consumed = true;
        boss.hp -= 1;
        boss.hitFlash = 0.1;
        addScore(world, b.ownerId, 25);
        spawnParticles(world, b.x, b.y, '#FBBF24', 5);
        world.events.push('HIT');

        if (boss.hp <= boss.maxHp * 0.5 && boss.phase === 1) {
          boss.phase = 2;
          world.bannerText = `${boss.name.toUpperCase()} ENRAGED!`;
          world.bannerTimer = 1.8;
          world.events.push('BOSS_ALERT');
        }

        if (boss.hp <= 0) {
          addScore(world, b.ownerId, 1500);
          world.stats.bossesDefeated += 1;
          spawnParticles(world, boss.x, boss.y, '#FB923C', 32);
          spawnParticles(world, boss.x, boss.y, '#22D3EE', 24);
          addFloatingText(world, boss.x, boss.y, '+1500 BOSS CLEAR!', '#FBBF24');
          maybeDropPowerUp(world, boss.x, boss.y, 1.0);
          world.boss = null;
          world.bossProjectiles = [];
          world.events.push('EXPLOSION');
        }
      }
    }

    // Check Centipede hit
    if (!consumed) {
      for (let cIdx = 0; cIdx < world.centipedes.length; cIdx++) {
        const chain = world.centipedes[cIdx];
        let hitSegIdx = -1;
        for (let sIdx = 0; sIdx < chain.segments.length; sIdx++) {
          const seg = chain.segments[sIdx];
          const dx = b.x - seg.x;
          const dy = b.y - seg.y;
          if (dx * dx + dy * dy <= 19 * 19) {
            hitSegIdx = sIdx;
            break;
          }
        }
        if (hitSegIdx !== -1) {
          consumed = true;
          const hitSeg = chain.segments[hitSegIdx];
          const pts = hitSeg.isHead ? 100 : 50;
          addScore(world, b.ownerId, pts);
          spawnParticles(world, hitSeg.x, hitSeg.y, hitSeg.isHead ? '#34D399' : '#22D3EE', 10);
          addFloatingText(world, hitSeg.x, hitSeg.y - 10, `+${pts}`, '#34D399');
          world.events.push('EXPLOSION');

          // Spawn a space crystal where segment popped (unless in bottom 2 rows)
          const col = toCol(hitSeg.x);
          const row = toRow(hitSeg.y);
          if (row >= 1 && row <= 25) {
            const key = cellKey(col, row);
            if (!crystalMap.has(key)) {
              const newCrystal: Crystal = { key, col, row, hp: 4, maxHp: 4, poisoned: false };
              crystalMap.set(key, newCrystal);
              world.crystals.push(newCrystal);
            }
          }

          maybeDropPowerUp(world, hitSeg.x, hitSeg.y, 0.1);

          // Split chain cleanly: front stays headed forward, tail reverses & heads opposite way
          const before = chain.segments.slice(0, hitSegIdx);
          const after = chain.segments.slice(hitSegIdx + 1);
          if (before.length > 0 && after.length > 0) {
            const leadDir = before[0].dx;
            const reversedTail = [...after].reverse();
            for (let k = 0; k < reversedTail.length; k++) {
              reversedTail[k].isHead = k === 0;
              reversedTail[k].dx = (leadDir === 1 ? -1 : 1) as 1 | -1;
              reversedTail[k].targetRowY = null;
              reversedTail[k].diving = false;
            }
            chain.segments = before;
            world.centipedes.push({
              id: nextId('chain'),
              segments: reversedTail,
              speed: chain.speed,
            });
            addFloatingText(world, hitSeg.x, hitSeg.y - 26, 'SPLIT!', '#FDE047');
          } else if (before.length > 0) {
            chain.segments = before;
          } else if (after.length > 0) {
            after[0].isHead = true;
            after[0].dx = hitSeg.dx;
            after[0].dy = hitSeg.dy;
            chain.segments = after;
          } else {
            world.centipedes.splice(cIdx, 1);
            world.stats.centipedesDefeated += 1;
          }
          break;
        }
      }
    }

    // Check Hazards hit
    if (!consumed) {
      for (let hIdx = 0; hIdx < world.hazards.length; hIdx++) {
        const hz = world.hazards[hIdx];
        const dx = b.x - hz.x;
        const dy = b.y - hz.y;
        if (dx * dx + dy * dy <= (hz.radius + 6) * (hz.radius + 6)) {
          consumed = true;
          hz.hp -= 1;
          world.events.push('HIT');
          if (hz.hp <= 0) {
            const pts = hz.kind === 'SPIDER' ? 400 : hz.kind === 'SCORPION' ? 500 : 250;
            addScore(world, b.ownerId, pts);
            spawnParticles(world, hz.x, hz.y, '#F472B6', 14);
            addFloatingText(world, hz.x, hz.y - 10, `+${pts}`, '#F472B6');
            maybeDropPowerUp(world, hz.x, hz.y, 0.25);
            world.hazards.splice(hIdx, 1);
            world.events.push('EXPLOSION');
          }
          break;
        }
      }
    }

    // Check Crystal hit
    if (!consumed) {
      const col = toCol(b.x);
      const row = toRow(b.y);
      const key = cellKey(col, row);
      const cr = crystalMap.get(key);
      if (cr) {
        consumed = true;
        cr.hp -= 1;
        spawnParticles(world, col * CELL_SIZE + 15, row * CELL_SIZE + 15, cr.poisoned ? '#C084FC' : '#38BDF8', 4);
        world.events.push('HIT');
        if (cr.hp <= 0) {
          crystalMap.delete(key);
          world.crystals = world.crystals.filter((c) => c.key !== key);
          addScore(world, b.ownerId, 10);
          maybeDropPowerUp(world, col * CELL_SIZE + 15, row * CELL_SIZE + 15, 0.08);
        }
      }
    }

    if (!consumed) {
      remainingBullets.push(b);
    }
  }
  world.bullets = remainingBullets;

  // 3. Move Centipedes (head navigates, body segments follow linked chain)
  for (const chain of world.centipedes) {
    if (chain.segments.length === 0) continue;
    const moveDist = chain.speed * dt;
    const head = chain.segments[0];
    head.isHead = true;

    if (head.diving) {
      head.y += chain.speed * 1.45 * dt;
      if (head.y >= 26 * CELL_SIZE + CELL_SIZE / 2) {
        head.y = 26 * CELL_SIZE + CELL_SIZE / 2;
        head.diving = false;
        head.dy = -1;
      }
    } else if (head.targetRowY !== null) {
      const dirY = head.targetRowY > head.y ? 1 : -1;
      head.y += dirY * moveDist * 1.35;
      if ((dirY === 1 && head.y >= head.targetRowY) || (dirY === -1 && head.y <= head.targetRowY)) {
        head.y = head.targetRowY;
        head.targetRowY = null;
      }
    } else {
      const nextX = head.x + head.dx * moveDist;
      const curRow = toRow(head.y);
      const aheadCol = toCol(nextX + head.dx * 12);
      const hitWall = nextX <= 15 || nextX >= WORLD_WIDTH - 15;
      const aheadCrystal = crystalMap.get(cellKey(aheadCol, curRow));

      if (hitWall || aheadCrystal) {
        if (aheadCrystal?.poisoned && curRow < 25) {
          head.diving = true;
        } else {
          let nextRow = curRow + head.dy;
          if (nextRow >= GRID_ROWS - 1) {
            head.dy = -1;
            nextRow = curRow - 1;
          } else if (curRow >= 21 && head.dy === -1 && nextRow < 21) {
            head.dy = 1;
            nextRow = curRow + 1;
          }
          head.dx = (head.dx === 1 ? -1 : 1) as 1 | -1;
          head.targetRowY = clamp(nextRow, 1, GRID_ROWS - 2) * CELL_SIZE + CELL_SIZE / 2;
          head.x = clamp(head.x, 16, WORLD_WIDTH - 16);
        }
      } else {
        head.x = nextX;
      }
    }

    for (let i = 1; i < chain.segments.length; i++) {
      const prev = chain.segments[i - 1];
      const seg = chain.segments[i];
      seg.isHead = false;
      const vx = prev.x - seg.x;
      const vy = prev.y - seg.y;
      const dist = Math.hypot(vx, vy);
      if (dist > SEGMENT_SPACING) {
        const pull = dist - SEGMENT_SPACING;
        seg.x += (vx / dist) * pull;
        seg.y += (vy / dist) * pull;
      }
      if (Math.abs(vx) > 0.5) {
        seg.dx = vx > 0 ? 1 : -1;
      } else {
        seg.dx = prev.dx;
      }
      seg.dy = prev.dy;
      seg.diving = prev.diving;
    }

    // Check Centipede collision with Players
    for (const seg of chain.segments) {
      for (const p of world.players) {
        if (!p.alive) continue;
        const dx = seg.x - p.x;
        const dy = seg.y - p.y;
        if (dx * dx + dy * dy <= 26 * 26) {
          damagePlayer(world, p);
        }
      }
    }
  }

  // 4. Spawn & update Hazards (Spider, Flea, Scorpion)
  if (world.hazards.length < 2 && Math.random() < dt * (0.24 + world.stats.wave * 0.03)) {
    const roll = Math.random();
    const bottomCrystals = world.crystals.filter((c) => c.row >= 20).length;
    if (bottomCrystals < 4 && roll < 0.45) {
      const col = Math.floor(Math.random() * GRID_COLS);
      world.hazards.push({
        id: nextId('hz'),
        kind: 'FLEA',
        x: col * CELL_SIZE + 15,
        y: 20,
        vx: 0,
        vy: 175 + world.stats.wave * 10,
        hp: 2,
        radius: 14,
        timer: 0,
      });
    } else if (roll < 0.78) {
      const fromLeft = Math.random() < 0.5;
      world.hazards.push({
        id: nextId('hz'),
        kind: 'SPIDER',
        x: fromLeft ? -16 : WORLD_WIDTH + 16,
        y: SPIDER_MIN_Y + 80,
        vx: (fromLeft ? 1 : -1) * (135 + world.stats.wave * 8),
        vy: 120,
        hp: 1,
        radius: 16,
        timer: 0,
      });
    } else if (world.stats.wave >= 2) {
      const fromLeft = Math.random() < 0.5;
      const row = 5 + Math.floor(Math.random() * 12);
      world.hazards.push({
        id: nextId('hz'),
        kind: 'SCORPION',
        x: fromLeft ? -16 : WORLD_WIDTH + 16,
        y: row * CELL_SIZE + 15,
        vx: (fromLeft ? 1 : -1) * (150 + world.stats.wave * 8),
        vy: 0,
        hp: 2,
        radius: 15,
        timer: 0,
      });
    }
  }

  const nextHazards: Hazard[] = [];
  for (const hz of world.hazards) {
    hz.timer += dt;
    if (hz.kind === 'SPIDER') {
      hz.x += hz.vx * dt;
      hz.y += hz.vy * dt;
      if (hz.y < SPIDER_MIN_Y) {
        hz.y = SPIDER_MIN_Y;
        hz.vy = Math.abs(hz.vy);
      } else if (hz.y > PLAYER_MAX_Y) {
        hz.y = PLAYER_MAX_Y;
        hz.vy = -Math.abs(hz.vy);
      }
      if (Math.random() < dt * 1.4) {
        hz.vy = (Math.random() < 0.5 ? -1 : 1) * (110 + Math.random() * 70);
      }
      // Spider clears crystals it touches
      const key = cellKey(toCol(hz.x), toRow(hz.y));
      if (crystalMap.has(key)) {
        crystalMap.delete(key);
        world.crystals = world.crystals.filter((c) => c.key !== key);
      }
    } else if (hz.kind === 'FLEA') {
      hz.y += hz.vy * dt;
      if (hz.timer >= 0.28) {
        hz.timer = 0;
        const col = toCol(hz.x);
        const row = toRow(hz.y);
        if (row >= 3 && row <= 24 && Math.random() < 0.28) {
          const key = cellKey(col, row);
          if (!crystalMap.has(key)) {
            const cr: Crystal = { key, col, row, hp: 4, maxHp: 4, poisoned: false };
            crystalMap.set(key, cr);
            world.crystals.push(cr);
          }
        }
      }
    } else if (hz.kind === 'SCORPION') {
      hz.x += hz.vx * dt;
      const key = cellKey(toCol(hz.x), toRow(hz.y));
      const cr = crystalMap.get(key);
      if (cr) {
        cr.poisoned = true;
      }
    }

    // Hazard-Player collision
    for (const p of world.players) {
      if (!p.alive) continue;
      const dx = hz.x - p.x;
      const dy = hz.y - p.y;
      if (dx * dx + dy * dy <= (hz.radius + 14) * (hz.radius + 14)) {
        damagePlayer(world, p);
      }
    }

    if (hz.x >= -40 && hz.x <= WORLD_WIDTH + 40 && hz.y <= WORLD_HEIGHT + 40) {
      nextHazards.push(hz);
    }
  }
  world.hazards = nextHazards;

  // 5. Update Boss & Projectiles
  if (world.boss) {
    const boss = world.boss;
    boss.hitFlash = Math.max(0, boss.hitFlash - dt);
    const speedMult = boss.phase === 2 ? 1.35 : 1;
    boss.x += boss.vx * speedMult * dt;
    if (boss.x < boss.width / 2 + 16) {
      boss.x = boss.width / 2 + 16;
      boss.vx = Math.abs(boss.vx);
    } else if (boss.x > WORLD_WIDTH - boss.width / 2 - 16) {
      boss.x = WORLD_WIDTH - boss.width / 2 - 16;
      boss.vx = -Math.abs(boss.vx);
    }

    boss.attackTimer -= dt;
    if (boss.attackTimer <= 0) {
      boss.attackTimer = boss.phase === 2 ? 1.15 : 1.65;
      const spread = boss.phase === 2 ? [-130, 0, 130] : [-70, 70];
      for (const vx of spread) {
        world.bossProjectiles.push({
          id: nextId('bp'),
          x: boss.x,
          y: boss.y + boss.height / 2,
          vx,
          vy: boss.phase === 2 ? 275 : 230,
          radius: 8,
        });
      }
    }

    boss.droneTimer -= dt;
    if (boss.droneTimer <= 0 && world.centipedes.length < 2) {
      boss.droneTimer = 6.5;
      world.centipedes.push(spawnCentipedeChain(4, 175, 4, Math.random() < 0.5 ? 1 : -1));
    }

    for (const p of world.players) {
      if (!p.alive) continue;
      if (
        Math.abs(p.x - boss.x) <= boss.width / 2 + 12 &&
        Math.abs(p.y - boss.y) <= boss.height / 2 + 12
      ) {
        damagePlayer(world, p);
      }
    }
  }

  const nextBossProj: typeof world.bossProjectiles = [];
  for (const bp of world.bossProjectiles) {
    bp.x += bp.vx * dt;
    bp.y += bp.vy * dt;
    if (bp.y > WORLD_HEIGHT + 20 || bp.x < -20 || bp.x > WORLD_WIDTH + 20) continue;

    let hit = false;
    for (const p of world.players) {
      if (!p.alive) continue;
      const dx = bp.x - p.x;
      const dy = bp.y - p.y;
      if (dx * dx + dy * dy <= (bp.radius + 14) * (bp.radius + 14)) {
        damagePlayer(world, p);
        hit = true;
        break;
      }
    }
    if (!hit) nextBossProj.push(bp);
  }
  world.bossProjectiles = nextBossProj;

  // 6. Power-ups
  const nextPowerUps: PowerUp[] = [];
  for (const pu of world.powerUps) {
    pu.y += pu.vy * dt;
    if (pu.y > WORLD_HEIGHT + 24) continue;

    let collected = false;
    for (const p of world.players) {
      if (!p.alive) continue;
      const dx = pu.x - p.x;
      const dy = pu.y - p.y;
      if (dx * dx + dy * dy <= 34 * 34) {
        collected = true;
        applyPowerUpToPlayers(world, pu.kind);
        addScore(world, p.id, 150);
        const label =
          pu.kind === 'HEART'
            ? '+1 LIFE!'
            : pu.kind === 'SHIELD'
            ? 'ENERGY SHIELD!'
            : pu.kind === 'TRIPLE'
            ? 'TRIPLE BLASTER!'
            : 'RAPID FIRE!';
        addFloatingText(world, p.x, p.y - 24, label, '#34D399');
        world.events.push('POWERUP');
        break;
      }
    }
    if (!collected) nextPowerUps.push(pu);
  }
  world.powerUps = nextPowerUps;

  // 7. Particles & Floating Text
  world.particles = world.particles
    .map((pt) => ({
      ...pt,
      x: pt.x + pt.vx * dt,
      y: pt.y + pt.vy * dt,
      life: pt.life - dt,
    }))
    .filter((pt) => pt.life > 0);

  world.floatingTexts = world.floatingTexts
    .map((ft) => ({
      ...ft,
      y: ft.y - 36 * dt,
      life: ft.life - dt,
    }))
    .filter((ft) => ft.life > 0);

  // 8. Check Wave Clear -> Between-Wave Math Power-Up Vault
  if (world.phase === 'PLAYING' && world.centipedes.length === 0 && !world.boss) {
    world.events.push('WAVE_CLEAR');
    const rewards: PowerUpKind[] = ['TRIPLE', 'RAPID', 'SHIELD', 'HEART'];
    const reward = rewards[world.stats.wave % rewards.length];
    world.math = startMathChallenge(world.math, {
      requiredCount: 1,
      rewardPending: reward,
      isBossRescue: false,
    });
    world.phase = 'WAVE_VAULT';
  }

  return world;
}
