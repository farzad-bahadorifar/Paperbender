import {
  CommanderDef,
  CommanderId,
  Difficulty,
  DifficultyDef,
  LaneConfig,
  ModuleDef,
  ModuleId,
  UnitDef,
  UnitType,
} from './types';
import { smoothstep } from './utils';

export const WORLD_WIDTH = 1200;
export const WORLD_HEIGHT = 600;

export const LANES: readonly LaneConfig[] = [
  {
    index: 0,
    y: 140,
    gateY: 266,
    bandMin: 0,
    bandMax: 220,
    name: 'لاین بالا',
    shortName: 'بالا',
    p1Key: '۱',
    p2Key: '۷',
  },
  {
    index: 1,
    y: 300,
    gateY: 300,
    bandMin: 220,
    bandMax: 380,
    name: 'لاین وسط',
    shortName: 'وسط',
    p1Key: '۲',
    p2Key: '۸',
  },
  {
    index: 2,
    y: 460,
    gateY: 334,
    bandMin: 380,
    bandMax: 600,
    name: 'لاین پایین',
    shortName: 'پایین',
    p1Key: '۳',
    p2Key: '۹',
  },
];

export const LANE_CURVE = {
  playerGateX: 110,
  leftStraightX: 230,
  rightStraightX: 970,
  enemyGateX: 1090,
} as const;

export function getLaneCenterY(laneIndex: number, x: number): number {
  const lane = LANES[laneIndex] ?? LANES[1];
  if (x <= LANE_CURVE.playerGateX) return lane.gateY;
  if (x < LANE_CURVE.leftStraightX) {
    const t = smoothstep(LANE_CURVE.playerGateX, LANE_CURVE.leftStraightX, x);
    return lane.gateY + (lane.y - lane.gateY) * t;
  }
  if (x <= LANE_CURVE.rightStraightX) return lane.y;
  if (x < LANE_CURVE.enemyGateX) {
    const t = smoothstep(LANE_CURVE.rightStraightX, LANE_CURVE.enemyGateX, x);
    return lane.y + (lane.gateY - lane.y) * t;
  }
  return lane.gateY;
}

export function getLaneOffsetDamp(x: number): number {
  if (x < LANE_CURVE.leftStraightX) {
    return smoothstep(LANE_CURVE.playerGateX, LANE_CURVE.leftStraightX, x);
  }
  if (x > LANE_CURVE.rightStraightX) {
    return 1 - smoothstep(LANE_CURVE.rightStraightX, LANE_CURVE.enemyGateX, x);
  }
  return 1;
}

export const LANE_Y_OFFSETS = [0, -13, 13, -7, 7] as const;

export const PALETTE = {
  paperBg: '#F6F1E5',
  paperCard: '#FAF6EC',
  gridMinor: '#E6DEC8',
  gridMajor: '#DDD3BA',
  ink: '#292524',
  inkMuted: '#57534E',
  player: {
    primary: '#1D4ED8',
    light: '#3B82F6',
    dark: '#1E3A8A',
    crease: '#93C5FD',
    tint: 'rgba(29, 78, 216, 0.075)',
  },
  enemy: {
    primary: '#B91C1C',
    light: '#EF4444',
    dark: '#7F1D1D',
    crease: '#FCA5A5',
    tint: 'rgba(185, 28, 28, 0.075)',
  },
  neutral: {
    primary: '#D97706',
    light: '#F59E0B',
    dark: '#B45309',
    crease: '#FDE68A',
  },
} as const;

export const BASE_CONFIG = {
  maxHp: 1200,
  playerX: 82,
  enemyX: 1118,
  y: 300,
  radius: 52,
  perimeterMergeLeft: 240,
  perimeterMergeRight: 960,
} as const;

export const ECONOMY_CONFIG = {
  startingSheets: 380,
  baseIncomePerSec: 22,
  objectiveBonusPerSec: 18,
  maxSheets: 9999,
  startingDeskCapacity: 4,
  maxOverloadMargin: 4,
} as const;

export const OBJECTIVE_CONFIG = {
  x: 600,
  y: 300,
  radius: 95,
  captureTime: 3.5,
} as const;

export const UNIT_DEFS: Record<UnitType, UnitDef> = {
  star: {
    type: 'star',
    nameFa: 'ستاره',
    roleFa: 'ضدهوایی و سریع',
    p1Key: 'Q',
    p2Key: 'U',
    cost: 75,
    cooldown: 1.4,
    speed: 115,
    maxHp: 95,
    range: 130,
    domain: 'ground',
    baseDamage: 14,
    attackInterval: 0.72,
    canAttackAir: true,
    projectileSpeed: 430,
    radius: 15,
    multipliers: {
      air: 2.2,
      heavy_ground: 0.6,
      ground: 1.0,
      base: 1.0,
    },
  },
  rhino: {
    type: 'rhino',
    nameFa: 'کرگدن',
    roleFa: 'سنگین و ضدزمین',
    p1Key: 'W',
    p2Key: 'I',
    cost: 150,
    cooldown: 2.8,
    speed: 52,
    maxHp: 290,
    range: 115,
    domain: 'heavy_ground',
    baseDamage: 34,
    attackInterval: 1.35,
    canAttackAir: false,
    projectileSpeed: 310,
    radius: 21,
    multipliers: {
      air: 0,
      heavy_ground: 1.0,
      ground: 1.6,
      base: 1.4,
    },
  },
  jet: {
    type: 'jet',
    nameFa: 'موشک',
    roleFa: 'هوایی و ضدزره',
    p1Key: 'E',
    p2Key: 'O',
    cost: 175,
    cooldown: 3.2,
    speed: 92,
    maxHp: 135,
    range: 145,
    domain: 'air',
    baseDamage: 24,
    attackInterval: 1.05,
    canAttackAir: true,
    projectileSpeed: 470,
    radius: 16,
    multipliers: {
      air: 1.0,
      heavy_ground: 2.1,
      ground: 1.0,
      base: 1.3,
    },
  },
};

export const UNIT_ORDER: readonly UnitType[] = ['star', 'rhino', 'jet'];

export const COMMANDERS: Record<CommanderId, CommanderDef> = {
  fan_gust: {
    id: 'fan_gust',
    nameFa: 'بادافزار',
    powerNameFa: 'تندباد پنکه',
    targetHintFa: 'روی لاین انتخاب‌شده',
    passiveFa: 'موشک‌ها ۲۰٪ ارزان‌تر (۱۴۰ برگه) و ۲۰٪ سریع‌ترند.',
    powerDescFa: 'دشمنان لاین را عقب می‌راند و نیروهای خودی را شتاب می‌دهد.',
    accentHex: '#0EA5E9',
    secondaryHex: '#F59E0B',
    badgeClass: 'bg-sky-100 text-sky-900 border-sky-700',
    cooldown: 24,
    initialWarmup: 6,
    knockbackDist: 150,
    knockbackDuration: 0.45,
    damage: 18,
    buffDuration: 4.5,
    speedBonus: 0.4,
    attackRateBonus: 0.2,
  },
  archive_stamp: {
    id: 'archive_stamp',
    nameFa: 'سخت‌افزار',
    powerNameFa: 'مُهر بایگانی شد',
    targetHintFa: 'روی لاین انتخاب‌شده',
    passiveFa: 'کرگدن‌ها دولایه و مقاوم‌ترند (+۳۰٪ جان بیشتر).',
    powerDescFa: 'دشمنان محدوده در همان لاین را ۴ ثانیه قفل و +۲۵٪ آسیب‌پذیر می‌کند.',
    accentHex: '#92400E',
    secondaryHex: '#059669',
    badgeClass: 'bg-emerald-100 text-emerald-900 border-emerald-800',
    cooldown: 28,
    initialWarmup: 6,
    radius: 165,
    stunDuration: 4.0,
    vulnDuration: 4.0,
    vulnMult: 1.25,
    damage: 35,
  },
  ink_spring: {
    id: 'ink_spring',
    nameFa: 'جان‌افزار',
    powerNameFa: 'چشمهٔ جوهر',
    targetHintFa: 'سراسری + ۲ ستاره وسط',
    passiveFa: 'درآمد پایه +۴ برگه/ثانیه و ترمیم تدریجی جان همه نیروها.',
    powerDescFa: '+۱۲۰ برگه فوری، ترمیم همه نیروها و اعزام ۲ ستاره تقویتی در لاین وسط.',
    accentHex: '#0F766E',
    secondaryHex: '#1E3A8A',
    badgeClass: 'bg-teal-100 text-teal-900 border-teal-800',
    cooldown: 26,
    initialWarmup: 6,
    passiveIncomeBonus: 4,
    passiveHealPerSec: 4,
    instantSheets: 120,
    instantHeal: 45,
    buffDuration: 5.0,
    healPerSec: 16,
    attackRateBonus: 0.25,
  },
};

export const COMMANDER_ORDER: readonly CommanderId[] = ['fan_gust', 'archive_stamp', 'ink_spring'];

export const BASE_MODULES: Record<ModuleId, ModuleDef> = {
  workboard: {
    id: 'workboard',
    nameFa: 'تخته کار',
    shortFa: 'تخته',
    descFa: '+۳ ظرفیت میز',
    maxLevel: 5,
    baseCost: 110,
    costStep: 35,
    capacityGain: 3,
    capacityCost: 0,
  },
  cutter: {
    id: 'cutter',
    nameFa: 'کاتر کاغذ',
    shortFa: 'کاتر',
    descFa: '+۷ برگه/ثانیه (۲ ظرفیت)',
    maxLevel: 5,
    baseCost: 125,
    costStep: 40,
    incomeGain: 7,
    capacityCost: 2,
  },
  stapler: {
    id: 'stapler',
    nameFa: 'منگنه‌زن خودکار',
    shortFa: 'منگنه',
    descFa: 'برجک دفاعی قلعه (۲ ظرفیت)',
    maxLevel: 3,
    baseCost: 145,
    costStep: 55,
    range: 270,
    capacityCost: 2,
  },
};

export const MODULE_ORDER: readonly ModuleId[] = ['workboard', 'cutter', 'stapler'];

export const DIFFICULTIES: Record<Difficulty, DifficultyDef> = {
  easy: { id: 'easy', nameFa: 'آسان', scoreMult: 0.85, aiBaseDelay: 1.45, aiIncomeMult: 0.85 },
  normal: { id: 'normal', nameFa: 'معمولی', scoreMult: 1.0, aiBaseDelay: 1.02, aiIncomeMult: 1.0 },
  hard: { id: 'hard', nameFa: 'سخت', scoreMult: 1.3, aiBaseDelay: 0.72, aiIncomeMult: 1.08 },
};

export const DIFFICULTY_ORDER: readonly Difficulty[] = ['easy', 'normal', 'hard'];

export function getModuleCost(moduleId: ModuleId, currentLevel: number): number {
  const def = BASE_MODULES[moduleId];
  return def.baseCost + currentLevel * def.costStep;
}

export function getEffectiveUnitCost(commanderId: CommanderId, unitType: UnitType): number {
  const base = UNIT_DEFS[unitType].cost;
  if (commanderId === 'fan_gust' && unitType === 'jet') {
    return Math.round(base * 0.8);
  }
  return base;
}

export function getEffectiveUnitSpeed(commanderId: CommanderId, unitType: UnitType): number {
  const base = UNIT_DEFS[unitType].speed;
  if (commanderId === 'fan_gust' && unitType === 'jet') {
    return base * 1.2;
  }
  return base;
}

export function getEffectiveUnitMaxHp(commanderId: CommanderId, unitType: UnitType): number {
  const base = UNIT_DEFS[unitType].maxHp;
  if (commanderId === 'archive_stamp' && unitType === 'rhino') {
    return Math.round(base * 1.3);
  }
  return base;
}
