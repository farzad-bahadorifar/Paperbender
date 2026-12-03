export type Faction = 'player' | 'enemy';
export type GameMode = '1p' | '2p';
export type Difficulty = 'easy' | 'normal' | 'hard';
export type GameStatus = 'start' | 'playing' | 'paused' | 'victory' | 'defeat';

export type UnitType = 'star' | 'rhino' | 'jet';
export type UnitDomain = 'ground' | 'heavy_ground' | 'air';
export type CommanderId = 'fan_gust' | 'archive_stamp' | 'ink_spring';
export type ModuleId = 'workboard' | 'cutter' | 'stapler';

export interface LaneConfig {
  index: number;
  y: number;
  gateY: number;
  bandMin: number;
  bandMax: number;
  name: string;
  shortName: string;
  p1Key: string;
  p2Key: string;
}

export interface UnitDef {
  type: UnitType;
  nameFa: string;
  roleFa: string;
  p1Key: string;
  p2Key: string;
  cost: number;
  cooldown: number;
  speed: number;
  maxHp: number;
  range: number;
  domain: UnitDomain;
  baseDamage: number;
  attackInterval: number;
  canAttackAir: boolean;
  projectileSpeed: number;
  radius: number;
  multipliers: Record<UnitDomain | 'base', number>;
}

export interface CommanderDef {
  id: CommanderId;
  nameFa: string;
  powerNameFa: string;
  targetHintFa: string;
  passiveFa: string;
  powerDescFa: string;
  accentHex: string;
  secondaryHex: string;
  badgeClass: string;
  cooldown: number;
  initialWarmup: number;
  knockbackDist?: number;
  knockbackDuration?: number;
  damage?: number;
  buffDuration?: number;
  speedBonus?: number;
  attackRateBonus?: number;
  radius?: number;
  stunDuration?: number;
  vulnDuration?: number;
  vulnMult?: number;
  passiveIncomeBonus?: number;
  passiveHealPerSec?: number;
  instantSheets?: number;
  instantHeal?: number;
  healPerSec?: number;
}

export interface ModuleDef {
  id: ModuleId;
  nameFa: string;
  shortFa: string;
  descFa: string;
  maxLevel: number;
  baseCost: number;
  costStep: number;
  capacityGain?: number;
  incomeGain?: number;
  range?: number;
  capacityCost: number;
}

export interface DifficultyDef {
  id: Difficulty;
  nameFa: string;
  scoreMult: number;
  aiBaseDelay: number;
  aiIncomeMult: number;
}

export interface UnitEntity {
  id: number;
  faction: Faction;
  type: UnitType;
  domain: UnitDomain;
  lane: number;
  x: number;
  y: number;
  yOffset: number;
  facingAngle: number;
  hp: number;
  maxHp: number;
  isArmoredRhino: boolean;
  attackTimer: number;
  spinAngle: number;
  bobPhase: number;
  hitFlash: number;
  spawnScale: number;
  stunTimer: number;
  vulnTimer: number;
  knockbackVx: number;
  knockbackTimer: number;
}

export interface BaseEntity {
  faction: Faction;
  x: number;
  y: number;
  hp: number;
  maxHp: number;
  hitFlash: number;
  turretAngle: number;
  turretCooldown: number;
}

export interface ProjectileEntity {
  id: number;
  faction: Faction;
  unitType: UnitType | 'staple';
  x: number;
  y: number;
  targetUnitId: number | null;
  targetBaseFaction: Faction | null;
  tx: number;
  ty: number;
  speed: number;
  damage: number;
  isSuperEffective: boolean;
}

export interface CrumpleShard {
  dx: number;
  dy: number;
  rot: number;
  vRot: number;
  size: number;
}

export interface CrumpleEffect {
  x: number;
  y: number;
  faction: Faction;
  life: number;
  maxLife: number;
  shards: CrumpleShard[];
}

export interface FloatingIndicator {
  x: number;
  y: number;
  text: string;
  color: string;
  life: number;
  maxLife: number;
}

export interface WindScrap {
  x: number;
  yOff: number;
  speed: number;
  size: number;
  rot: number;
}

export type PowerVfx =
  | {
      kind: 'fan_gust';
      faction: Faction;
      lane: number;
      life: number;
      maxLife: number;
      scraps: WindScrap[];
    }
  | {
      kind: 'archive_stamp';
      faction: Faction;
      x: number;
      y: number;
      radius: number;
      life: number;
      maxLife: number;
    }
  | {
      kind: 'ink_spring';
      faction: Faction;
      x: number;
      y: number;
      life: number;
      maxLife: number;
    };

export interface ActiveBuff {
  faction: Faction;
  kind: 'fan_gust' | 'ink_spring';
  lane: number;
  remaining: number;
  maxDuration: number;
}

export interface PendingEnemyPower {
  commanderId: CommanderId;
  lane: number;
  targetX: number;
  timer: number;
  maxTimer: number;
}

export interface BannerNotification {
  text: string;
  color: string;
  life: number;
  maxLife: number;
}

export interface ObjectiveState {
  x: number;
  y: number;
  radius: number;
  owner: 'neutral' | Faction;
  capturingFaction: Faction | null;
  progress: number;
  contested: boolean;
}

export interface FactionHudSnapshot {
  commander: CommanderId;
  commanderCd: number;
  selectedLane: number;
  sheets: number;
  income: number;
  baseHp: number;
  baseMaxHp: number;
  cooldowns: Record<UnitType, number>;
  modules: Record<ModuleId, number>;
  deskCapacity: number;
  deskUsed: number;
  overloaded: boolean;
}

export interface HudSnapshot {
  status: GameStatus;
  mode: GameMode;
  difficulty: Difficulty;
  matchTime: number;
  objectiveOwner: 'neutral' | Faction;
  objectiveProgress: number;
  objectiveCapturing: Faction | null;
  objectiveContested: boolean;
  p1: FactionHudSnapshot;
  p2: FactionHudSnapshot;
}

export interface MatchSummary {
  mode: GameMode;
  difficulty: Difficulty;
  diffMult: number;
  victory: boolean;
  durationSeconds: number;
  playerUnitsFolded: number;
  enemyUnitsFolded: number;
  enemyUnitsCrumpled: number;
  playerUnitsCrumpled: number;
  objectiveControlSeconds: number;
  enemyObjectiveControlSeconds: number;
  tacticalScore: number;
  commanderId: CommanderId;
}

export interface DailyDeskRule {
  id: string;
  title: string;
  description: string;
  bestScore: number;
  source?: 'edge' | 'local';
}

export interface LeaderboardEntry {
  playerName: string;
  commanderId: CommanderId;
  difficulty: Difficulty;
  score: number;
  durationSeconds: number;
  createdAt: number;
}

export interface ScoreSubmissionResult {
  saved: boolean;
  isNewRecord: boolean;
  bestScore: number;
  source: 'edge' | 'local';
}
