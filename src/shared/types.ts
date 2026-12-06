export type GameMode = 'SOLO' | 'LOCAL_2P' | 'ONLINE_2P';

export type GamePhase =
  | 'TITLE_MENU'
  | 'LOBBY'
  | 'PLAYING'
  | 'LEVEL_TRANSITION'
  | 'LEVEL_GATE'
  | 'MATH_RESCUE'
  | 'WAVE_VAULT'
  | 'PAUSED'
  | 'GAME_OVER';

export type WeaponType = 'STANDARD' | 'TRIPLE' | 'RAPID';

export type PowerUpKind = 'TRIPLE' | 'RAPID' | 'SHIELD' | 'HEART';

export type HazardKind = 'SPIDER' | 'FLEA' | 'SCORPION';

export type StageOrientation = 'VERTICAL' | 'HORIZONTAL';

export type BiomeId =
  | 'ORBIT'
  | 'SOLAR'
  | 'NEBULA'
  | 'CRYO'
  | 'CYBER'
  | 'JUNGLE'
  | 'QUANTUM'
  | 'DESERT'
  | 'MAGMA';

export interface PlayerState {
  id: 1 | 2;
  name: string;
  x: number;
  y: number;
  targetX: number;
  targetY: number;
  firing: boolean;
  facingFlip: boolean;
  flipAnim: number;
  fireCooldown: number;
  lives: number;
  maxLives: number;
  hp: number;
  maxHp: number;
  shieldTimer: number;
  invulnTimer: number;
  weaponType: WeaponType;
  weaponTimer: number;
  score: number;
  color: string;
  alive: boolean;
}

export interface CentipedeSegment {
  id: string;
  x: number;
  y: number;
  dx: 1 | -1;
  dy: 1 | -1;
  isHead: boolean;
  diving: boolean;
  targetRowY: number | null;
  hp: number;
}

export interface CentipedeChain {
  id: string;
  segments: CentipedeSegment[];
  speed: number;
}

export interface Crystal {
  key: string;
  col: number;
  row: number;
  hp: number;
  maxHp: number;
  poisoned: boolean;
}

export interface Bullet {
  id: string;
  ownerId: 1 | 2;
  x: number;
  y: number;
  vx: number;
  vy: number;
  color: string;
}

export interface Hazard {
  id: string;
  kind: HazardKind;
  x: number;
  y: number;
  vx: number;
  vy: number;
  hp: number;
  radius: number;
  timer: number;
}

export interface MathBonusDrop {
  id: string;
  x: number;
  y: number;
  vx: number;
  vy: number;
  reward: PowerUpKind;
  prompt: MathPrompt;
}

export interface PowerUp {
  id: string;
  kind: PowerUpKind;
  x: number;
  y: number;
  vx: number;
  vy: number;
  radius: number;
}

export type BossKind = 'BEE' | 'BEETLE' | 'TARANTULA';

export type BossActionState = 'PATROL' | 'TELEGRAPH' | 'SWOOPING' | 'RETURNING';

export type BossProjectileKind = 'STINGER' | 'SHELL' | 'WEB';

export interface BossProjectile {
  id: string;
  kind: BossProjectileKind;
  x: number;
  y: number;
  vx: number;
  vy: number;
  radius: number;
  trappedTimer: number;
  hp: number;
}

export interface BossState {
  kind: BossKind;
  name: string;
  x: number;
  y: number;
  baseY: number;
  vx: number;
  width: number;
  height: number;
  hp: number;
  maxHp: number;
  phase: 1 | 2;
  actionState: BossActionState;
  stateTimer: number;
  swoopTimer: number;
  attackTimer: number;
  droneTimer: number;
  hitFlash: number;
}

export interface Particle {
  id: string;
  x: number;
  y: number;
  vx: number;
  vy: number;
  life: number;
  maxLife: number;
  color: string;
  size: number;
}

export interface FloatingText {
  id: string;
  x: number;
  y: number;
  text: string;
  color: string;
  life: number;
  maxLife: number;
}

export interface MathPrompt {
  id: string;
  expression: string;
  correctAnswer: number;
  choices: number[];
  tier: 1 | 2 | 3 | 4;
  hintText: string;
  explanationText: string;
  hintGroups?: { count: number; groups: number; op: '+' | '-' | '×' | '÷' };
}

export interface AdaptiveMathState {
  tier: 1 | 2 | 3 | 4;
  streak: number;
  totalCorrect: number;
  totalAttempts: number;
  rescuesUsed: number;
  bossRetries: number;
  currentPrompt: MathPrompt | null;
  requiredCount: number;
  solvedInChallenge: number;
  lastFeedback: 'NONE' | 'CORRECT' | 'WRONG';
  wrongAttemptsOnPrompt: number;
  showExplanation: boolean;
  rewardPending: PowerUpKind | 'REVIVE' | 'BOSS_RETRY';
  isBossRescue: boolean;
}

export interface LevelTransitionState {
  kind: 'NONE' | 'OUTRO' | 'INTRO';
  timer: number;
  duration: number;
  title: string;
  subtitle: string | null;
}

export interface GameStats {
  totalScore: number;
  wave: number;
  isBossStage: boolean;
  bossStageNumber: number;
  creaturesRemaining: number;
  creaturesTotal: number;
  centipedesDefeated: number;
  bossesDefeated: number;
}

export interface WorldSnapshot {
  mode: GameMode;
  phase: GamePhase;
  orientation: StageOrientation;
  biome: BiomeId;
  players: PlayerState[];
  centipedes: CentipedeChain[];
  queuedChains: number[];
  crystals: Crystal[];
  bullets: Bullet[];
  hazards: Hazard[];
  powerUps: PowerUp[];
  mathDrops: MathBonusDrop[];
  mathDropTimer: number;
  boss: BossState | null;
  bossProjectiles: BossProjectile[];
  particles: Particle[];
  floatingTexts: FloatingText[];
  math: AdaptiveMathState;
  stats: GameStats;
  bannerText: string | null;
  bannerSubtext: string | null;
  bannerTimer: number;
  transition: LevelTransitionState;
  events: GameSoundEvent[];
  tick: number;
}

export type GameSoundEvent =
  | 'LASER'
  | 'HIT'
  | 'EXPLOSION'
  | 'POWERUP'
  | 'PLAYER_HIT'
  | 'BOSS_ALERT'
  | 'WAVE_CLEAR'
  | 'MATH_CORRECT'
  | 'MATH_WRONG';

export interface PlayerInputPayload {
  playerId: 1 | 2;
  targetX: number;
  targetY: number;
  firing: boolean;
  flipToggle?: boolean;
}

export interface RoomMemberInfo {
  playerId: 1 | 2;
  name: string;
  ready: boolean;
}

export type ClientWsMessage =
  | { type: 'room:create'; name: string }
  | { type: 'room:join'; code: string; name: string }
  | { type: 'room:ready'; ready: boolean }
  | { type: 'room:start' }
  | { type: 'player:input'; input: PlayerInputPayload }
  | { type: 'math:answer'; choice: number }
  | { type: 'math:skip' }
  | { type: 'math:acknowledge' }
  | { type: 'game:pause'; paused: boolean }
  | { type: 'game:restart' };

export type ServerWsMessage =
  | {
      type: 'room:state';
      code: string;
      playerId: 1 | 2;
      members: RoomMemberInfo[];
      started: boolean;
    }
  | { type: 'room:error'; message: string }
  | { type: 'world:snapshot'; snapshot: WorldSnapshot }
  | { type: 'room:closed'; reason: string };
