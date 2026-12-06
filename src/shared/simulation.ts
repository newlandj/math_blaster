import {
  createInitialMathState,
  evaluateMathAnswer,
  generateMathPrompt,
  startMathChallenge,
} from './mathEngine';
import type {
  BiomeId,
  BossKind,
  BossState,
  Bullet,
  CentipedeChain,
  CentipedeSegment,
  Crystal,
  GameMode,
  Hazard,
  PlayerInputPayload,
  PlayerState,
  PowerUp,
  PowerUpKind,
  StageOrientation,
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
        facingFlip: false,
        flipAnim: 0,
        fireCooldown: 0,
        lives: 3,
        maxLives: 5,
        hp: 3,
        maxHp: 3,
        shieldTimer: 0,
        invulnTimer: 1.5,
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
      facingFlip: false,
      flipAnim: 0,
      fireCooldown: 0,
      lives: 3,
      maxLives: 5,
      hp: 3,
      maxHp: 3,
      shieldTimer: 0,
      invulnTimer: 1.5,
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
      facingFlip: false,
      flipAnim: 0,
      fireCooldown: 0,
      lives: 3,
      maxLives: 5,
      hp: 3,
      maxHp: 3,
      shieldTimer: 0,
      invulnTimer: 1.5,
      weaponType: 'STANDARD',
      weaponTimer: 0,
      score: 0,
      color: '#FB923C',
      alive: true,
    },
  ];
}

function positionPlayersForOrientation(
  players: PlayerState[],
  orientation: StageOrientation,
) {
  for (const p of players) {
    if (orientation === 'HORIZONTAL') {
      p.x = 72;
      p.y =
        players.length === 1
          ? WORLD_HEIGHT * 0.5
          : p.id === 1
          ? WORLD_HEIGHT * 0.32
          : WORLD_HEIGHT * 0.68;
    } else {
      p.x =
        players.length === 1
          ? WORLD_WIDTH / 2
          : p.id === 1
          ? WORLD_WIDTH * 0.3
          : WORLD_WIDTH * 0.7;
      p.y = WORLD_HEIGHT - 60;
    }
    p.targetX = p.x;
    p.targetY = p.y;
    p.firing = false;
    p.facingFlip = false;
    p.flipAnim = 0;
  }
}

function generateCrystalField(
  existing: Crystal[] | undefined,
  targetCount: number,
  players: PlayerState[] | undefined,
  orientation: StageOrientation,
): Crystal[] {
  const map = new Map<string, Crystal>();
  if (existing) {
    for (const c of existing) {
      const cx = c.col * CELL_SIZE + CELL_SIZE / 2;
      const cy = c.row * CELL_SIZE + CELL_SIZE / 2;
      const overlapsPlayer = players?.some(
        (p) => p.alive && Math.abs(p.x - cx) < 32 && Math.abs(p.y - cy) < 32,
      );
      if (!overlapsPlayer) {
        map.set(c.key, { ...c, poisoned: false });
      }
    }
  }
  let attempts = 0;
  while (map.size < targetCount && attempts < 360) {
    attempts++;
    const col =
      orientation === 'HORIZONTAL'
        ? 3 + Math.floor(Math.random() * (GRID_COLS - 6))
        : Math.floor(Math.random() * GRID_COLS);
    const row =
      orientation === 'HORIZONTAL'
        ? Math.floor(Math.random() * GRID_ROWS)
        : 2 + Math.floor(Math.random() * 19);
    const cx = col * CELL_SIZE + CELL_SIZE / 2;
    const cy = row * CELL_SIZE + CELL_SIZE / 2;
    const overlapsPlayer = players?.some(
      (p) => p.alive && Math.abs(p.x - cx) < 38 && Math.abs(p.y - cy) < 38,
    );
    if (overlapsPlayer) continue;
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
  startLane = 1,
  sweepDir: 1 | -1 = 1,
  armoredHead = false,
  armoredBody = false,
  orientation: StageOrientation = 'VERTICAL',
): CentipedeChain {
  const segments: CentipedeSegment[] = [];

  if (orientation === 'HORIZONTAL') {
    const startCol = clamp(GRID_COLS - 1 - startLane, 4, GRID_COLS - 2);
    const x = startCol * CELL_SIZE + CELL_SIZE / 2;
    const headY =
      sweepDir === 1
        ? clamp(24 + (length - 1) * SEGMENT_SPACING, 24, WORLD_HEIGHT - 24)
        : clamp(WORLD_HEIGHT - 24 - (length - 1) * SEGMENT_SPACING, 24, WORLD_HEIGHT - 24);
    for (let i = 0; i < length; i++) {
      const y = clamp(headY - sweepDir * i * SEGMENT_SPACING, 16, WORLD_HEIGHT - 16);
      const hp =
        i === 0 && armoredHead
          ? 2
          : i > 0 && armoredBody && i % 2 === 0
          ? 2
          : 1;
      segments.push({
        id: nextId('seg'),
        x,
        y,
        dx: -1,
        dy: sweepDir,
        isHead: i === 0,
        diving: false,
        targetRowY: null,
        hp,
      });
    }
  } else {
    const headX =
      sweepDir === 1
        ? clamp(24 + (length - 1) * SEGMENT_SPACING, 24, WORLD_WIDTH - 24)
        : clamp(WORLD_WIDTH - 24 - (length - 1) * SEGMENT_SPACING, 24, WORLD_WIDTH - 24);
    for (let i = 0; i < length; i++) {
      const x = clamp(headX - sweepDir * i * SEGMENT_SPACING, 16, WORLD_WIDTH - 16);
      const y = startLane * CELL_SIZE + CELL_SIZE / 2;
      const hp =
        i === 0 && armoredHead
          ? 2
          : i > 0 && armoredBody && i % 2 === 0
          ? 2
          : 1;
      segments.push({
        id: nextId('seg'),
        x,
        y,
        dx: sweepDir,
        dy: 1,
        isHead: i === 0,
        diving: false,
        targetRowY: null,
        hp,
      });
    }
  }

  return {
    id: nextId('chain'),
    segments,
    speed,
  };
}

function spawnBoss(bossNumber: number): BossState {
  const tier = Math.max(1, bossNumber);
  const kinds: BossKind[] = ['BEE', 'BEETLE', 'TARANTULA'];
  const kind = kinds[(tier - 1) % kinds.length];
  const cycle = Math.floor((tier - 1) / kinds.length) + 1;
  const baseName =
    kind === 'BEE'
      ? 'Cyber Hornet Queen'
      : kind === 'BEETLE'
      ? 'Titan Rhino Beetle'
      : 'Nebula Tarantula';
  const name = cycle > 1 ? `${baseName} Mk.${cycle}` : baseName;
  const maxHp = 50 + tier * 20;
  return {
    kind,
    name,
    x: WORLD_WIDTH / 2,
    y: 112,
    baseY: 112,
    vx: (kind === 'BEE' ? 145 : kind === 'BEETLE' ? 115 : 132) + tier * 14,
    width: kind === 'BEE' ? 168 : 184,
    height: kind === 'BEE' ? 76 : 82,
    hp: maxHp,
    maxHp,
    phase: 1,
    actionState: 'PATROL',
    stateTimer: 0,
    swoopTimer: 4.5,
    attackTimer: 1.35,
    droneTimer: 6.0,
    hitFlash: 0,
  };
}

function getLevelConfig(wave: number) {
  if (wave === 1) {
    return {
      chainLengths: [12, 12, 12, 12, 12], // 60 total
      initialChains: 1,
      speed: 150,
      crystalTarget: 14,
      armoredHead: false,
      armoredBody: false,
    };
  }
  if (wave === 2) {
    return {
      chainLengths: [13, 13, 13, 13, 13, 13], // 78 total
      initialChains: 2,
      speed: 172,
      crystalTarget: 18,
      armoredHead: false,
      armoredBody: false,
    };
  }
  if (wave === 3) {
    return {
      chainLengths: [16, 16, 16, 16, 16, 16], // 96 total
      initialChains: 2,
      speed: 192,
      crystalTarget: 22,
      armoredHead: false,
      armoredBody: false,
    };
  }
  const chainCount = Math.min(8, 5 + Math.floor(wave / 2));
  const segLen = Math.min(18, 13 + Math.floor(wave / 2));
  return {
    chainLengths: Array.from({ length: chainCount }, () => segLen),
    initialChains: wave >= 6 ? 3 : 2,
    speed: Math.min(300, 152 + (wave - 1) * 16),
    crystalTarget: Math.min(34, 10 + wave * 4),
    armoredHead: wave >= 4,
    armoredBody: wave >= 6,
  };
}

interface StageThemeInfo {
  biome: BiomeId;
  worldName: string;
  orientation: StageOrientation;
}

const BIOMES: Array<{ biome: BiomeId; worldName: string }> = [
  { biome: 'ORBIT', worldName: 'DEEP ORBIT MIDNIGHT' },
  { biome: 'SOLAR', worldName: 'SOLAR FLARE CANYON' },
  { biome: 'NEBULA', worldName: 'TOXIC NEBULA REEF' },
  { biome: 'CRYO', worldName: 'CRYO ASTEROID TRENCH' },
  { biome: 'CYBER', worldName: 'APOCALYPTIC CYBER GRID' },
  { biome: 'JUNGLE', worldName: 'EMERALD JUNGLE CANOPY' },
  { biome: 'QUANTUM', worldName: 'QUANTUM SINGULARITY CORE' },
  { biome: 'DESERT', worldName: 'GOLDEN DESERT DUSTSTORM' },
  { biome: 'MAGMA', worldName: 'ECLIPSE MAGMA CITADEL' },
];

function getStageTheme(wave: number, isBossStage: boolean): StageThemeInfo {
  if (isBossStage) {
    const bossNum = Math.max(1, Math.floor(wave / 3));
    const bossBiomes: Array<{ biome: BiomeId; worldName: string }> = [
      { biome: 'SOLAR', worldName: 'HORNET SOLAR HIVE' },
      { biome: 'CYBER', worldName: 'BEETLE IRON FORTRESS' },
      { biome: 'MAGMA', worldName: 'TARANTULA ECLIPSE LAIR' },
    ];
    const picked = bossBiomes[(bossNum - 1) % bossBiomes.length];
    return {
      biome: picked.biome,
      worldName: picked.worldName,
      orientation: 'VERTICAL',
    };
  }
  const picked = BIOMES[(Math.max(1, wave) - 1) % BIOMES.length];
  return {
    biome: picked.biome,
    worldName: picked.worldName,
    orientation: wave % 2 === 0 ? 'HORIZONTAL' : 'VERTICAL',
  };
}

export function isBossWave(_wave: number): boolean {
  return false;
}

export function createNewWorld(
  mode: GameMode,
  names?: [string?, string?],
): WorldSnapshot {
  const players = createPlayers(mode, names);
  const wave = 1;
  const theme = getStageTheme(wave, false);
  const cfg = getLevelConfig(wave);
  const initialChain = spawnCentipedeChain(
    cfg.chainLengths[0],
    cfg.speed,
    1,
    1,
    cfg.armoredHead,
    cfg.armoredBody,
    theme.orientation,
  );
  const queuedChains = cfg.chainLengths.slice(1);
  const totalCreatures = cfg.chainLengths.reduce((s, n) => s + n, 0);

  return {
    mode,
    phase: 'LEVEL_TRANSITION',
    orientation: theme.orientation,
    biome: theme.biome,
    players,
    centipedes: [initialChain],
    queuedChains,
    crystals: generateCrystalField(undefined, cfg.crystalTarget, players, theme.orientation),
    bullets: [],
    hazards: [],
    powerUps: [],
    mathDrops: [],
    mathDropTimer: 8,
    boss: null,
    bossProjectiles: [],
    particles: [],
    floatingTexts: [],
    math: createInitialMathState(),
    stats: {
      totalScore: 0,
      wave,
      isBossStage: false,
      bossStageNumber: 0,
      creaturesRemaining: totalCreatures,
      creaturesTotal: totalCreatures,
      centipedesDefeated: 0,
      bossesDefeated: 0,
    },
    bannerText: `LEVEL 1 · ${theme.worldName}`,
    bannerSubtext: `${totalCreatures} Starpedes · 1 finger moves, 2nd finger fires, double-tap flips!`,
    bannerTimer: 2.6,
    transition: {
      kind: 'INTRO',
      timer: 1.5,
      duration: 1.5,
      title: `LEVEL 1 · ${theme.worldName}`,
      subtitle: `${totalCreatures} Starpedes · Vertical Ascent · Double-tap to shoot backwards!`,
    },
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
    vx: world.orientation === 'HORIZONTAL' ? -92 : 0,
    vy: world.orientation === 'HORIZONTAL' ? 0 : 95,
    radius: 15,
  });
}

function pickSafeSpawnLane(
  players: PlayerState[],
  orientation: StageOrientation,
  preferred = 1,
): number {
  const candidates = [preferred, 1, 2, 3];
  let best = preferred;
  let bestMinDist = -1;
  for (const lane of candidates) {
    let minDist = 9999;
    for (const p of players) {
      if (!p.alive) continue;
      if (orientation === 'HORIZONTAL') {
        const colX = (GRID_COLS - 1 - lane) * CELL_SIZE + CELL_SIZE / 2;
        minDist = Math.min(minDist, Math.abs(p.x - colX));
      } else {
        const rowY = lane * CELL_SIZE + CELL_SIZE / 2;
        minDist = Math.min(minDist, Math.abs(p.y - rowY));
      }
    }
    if (minDist > bestMinDist) {
      bestMinDist = minDist;
      best = lane;
    }
  }
  return best;
}

function setupStage(world: WorldSnapshot, wave: number, isBossStage: boolean) {
  world.stats.wave = wave;
  world.stats.isBossStage = isBossStage;
  const theme = getStageTheme(wave, isBossStage);
  world.orientation = theme.orientation;
  world.biome = theme.biome;
  positionPlayersForOrientation(world.players, theme.orientation);
  world.bullets = [];
  world.bossProjectiles = [];
  world.hazards = [];
  world.mathDrops = [];
  world.powerUps = [];

  if (isBossStage) {
    const bossNum = Math.max(1, Math.floor(wave / 3));
    world.stats.bossStageNumber = bossNum;
    const crystalTarget = Math.min(26, 14 + bossNum * 3);
    world.crystals = generateCrystalField(undefined, crystalTarget, world.players, 'VERTICAL');
    world.boss = spawnBoss(bossNum);
    const boss = world.boss;
    world.centipedes = [
      spawnCentipedeChain(
        5,
        160 + bossNum * 12,
        pickSafeSpawnLane(world.players, 'VERTICAL', 1),
        1,
        false,
        false,
        'VERTICAL',
      ),
    ];
    world.queuedChains = [];
    world.stats.creaturesTotal = boss.maxHp;
    world.stats.creaturesRemaining = boss.hp;
    world.bannerText = `BOSS ${bossNum} · ${boss.name.toUpperCase()}`;
    world.bannerSubtext =
      boss.kind === 'BEE'
        ? `${theme.worldName} · Fires aimed stinger darts & dives!`
        : boss.kind === 'BEETLE'
        ? `${theme.worldName} · Launches plasma shells & charges!`
        : `${theme.worldName} · Throws sticky webs & pounces!`;
    world.bannerTimer = 3.0;
    world.events.push('BOSS_ALERT');
  } else {
    world.boss = null;
    const cfg = getLevelConfig(wave);
    world.crystals = generateCrystalField(
      undefined,
      cfg.crystalTarget,
      world.players,
      theme.orientation,
    );

    const activeChains: CentipedeChain[] = [];
    for (let i = 0; i < cfg.initialChains; i++) {
      const lane = pickSafeSpawnLane(world.players, theme.orientation, i + 1);
      const dir: 1 | -1 = i % 2 === 0 ? 1 : -1;
      activeChains.push(
        spawnCentipedeChain(
          cfg.chainLengths[i],
          cfg.speed * (1 + i * 0.04),
          lane,
          dir,
          cfg.armoredHead,
          cfg.armoredBody,
          theme.orientation,
        ),
      );
    }
    world.centipedes = activeChains;
    world.queuedChains = cfg.chainLengths.slice(cfg.initialChains);
    const totalCreatures = cfg.chainLengths.reduce((s, n) => s + n, 0);
    world.stats.creaturesTotal = totalCreatures;
    world.stats.creaturesRemaining = totalCreatures;

    const dirLabel = theme.orientation === 'HORIZONTAL' ? 'Horizontal Trench' : 'Vertical Ascent';
    world.bannerText = `LEVEL ${wave} · ${theme.worldName}`;
    if (wave % 3 === 0) {
      world.bannerSubtext = `${dirLabel} · ${totalCreatures} Starpedes · Clear to unlock Boss ${Math.floor(wave / 3)}!`;
    } else if (cfg.armoredBody) {
      world.bannerSubtext = `${dirLabel} · ${totalCreatures} Armored Starpedes · ${cfg.crystalTarget} solid blocks!`;
    } else if (cfg.armoredHead) {
      world.bannerSubtext = `${dirLabel} · ${totalCreatures} Starpedes · 2-hit Armored Heads!`;
    } else {
      world.bannerSubtext = `${dirLabel} · ${totalCreatures} Starpedes · ${cfg.crystalTarget} solid blocks!`;
    }
    world.bannerTimer = 2.6;
  }
}

export function applyPlayerInput(world: WorldSnapshot, input: PlayerInputPayload) {
  const player = world.players.find((p) => p.id === input.playerId);
  if (!player) return;
  player.targetX = clamp(input.targetX, PLAYER_MIN_X, PLAYER_MAX_X);
  player.targetY = clamp(input.targetY, PLAYER_MIN_Y, PLAYER_MAX_Y);
  player.firing = input.firing;
  if (input.flipToggle) {
    player.facingFlip = !player.facingFlip;
  }
}

export function applyPowerUpToPlayers(world: WorldSnapshot, kind: PowerUpKind) {
  for (const p of world.players) {
    if (!p.alive && kind !== 'HEART') continue;
    if (kind === 'HEART') {
      p.alive = true;
      p.lives = Math.min(p.maxLives, p.lives + 1);
      p.hp = p.maxHp;
      p.invulnTimer = Math.max(p.invulnTimer, 1.5);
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

function startNextLevelWithIntro(world: WorldSnapshot) {
  if (!world.stats.isBossStage && world.stats.wave % 3 === 0) {
    setupStage(world, world.stats.wave, true);
  } else {
    setupStage(world, world.stats.wave + 1, false);
  }
  world.phase = 'LEVEL_TRANSITION';
  world.transition = {
    kind: 'INTRO',
    timer: 1.65,
    duration: 1.65,
    title:
      world.bannerText ||
      (world.stats.isBossStage
        ? `BOSS ${world.stats.bossStageNumber}`
        : `LEVEL ${world.stats.wave}`),
    subtitle: world.bannerSubtext,
  };
}

export function submitMathChoice(world: WorldSnapshot, choice: number): boolean {
  if (
    world.phase !== 'MATH_RESCUE' &&
    world.phase !== 'WAVE_VAULT' &&
    world.phase !== 'LEVEL_GATE'
  ) {
    return false;
  }
  if (world.math.showExplanation) {
    return false;
  }

  const prevWrongAttempts = world.math.wrongAttemptsOnPrompt;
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
          p.hp = p.maxHp;
          p.invulnTimer = 2.5;
          p.shieldTimer = 4.0;
          if (world.orientation === 'HORIZONTAL') {
            p.x = 72;
            p.y =
              world.players.length === 1
                ? WORLD_HEIGHT * 0.5
                : p.id === 1
                ? WORLD_HEIGHT * 0.32
                : WORLD_HEIGHT * 0.68;
          } else {
            p.x =
              p.id === 1 && world.players.length === 2
                ? WORLD_WIDTH * 0.3
                : p.id === 2
                ? WORLD_WIDTH * 0.7
                : WORLD_WIDTH / 2;
            p.y = WORLD_HEIGHT - 60;
          }
          p.targetX = p.x;
          p.targetY = p.y;
          p.facingFlip = false;
          p.flipAnim = 0;
        }
        // Clear hazards & reset boss swoop so revival feels fair!
        world.bossProjectiles = [];
        world.hazards = [];
        if (world.boss) {
          world.boss.actionState = 'PATROL';
          world.boss.y = world.boss.baseY;
          world.boss.swoopTimer = 4.5;
        }
        for (const chain of world.centipedes) {
          for (const seg of chain.segments) {
            if (world.orientation === 'HORIZONTAL' && seg.x < 220) {
              seg.x = (GRID_COLS - 4) * CELL_SIZE + CELL_SIZE / 2;
              seg.diving = false;
              seg.dx = -1;
              seg.targetRowY = null;
            } else if (world.orientation === 'VERTICAL' && seg.y > WORLD_HEIGHT - 220) {
              seg.y = 4 * CELL_SIZE + CELL_SIZE / 2;
              seg.diving = false;
              seg.dy = 1;
              seg.targetRowY = null;
            }
          }
        }
        world.phase = 'PLAYING';
        world.bannerText = isBoss ? 'SHIELDS RECHARGED · BOSS REMATCH!' : 'SHIELDS RESTORED · +2 LIVES!';
        world.bannerSubtext = null;
        world.bannerTimer = 2.4;
        world.events.push('POWERUP');
      } else if (world.phase === 'LEVEL_GATE') {
        // 1st try -> Prize + Advance; 2nd try -> Advance with no prize
        if (prevWrongAttempts === 0) {
          const reward = world.math.rewardPending;
          if (reward !== 'REVIVE' && reward !== 'BOSS_RETRY') {
            applyPowerUpToPlayers(world, reward);
          }
          world.stats.totalScore += 300;
          const p1 = world.players.find((p) => p.alive);
          if (p1) {
            p1.score += 300;
            addFloatingText(world, p1.x, p1.y - 28, '+300 PRIZE!', '#FDE047');
          }
          world.events.push('POWERUP');
        }
        startNextLevelWithIntro(world);
      } else if (world.phase === 'WAVE_VAULT') {
        const reward = world.math.rewardPending;
        if (reward !== 'REVIVE' && reward !== 'BOSS_RETRY') {
          applyPowerUpToPlayers(world, reward);
        }
        world.stats.totalScore += 250;
        const p1 = world.players.find((p) => p.alive);
        if (p1) {
          p1.score += 250;
          addFloatingText(world, p1.x, p1.y - 28, '+250 BONUS!', '#FDE047');
        }
        world.phase = 'PLAYING';
        world.events.push('POWERUP');
      }
    }
  } else {
    world.events.push('MATH_WRONG');
    if (
      (world.phase === 'LEVEL_GATE' || world.phase === 'WAVE_VAULT') &&
      world.math.wrongAttemptsOnPrompt >= 2
    ) {
      world.math.showExplanation = true;
    }
  }
  return correct;
}

export function acknowledgeMathExplanation(world: WorldSnapshot) {
  if (!world.math.showExplanation) return;
  world.math.showExplanation = false;
  world.math.currentPrompt = null;
  world.math.wrongAttemptsOnPrompt = 0;

  if (world.phase === 'LEVEL_GATE') {
    startNextLevelWithIntro(world);
  } else if (world.phase === 'WAVE_VAULT') {
    world.phase = 'PLAYING';
  }
}

export function skipMathChallenge(world: WorldSnapshot) {
  if (world.phase === 'MATH_RESCUE') {
    world.phase = 'GAME_OVER';
  } else if (world.phase === 'WAVE_VAULT') {
    world.phase = 'PLAYING';
  } else if (world.phase === 'LEVEL_GATE') {
    startNextLevelWithIntro(world);
  }
}

function damagePlayer(world: WorldSnapshot, player: PlayerState) {
  if (!player.alive || player.invulnTimer > 0) return;
  if (player.shieldTimer > 0) {
    player.shieldTimer = 0;
    player.invulnTimer = 1.2;
    spawnParticles(world, player.x, player.y, '#34D399', 14);
    addFloatingText(world, player.x, player.y - 24, 'SHIELD SAVED!', '#34D399');
    world.events.push('POWERUP');
    return;
  }

  player.hp -= 1;
  world.events.push('PLAYER_HIT');

  if (player.hp > 0) {
    player.invulnTimer = 0.85;
    spawnParticles(world, player.x, player.y, '#FBBF24', 10);
    addFloatingText(world, player.x, player.y - 24, `HULL ${player.hp}/${player.maxHp}`, '#FBBF24');
    return;
  }

  player.lives -= 1;
  player.weaponType = 'STANDARD';
  player.weaponTimer = 0;
  spawnParticles(world, player.x, player.y, player.color, 20);

  if (player.lives > 0) {
    player.hp = player.maxHp;
    player.invulnTimer = 1.75;
    addFloatingText(world, player.x, player.y - 24, 'LIFE LOST!', '#FB7185');
  } else {
    player.lives = 0;
    player.hp = 0;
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
  const dt = Math.min(0.05, Math.max(0.001, rawDt));

  if (world.phase === 'LEVEL_TRANSITION') {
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

    world.transition.timer = Math.max(0, world.transition.timer - dt);
    if (world.transition.timer <= 0) {
      if (world.transition.kind === 'OUTRO') {
        const rewards: PowerUpKind[] = ['TRIPLE', 'RAPID', 'SHIELD', 'HEART'];
        const reward = rewards[world.stats.wave % rewards.length];
        world.math = startMathChallenge(world.math, {
          requiredCount: 1,
          rewardPending: reward,
          isBossRescue: false,
        });
        world.phase = 'LEVEL_GATE';
        world.transition = {
          kind: 'NONE',
          timer: 0,
          duration: 0,
          title: '',
          subtitle: null,
        };
      } else {
        world.transition = {
          kind: 'NONE',
          timer: 0,
          duration: 0,
          title: '',
          subtitle: null,
        };
        world.phase = 'PLAYING';
      }
    }
    return world;
  }

  if (world.phase !== 'PLAYING') {
    return world;
  }

  world.tick += 1;

  if (world.bannerTimer > 0) {
    world.bannerTimer = Math.max(0, world.bannerTimer - dt);
    if (world.bannerTimer === 0) {
      world.bannerText = null;
      world.bannerSubtext = null;
    }
  }

  // Build quick crystal lookup
  const crystalMap = new Map<string, Crystal>();
  for (const c of world.crystals) {
    crystalMap.set(c.key, c);
  }

function resolvePlayerCrystalCollisions(
  p: PlayerState,
  crystals: Crystal[],
): boolean {
  const half = 11;
  const radius = 13;
  let collided = false;
  for (let iter = 0; iter < 2; iter++) {
    for (const c of crystals) {
      const cx = c.col * CELL_SIZE + CELL_SIZE / 2;
      const cy = c.row * CELL_SIZE + CELL_SIZE / 2;
      const nearestX = clamp(p.x, cx - half, cx + half);
      const nearestY = clamp(p.y, cy - half, cy + half);
      const dx = p.x - nearestX;
      const dy = p.y - nearestY;
      const distSq = dx * dx + dy * dy;
      if (distSq < radius * radius) {
        collided = true;
        const dist = Math.sqrt(distSq);
        if (dist > 0.0001) {
          const push = radius - dist;
          p.x += (dx / dist) * push;
          p.y += (dy / dist) * push;
        } else {
          const overlapX = half + radius - Math.abs(p.x - cx);
          const overlapY = half + radius - Math.abs(p.y - cy);
          if (overlapX < overlapY) {
            p.x += p.x >= cx ? overlapX : -overlapX;
          } else {
            p.y += p.y >= cy ? overlapY : -overlapY;
          }
        }
        p.x = clamp(p.x, PLAYER_MIN_X, PLAYER_MAX_X);
        p.y = clamp(p.y, PLAYER_MIN_Y, PLAYER_MAX_Y);
      }
    }
  }
  return collided;
}

  // 1. Update players & auto-fire (sub-stepped so ships cannot fly through crystal blocks)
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

    const lerp = Math.min(1, dt * 22);
    const totalDx = (p.targetX - p.x) * lerp;
    const totalDy = (p.targetY - p.y) * lerp;
    const stepDist = Math.hypot(totalDx, totalDy);
    const subSteps = Math.max(1, Math.min(8, Math.ceil(stepDist / 9)));
    const stepDx = totalDx / subSteps;
    const stepDy = totalDy / subSteps;
    let hitBlock = false;
    for (let s = 0; s < subSteps; s++) {
      p.x = clamp(p.x + stepDx, PLAYER_MIN_X, PLAYER_MAX_X);
      p.y = clamp(p.y + stepDy, PLAYER_MIN_Y, PLAYER_MAX_Y);
      if (resolvePlayerCrystalCollisions(p, world.crystals)) {
        hitBlock = true;
      }
    }
    if (hitBlock) {
      const leashDx = p.targetX - p.x;
      const leashDy = p.targetY - p.y;
      const leashDist = Math.hypot(leashDx, leashDy);
      if (leashDist > 48) {
        p.targetX = clamp(p.x + (leashDx / leashDist) * 48, PLAYER_MIN_X, PLAYER_MAX_X);
        p.targetY = clamp(p.y + (leashDy / leashDist) * 48, PLAYER_MIN_Y, PLAYER_MAX_Y);
      }
    }

    const flipTarget = p.facingFlip ? 1 : 0;
    if (p.flipAnim < flipTarget) {
      p.flipAnim = Math.min(1, p.flipAnim + dt * 6.5);
    } else if (p.flipAnim > flipTarget) {
      p.flipAnim = Math.max(0, p.flipAnim - dt * 6.5);
    }

    p.fireCooldown = Math.max(0, p.fireCooldown - dt);
    if (p.firing && p.fireCooldown <= 0 && world.bullets.length < 36) {
      const cooldown = p.weaponType === 'RAPID' ? 0.095 : 0.175;
      p.fireCooldown = cooldown;
      const baseAngle =
        world.orientation === 'VERTICAL'
          ? p.facingFlip
            ? Math.PI / 2
            : -Math.PI / 2
          : p.facingFlip
          ? Math.PI
          : 0;
      const aimCos = Math.cos(baseAngle);
      const aimSin = Math.sin(baseAngle);

      if (p.weaponType === 'TRIPLE') {
        const angles = [baseAngle, baseAngle - 0.18, baseAngle + 0.18];
        for (let i = 0; i < angles.length; i++) {
          const ang = angles[i];
          const spd = i === 0 ? 900 : 890;
          world.bullets.push({
            id: nextId('b'),
            ownerId: p.id,
            x: p.x + Math.cos(ang) * 16,
            y: p.y + Math.sin(ang) * 16,
            vx: Math.cos(ang) * spd,
            vy: Math.sin(ang) * spd,
            color: p.color,
          });
        }
      } else {
        world.bullets.push({
          id: nextId('b'),
          ownerId: p.id,
          x: p.x + aimCos * 18,
          y: p.y + aimSin * 18,
          vx: aimCos * 920,
          vy: aimSin * 920,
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
    if (b.y < -24 || b.y > WORLD_HEIGHT + 24 || b.x < -24 || b.x > WORLD_WIDTH + 24) {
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
          for (const chain of world.centipedes) {
            for (const seg of chain.segments) {
              spawnParticles(world, seg.x, seg.y, '#34D399', 6);
            }
          }
          addFloatingText(world, boss.x, boss.y, '+1500 BOSS CLEAR!', '#FBBF24');
          maybeDropPowerUp(world, boss.x, boss.y, 1.0);
          world.boss = null;
          world.bossProjectiles = [];
          world.centipedes = [];
          world.queuedChains = [];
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
          hitSeg.hp -= 1;
          if (hitSeg.hp > 0) {
            addScore(world, b.ownerId, 25);
            spawnParticles(world, hitSeg.x, hitSeg.y, '#FDE047', 6);
            world.events.push('HIT');
            break;
          }

          const pts = hitSeg.isHead ? 100 : 50;
          addScore(world, b.ownerId, pts);
          spawnParticles(world, hitSeg.x, hitSeg.y, hitSeg.isHead ? '#34D399' : '#22D3EE', 10);
          addFloatingText(world, hitSeg.x, hitSeg.y - 10, `+${pts}`, '#34D399');
          world.events.push('EXPLOSION');

          // Spawn a space crystal where segment popped (skip launch edge & player!)
          const col = toCol(hitSeg.x);
          const row = toRow(hitSeg.y);
          const canDropBlock =
            world.orientation === 'HORIZONTAL'
              ? col >= 2 && col <= GRID_COLS - 2
              : row >= 1 && row <= 25;
          if (canDropBlock) {
            const key = cellKey(col, row);
            const cx = col * CELL_SIZE + CELL_SIZE / 2;
            const cy = row * CELL_SIZE + CELL_SIZE / 2;
            const overlapsPlayer = world.players.some(
              (p) => p.alive && Math.abs(p.x - cx) < 28 && Math.abs(p.y - cy) < 28,
            );
            if (!crystalMap.has(key) && !overlapsPlayer) {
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
            const leadDx = before[0].dx;
            const leadDy = before[0].dy;
            const reversedTail = [...after].reverse();
            for (let k = 0; k < reversedTail.length; k++) {
              reversedTail[k].isHead = k === 0;
              if (world.orientation === 'HORIZONTAL') {
                reversedTail[k].dx = leadDx;
                reversedTail[k].dy = (leadDy === 1 ? -1 : 1) as 1 | -1;
              } else {
                reversedTail[k].dx = (leadDx === 1 ? -1 : 1) as 1 | -1;
                reversedTail[k].dy = leadDy;
              }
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

    // Check Boss Sticky Web hits (players can shoot webs to clear them!)
    if (!consumed) {
      for (let wIdx = 0; wIdx < world.bossProjectiles.length; wIdx++) {
        const bp = world.bossProjectiles[wIdx];
        if (bp.kind !== 'WEB') continue;
        const dx = b.x - bp.x;
        const dy = b.y - bp.y;
        if (dx * dx + dy * dy <= (bp.radius + 6) * (bp.radius + 6)) {
          consumed = true;
          bp.hp -= 1;
          spawnParticles(world, b.x, b.y, '#E9D5FF', 5);
          world.events.push('HIT');
          if (bp.hp <= 0) {
            addScore(world, b.ownerId, 100);
            addFloatingText(world, bp.x, bp.y - 10, '+100 WEB CLEARED!', '#E9D5FF');
            world.bossProjectiles.splice(wIdx, 1);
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

  // 3. Move Centipedes (head navigates along vertical or horizontal axis, body follows linked chain)
  for (const chain of world.centipedes) {
    if (chain.segments.length === 0) continue;
    const moveDist = chain.speed * dt;
    const head = chain.segments[0];
    head.isHead = true;

    if (world.orientation === 'HORIZONTAL') {
      if (head.diving) {
        head.x -= chain.speed * 1.45 * dt;
        const leftGoal = 1 * CELL_SIZE + CELL_SIZE / 2;
        if (head.x <= leftGoal) {
          head.x = leftGoal;
          head.diving = false;
          head.dx = 1;
        }
      } else if (head.targetRowY !== null) {
        const dirX = head.targetRowY > head.x ? 1 : -1;
        head.x += dirX * moveDist * 1.35;
        if ((dirX === 1 && head.x >= head.targetRowY) || (dirX === -1 && head.x <= head.targetRowY)) {
          head.x = head.targetRowY;
          head.targetRowY = null;
        }
      } else {
        const nextY = head.y + head.dy * moveDist;
        const curCol = toCol(head.x);
        const aheadRow = toRow(nextY + head.dy * 12);
        const hitWall = nextY <= 15 || nextY >= WORLD_HEIGHT - 15;
        const aheadCrystal = crystalMap.get(cellKey(curCol, aheadRow));

        if (hitWall || aheadCrystal) {
          if (aheadCrystal?.poisoned && curCol > 2) {
            head.diving = true;
          } else {
            let nextCol = curCol + head.dx;
            if (nextCol <= 0) {
              head.dx = 1;
              nextCol = curCol + 1;
            } else if (curCol <= 5 && head.dx === 1 && nextCol > 5) {
              head.dx = -1;
              nextCol = curCol - 1;
            }
            head.dy = (head.dy === 1 ? -1 : 1) as 1 | -1;
            head.targetRowY = clamp(nextCol, 1, GRID_COLS - 2) * CELL_SIZE + CELL_SIZE / 2;
            head.y = clamp(head.y, 16, WORLD_HEIGHT - 16);
          }
        } else {
          head.y = nextY;
        }
      }
    } else {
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
      if (world.orientation === 'HORIZONTAL') {
        seg.dx = Math.abs(vx) > 0.5 ? (vx > 0 ? 1 : -1) : prev.dx;
        seg.dy = Math.abs(vy) > 0.5 ? (vy > 0 ? 1 : -1) : prev.dy;
      } else {
        seg.dx = Math.abs(vx) > 0.5 ? (vx > 0 ? 1 : -1) : prev.dx;
        seg.dy = prev.dy;
      }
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

  // 3b. Spawn queued Starpede reinforcement waves so each level stays lively (~1 min)
  const activeSegCount = world.centipedes.reduce((s, c) => s + c.segments.length, 0);
  const maxConcurrentChains = world.stats.wave >= 6 ? 3 : world.stats.wave >= 2 ? 2 : 1;
  if (
    !world.stats.isBossStage &&
    world.queuedChains.length > 0 &&
    (world.centipedes.length === 0 ||
      (world.centipedes.length < maxConcurrentChains && activeSegCount <= 6))
  ) {
    const nextLen = world.queuedChains.shift()!;
    const cfg = getLevelConfig(world.stats.wave);
    const dir: 1 | -1 = world.queuedChains.length % 2 === 0 ? 1 : -1;
    const lane = pickSafeSpawnLane(world.players, world.orientation, 1);
    world.centipedes.push(
      spawnCentipedeChain(
        nextLen,
        cfg.speed,
        lane,
        dir,
        cfg.armoredHead,
        cfg.armoredBody,
        world.orientation,
      ),
    );
    const fx = world.orientation === 'HORIZONTAL' ? (GRID_COLS - 1 - lane) * CELL_SIZE : WORLD_WIDTH / 2;
    const fy = world.orientation === 'HORIZONTAL' ? WORLD_HEIGHT / 2 : lane * CELL_SIZE + 16;
    addFloatingText(world, fx, fy, 'NEW STARPEDE WAVE!', '#38BDF8');
  }

  // 4. Spawn & update Hazards (Spider, Flea, Scorpion) — flying bad guys pass freely over crystals
  const maxHazards = world.stats.wave >= 6 ? 4 : world.stats.wave >= 3 ? 3 : world.stats.wave >= 2 ? 2 : 1;
  if (world.hazards.length < maxHazards && Math.random() < dt * (0.24 + world.stats.wave * 0.05)) {
    const roll = Math.random();
    if (world.orientation === 'HORIZONTAL') {
      const leftBlocks = world.crystals.filter((c) => c.col <= 6).length;
      if (leftBlocks < 4 && roll < 0.45) {
        const row = Math.floor(Math.random() * GRID_ROWS);
        world.hazards.push({
          id: nextId('hz'),
          kind: 'FLEA',
          x: WORLD_WIDTH - 20,
          y: row * CELL_SIZE + 15,
          vx: -(175 + world.stats.wave * 10),
          vy: 0,
          hp: 2,
          radius: 14,
          timer: 0,
        });
      } else if (roll < 0.78) {
        const fromTop = Math.random() < 0.5;
        world.hazards.push({
          id: nextId('hz'),
          kind: 'SPIDER',
          x: 90,
          y: fromTop ? -16 : WORLD_HEIGHT + 16,
          vx: 115,
          vy: (fromTop ? 1 : -1) * (135 + world.stats.wave * 8),
          hp: 1,
          radius: 16,
          timer: 0,
        });
      } else if (world.stats.wave >= 2) {
        const fromTop = Math.random() < 0.5;
        const col = 5 + Math.floor(Math.random() * 13);
        world.hazards.push({
          id: nextId('hz'),
          kind: 'SCORPION',
          x: col * CELL_SIZE + 15,
          y: fromTop ? -16 : WORLD_HEIGHT + 16,
          vx: 0,
          vy: (fromTop ? 1 : -1) * (150 + world.stats.wave * 8),
          hp: 2,
          radius: 15,
          timer: 0,
        });
      }
    } else {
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
  }

  const nextHazards: Hazard[] = [];
  for (const hz of world.hazards) {
    hz.timer += dt;
    if (hz.kind === 'SPIDER') {
      hz.x += hz.vx * dt;
      hz.y += hz.vy * dt;
      if (world.orientation === 'HORIZONTAL') {
        if (hz.x < PLAYER_MIN_X) {
          hz.x = PLAYER_MIN_X;
          hz.vx = Math.abs(hz.vx);
        } else if (hz.x > 210) {
          hz.x = 210;
          hz.vx = -Math.abs(hz.vx);
        }
        if (Math.random() < dt * 1.4) {
          hz.vx = (Math.random() < 0.5 ? -1 : 1) * (110 + Math.random() * 70);
        }
      } else {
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
      }
      // Spider clears crystals it touches
      const key = cellKey(toCol(hz.x), toRow(hz.y));
      if (crystalMap.has(key)) {
        crystalMap.delete(key);
        world.crystals = world.crystals.filter((c) => c.key !== key);
      }
    } else if (hz.kind === 'FLEA') {
      hz.x += hz.vx * dt;
      hz.y += hz.vy * dt;
      if (hz.timer >= 0.28) {
        hz.timer = 0;
        const col = toCol(hz.x);
        const row = toRow(hz.y);
        const validDrop =
          world.orientation === 'HORIZONTAL'
            ? col >= 3 && col <= 20
            : row >= 3 && row <= 24;
        if (validDrop && Math.random() < 0.28) {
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
      hz.y += hz.vy * dt;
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

    if (
      hz.x >= -40 &&
      hz.x <= WORLD_WIDTH + 40 &&
      hz.y >= -40 &&
      hz.y <= WORLD_HEIGHT + 40
    ) {
      nextHazards.push(hz);
    }
  }
  world.hazards = nextHazards;

  // 5. Update Boss (Distinct Behaviors, Dive-Eat Lunges & Unique Projectiles)
  if (world.boss) {
    const boss = world.boss;
    boss.hitFlash = Math.max(0, boss.hitFlash - dt);
    const speedMult = boss.phase === 2 ? 1.32 : 1;
    const alivePlayers = world.players.filter((p) => p.alive);
    const targetPlayer =
      alivePlayers.length > 0
        ? alivePlayers.reduce((best, cur) =>
            Math.abs(cur.x - boss.x) < Math.abs(best.x - boss.x) ? cur : best,
          )
        : null;

    if (boss.actionState === 'PATROL') {
      boss.x += boss.vx * speedMult * dt;
      if (boss.x < boss.width / 2 + 16) {
        boss.x = boss.width / 2 + 16;
        boss.vx = Math.abs(boss.vx);
      } else if (boss.x > WORLD_WIDTH - boss.width / 2 - 16) {
        boss.x = WORLD_WIDTH - boss.width / 2 - 16;
        boss.vx = -Math.abs(boss.vx);
      }

      boss.swoopTimer -= dt;
      if (boss.swoopTimer <= 0 && targetPlayer && targetPlayer.y > boss.y + 80) {
        boss.actionState = 'TELEGRAPH';
        boss.stateTimer = 0.72;
        world.events.push('BOSS_ALERT');
      }
    } else if (boss.actionState === 'TELEGRAPH') {
      if (targetPlayer) {
        const dx = targetPlayer.x - boss.x;
        boss.x += clamp(dx, -220 * dt, 220 * dt);
      }
      boss.stateTimer -= dt;
      if (boss.stateTimer <= 0) {
        boss.actionState = 'SWOOPING';
      }
    } else if (boss.actionState === 'SWOOPING') {
      const diveSpeed = (boss.kind === 'BEE' ? 540 : boss.kind === 'TARANTULA' ? 500 : 450) * speedMult;
      boss.y += diveSpeed * dt;
      if (boss.y >= WORLD_HEIGHT - 96) {
        boss.y = WORLD_HEIGHT - 96;
        boss.actionState = 'RETURNING';
      }
    } else if (boss.actionState === 'RETURNING') {
      boss.y -= 340 * dt;
      if (boss.y <= boss.baseY) {
        boss.y = boss.baseY;
        boss.actionState = 'PATROL';
        boss.swoopTimer = boss.phase === 2 ? 3.8 : 5.2;
      }
    }

    // Distinct Boss Projectile Attacks
    boss.attackTimer -= dt;
    if (boss.attackTimer <= 0 && boss.actionState === 'PATROL') {
      if (boss.kind === 'BEE') {
        boss.attackTimer = boss.phase === 2 ? 1.05 : 1.45;
        const aimDx = targetPlayer ? targetPlayer.x - boss.x : 0;
        const aimDy = targetPlayer ? Math.max(120, targetPlayer.y - boss.y) : 400;
        const baseAngle = Math.atan2(aimDy, aimDx);
        const offsets = boss.phase === 2 ? [-0.22, 0, 0.22] : [-0.12, 0.12];
        const spd = boss.phase === 2 ? 330 : 285;
        for (const off of offsets) {
          const ang = baseAngle + off;
          world.bossProjectiles.push({
            id: nextId('bp'),
            kind: 'STINGER',
            x: boss.x,
            y: boss.y + boss.height / 2,
            vx: Math.cos(ang) * spd,
            vy: Math.sin(ang) * spd,
            radius: 7,
            trappedTimer: 0,
            hp: 1,
          });
        }
      } else if (boss.kind === 'BEETLE') {
        boss.attackTimer = boss.phase === 2 ? 1.25 : 1.7;
        const spread = boss.phase === 2 ? [-160, -80, 0, 80, 160] : [-105, 0, 105];
        for (const vx of spread) {
          world.bossProjectiles.push({
            id: nextId('bp'),
            kind: 'SHELL',
            x: boss.x,
            y: boss.y + boss.height / 2,
            vx,
            vy: boss.phase === 2 ? 265 : 225,
            radius: 9,
            trappedTimer: 0,
            hp: 1,
          });
        }
      } else {
        // TARANTULA: throws sticky webs that open into catch traps!
        boss.attackTimer = boss.phase === 2 ? 1.45 : 1.95;
        const webCount = boss.phase === 2 ? 2 : 1;
        for (let w = 0; w < webCount; w++) {
          const tx = targetPlayer
            ? clamp(targetPlayer.x + (w === 0 ? 0 : (Math.random() < 0.5 ? -110 : 110)), 50, WORLD_WIDTH - 50)
            : 100 + Math.random() * (WORLD_WIDTH - 200);
          const dx = tx - boss.x;
          const travelTime = 1.1;
          world.bossProjectiles.push({
            id: nextId('bp'),
            kind: 'WEB',
            x: boss.x,
            y: boss.y + boss.height / 2,
            vx: dx / travelTime,
            vy: 260,
            radius: 13,
            trappedTimer: 3.6 + Math.random() * 1.0,
            hp: 3,
          });
        }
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
    if (bp.kind === 'WEB') {
      if (bp.vy > 0) {
        bp.x += bp.vx * dt;
        bp.y += bp.vy * dt;
        // Stop and spread into a sticky web trap in the lower playfield
        if (bp.y >= 540 && (bp.y >= 740 || Math.random() < dt * 2.2)) {
          bp.vx = 0;
          bp.vy = 0;
          bp.radius = 27;
        }
      } else {
        bp.trappedTimer -= dt;
        if (bp.trappedTimer <= 0) continue;
      }
    } else {
      bp.x += bp.vx * dt;
      bp.y += bp.vy * dt;
    }

    if (bp.y > WORLD_HEIGHT + 24 || bp.x < -24 || bp.x > WORLD_WIDTH + 24) continue;

    let hit = false;
    for (const p of world.players) {
      if (!p.alive) continue;
      const dx = bp.x - p.x;
      const dy = bp.y - p.y;
      if (dx * dx + dy * dy <= (bp.radius + 12) * (bp.radius + 12)) {
        if (bp.kind === 'WEB') {
          addFloatingText(world, p.x, p.y - 26, 'CAUGHT IN WEB!', '#F0ABFC');
        }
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
    pu.x += pu.vx * dt;
    pu.y += pu.vy * dt;
    if (pu.y > WORLD_HEIGHT + 24 || pu.x < -24) continue;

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

  // 6b. Optional Floating Math Bonus Capsules (fly into one to grab a bonus equation!)
  world.mathDropTimer -= dt;
  if (world.mathDropTimer <= 0 && world.mathDrops.length === 0) {
    world.mathDropTimer = 14 + Math.random() * 6;
    const rewards: PowerUpKind[] = ['TRIPLE', 'RAPID', 'SHIELD', 'HEART'];
    const reward = rewards[Math.floor(Math.random() * rewards.length)];
    if (world.orientation === 'HORIZONTAL') {
      world.mathDrops.push({
        id: nextId('md'),
        x: WORLD_WIDTH + 32,
        y: 90 + Math.random() * (WORLD_HEIGHT - 180),
        vx: -64,
        vy: 0,
        reward,
        prompt: generateMathPrompt(world.math.tier),
      });
    } else {
      world.mathDrops.push({
        id: nextId('md'),
        x: 90 + Math.random() * (WORLD_WIDTH - 180),
        y: -26,
        vx: 0,
        vy: 64,
        reward,
        prompt: generateMathPrompt(world.math.tier),
      });
    }
  }

  const nextMathDrops: typeof world.mathDrops = [];
  for (const drop of world.mathDrops) {
    drop.x += drop.vx * dt;
    drop.y += drop.vy * dt;
    if (drop.y > WORLD_HEIGHT + 36 || drop.x < -64) continue;

    let grabbed = false;
    for (const p of world.players) {
      if (!p.alive) continue;
      const dx = drop.x - p.x;
      const dy = drop.y - p.y;
      if (dx * dx + dy * dy <= 44 * 44) {
        grabbed = true;
        world.math = {
          ...world.math,
          currentPrompt: drop.prompt,
          requiredCount: 1,
          solvedInChallenge: 0,
          lastFeedback: 'NONE',
          wrongAttemptsOnPrompt: 0,
          rewardPending: drop.reward,
          isBossRescue: false,
        };
        world.phase = 'WAVE_VAULT';
        world.events.push('POWERUP');
        break;
      }
    }
    if (!grabbed) nextMathDrops.push(drop);
  }
  world.mathDrops = nextMathDrops;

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

  // 8. Update Remaining Creature Count & Check Stage Clear -> Outro -> Gate
  if (world.stats.isBossStage) {
    world.stats.creaturesRemaining = world.boss ? Math.max(0, world.boss.hp) : 0;
  } else {
    const segLeft = world.centipedes.reduce((s, c) => s + c.segments.length, 0);
    const queuedLeft = world.queuedChains.reduce((s, len) => s + len, 0);
    world.stats.creaturesRemaining = segLeft + queuedLeft;
  }

  const stageCleared = world.stats.isBossStage
    ? !world.boss
    : world.centipedes.length === 0 && world.queuedChains.length === 0 && !world.boss;

  if (world.phase === 'PLAYING' && stageCleared) {
    world.events.push('WAVE_CLEAR');
    world.phase = 'LEVEL_TRANSITION';
    const nextLabel = world.stats.isBossStage
      ? `Level ${world.stats.wave + 1}`
      : world.stats.wave % 3 === 0
      ? `Boss ${Math.floor(world.stats.wave / 3)}`
      : `Level ${world.stats.wave + 1}`;
    world.transition = {
      kind: 'OUTRO',
      timer: 1.35,
      duration: 1.35,
      title: world.stats.isBossStage
        ? `BOSS ${world.stats.bossStageNumber} DEFEATED!`
        : `LEVEL ${world.stats.wave} COMPLETE!`,
      subtitle: `Opening Warp Gate to ${nextLabel}...`,
    };
  }

  return world;
}
