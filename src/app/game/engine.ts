import { MusicMood, soundEngine } from './audio';
import {
  BASE_CONFIG,
  BASE_MODULES,
  COMMANDER_ORDER,
  COMMANDERS,
  DIFFICULTIES,
  ECONOMY_CONFIG,
  getEffectiveUnitCost,
  getEffectiveUnitMaxHp,
  getEffectiveUnitSpeed,
  getLaneCenterY,
  getLaneOffsetDamp,
  getModuleCost,
  LANE_CURVE,
  LANE_Y_OFFSETS,
  LANES,
  OBJECTIVE_CONFIG,
  PALETTE,
  UNIT_DEFS,
  UNIT_ORDER,
} from './constants';
import {
  ActiveBuff,
  BannerNotification,
  BaseEntity,
  CommanderId,
  CrumpleEffect,
  CrumpleShard,
  Difficulty,
  Faction,
  FactionHudSnapshot,
  FloatingIndicator,
  GameMode,
  GameStatus,
  HudSnapshot,
  MatchSummary,
  ModuleId,
  ObjectiveState,
  PendingEnemyPower,
  PowerVfx,
  ProjectileEntity,
  UnitEntity,
  UnitType,
  WindScrap,
} from './types';
import { toPersianDigits } from './utils';

export class KaghazAfzarEngine {
  status: GameStatus = 'start';
  mode: GameMode = '1p';
  difficulty: Difficulty = 'normal';
  lang: 'fa' | 'en' = 'fa';
  matchTime = 0;
  screenShake = 0;

  selectedCommanders: Record<Faction, CommanderId> = {
    player: 'fan_gust',
    enemy: 'archive_stamp',
  };
  commanders: Record<Faction, CommanderId> = {
    player: 'fan_gust',
    enemy: 'archive_stamp',
  };
  selectedLanes: Record<Faction, number> = { player: 1, enemy: 1 };
  commanderCooldowns: Record<Faction, number> = { player: 6, enemy: 8.5 };

  bases!: Record<Faction, BaseEntity>;
  modules!: Record<Faction, Record<ModuleId, number>>;
  sheets!: Record<Faction, number>;
  cooldowns!: Record<Faction, Record<UnitType, number>>;
  laneSpawnCounters!: Record<Faction, [number, number, number]>;
  objective!: ObjectiveState;

  units: UnitEntity[] = [];
  projectiles: ProjectileEntity[] = [];
  crumples: CrumpleEffect[] = [];
  floats: FloatingIndicator[] = [];
  powerVfx: PowerVfx[] = [];
  activeBuffs: ActiveBuff[] = [];
  pendingEnemyPower: PendingEnemyPower | null = null;
  bannerNotification: BannerNotification | null = null;

  private nextId = 1;
  private musicMood: MusicMood = 'calm';
  private battleMoodUntil = -1;
  private onDiscreteEvent: () => void;
  private telemetry = {
    playerUnitsFolded: 0,
    enemyUnitsFolded: 0,
    playerUnitsCrumpled: 0,
    enemyUnitsCrumpled: 0,
    playerObjectiveSeconds: 0,
    enemyObjectiveSeconds: 0,
  };
  private ai = {
    decisionTimer: 1.02,
    comboQueue: null as { lane: number; unitType: UnitType } | null,
  };

  constructor(onDiscreteEvent?: () => void) {
    this.onDiscreteEvent = onDiscreteEvent ?? (() => {});
    this.reset('start');
  }

  setLang(lang: 'fa' | 'en'): void {
    this.lang = lang;
  }

  configureMatch(opts: {
    mode?: GameMode;
    difficulty?: Difficulty;
    p1Commander?: CommanderId;
    p2Commander?: CommanderId;
  }): void {
    if (opts.mode) this.mode = opts.mode;
    if (opts.difficulty) this.difficulty = opts.difficulty;
    if (opts.p1Commander && COMMANDERS[opts.p1Commander]) {
      this.selectedCommanders.player = opts.p1Commander;
    }
    if (opts.p2Commander && COMMANDERS[opts.p2Commander]) {
      this.selectedCommanders.enemy = opts.p2Commander;
    }
    this.commanders.player = this.selectedCommanders.player;
    this.commanders.enemy = this.selectedCommanders.enemy;
    this.onDiscreteEvent();
  }

  reset(initialStatus: GameStatus = 'playing'): void {
    this.status = initialStatus;
    this.matchTime = 0;
    this.selectedLanes = { player: 1, enemy: 1 };
    this.screenShake = 0;
    this.musicMood = 'calm';
    this.battleMoodUntil = -1;

    const p1Cmd = this.selectedCommanders.player;
    let p2Cmd = this.selectedCommanders.enemy;
    if (this.mode === '1p') {
      const others = COMMANDER_ORDER.filter((id) => id !== p1Cmd);
      p2Cmd = others[Math.floor(Math.random() * others.length)] ?? 'archive_stamp';
    }

    this.commanders = { player: p1Cmd, enemy: p2Cmd };

    this.commanderCooldowns = {
      player: COMMANDERS[p1Cmd].initialWarmup,
      enemy: COMMANDERS[p2Cmd].initialWarmup + (this.mode === '1p' ? 2.5 : 0),
    };

    this.pendingEnemyPower = null;
    this.bannerNotification = null;

    this.bases = {
      player: {
        faction: 'player',
        x: BASE_CONFIG.playerX,
        y: BASE_CONFIG.y,
        hp: BASE_CONFIG.maxHp,
        maxHp: BASE_CONFIG.maxHp,
        hitFlash: 0,
        turretAngle: 0,
        turretCooldown: 0,
      },
      enemy: {
        faction: 'enemy',
        x: BASE_CONFIG.enemyX,
        y: BASE_CONFIG.y,
        hp: BASE_CONFIG.maxHp,
        maxHp: BASE_CONFIG.maxHp,
        hitFlash: 0,
        turretAngle: Math.PI,
        turretCooldown: 0,
      },
    };

    this.modules = {
      player: { workboard: 0, cutter: 0, stapler: 0 },
      enemy: { workboard: 0, cutter: 0, stapler: 0 },
    };

    this.sheets = {
      player: ECONOMY_CONFIG.startingSheets,
      enemy: ECONOMY_CONFIG.startingSheets,
    };

    this.cooldowns = {
      player: { star: 0, rhino: 0, jet: 0 },
      enemy: { star: 0, rhino: 0, jet: 0 },
    };

    this.laneSpawnCounters = {
      player: [0, 0, 0],
      enemy: [0, 0, 0],
    };

    this.objective = {
      x: OBJECTIVE_CONFIG.x,
      y: OBJECTIVE_CONFIG.y,
      radius: OBJECTIVE_CONFIG.radius,
      owner: 'neutral',
      capturingFaction: null,
      progress: 0,
      contested: false,
    };

    this.units = [];
    this.projectiles = [];
    this.crumples = [];
    this.floats = [];
    this.powerVfx = [];
    this.activeBuffs = [];

    this.telemetry = {
      playerUnitsFolded: 0,
      enemyUnitsFolded: 0,
      playerUnitsCrumpled: 0,
      enemyUnitsCrumpled: 0,
      playerObjectiveSeconds: 0,
      enemyObjectiveSeconds: 0,
    };

    this.ai = {
      decisionTimer: DIFFICULTIES[this.difficulty].aiBaseDelay,
      comboQueue: null,
    };

    this.onDiscreteEvent();
  }

  startMatch(): void {
    this.reset('playing');
    soundEngine.playFold();
  }

  togglePause(): void {
    if (this.status === 'playing') {
      this.status = 'paused';
      this.onDiscreteEvent();
    } else if (this.status === 'paused') {
      this.status = 'playing';
      this.onDiscreteEvent();
    }
  }

  setPaused(paused: boolean): void {
    if (paused && this.status === 'playing') {
      this.status = 'paused';
      this.onDiscreteEvent();
    } else if (!paused && this.status === 'paused') {
      this.status = 'playing';
      this.onDiscreteEvent();
    }
  }

  selectLane(faction: Faction, laneIndex: number): void {
    if (laneIndex < 0 || laneIndex > 2) return;
    if (this.selectedLanes[faction] !== laneIndex) {
      this.selectedLanes[faction] = laneIndex;
      this.onDiscreteEvent();
    }
  }

  getDeskStats(faction: Faction): { capacity: number; used: number; overloaded: boolean } {
    const m = this.modules[faction];
    const capacity =
      ECONOMY_CONFIG.startingDeskCapacity + m.workboard * (BASE_MODULES.workboard.capacityGain ?? 3);
    const used =
      m.cutter * BASE_MODULES.cutter.capacityCost + m.stapler * BASE_MODULES.stapler.capacityCost;
    return { capacity, used, overloaded: used > capacity };
  }

  getIncomeRate(faction: Faction): number {
    let rate = ECONOMY_CONFIG.baseIncomePerSec;
    if (this.objective.owner === faction) rate += ECONOMY_CONFIG.objectiveBonusPerSec;
    if (this.commanders[faction] === 'ink_spring') {
      rate += COMMANDERS.ink_spring.passiveIncomeBonus ?? 4;
    }
    rate += this.modules[faction].cutter * (BASE_MODULES.cutter.incomeGain ?? 7);

    if (this.mode === '1p' && faction === 'enemy') {
      rate *= DIFFICULTIES[this.difficulty].aiIncomeMult;
    }
    return Math.round(rate * 10) / 10;
  }

  canUpgradeModule(faction: Faction, moduleId: ModuleId): boolean {
    if (this.status !== 'playing') return false;
    const def = BASE_MODULES[moduleId];
    const lv = this.modules[faction][moduleId];
    if (lv >= def.maxLevel) return false;
    const cost = getModuleCost(moduleId, lv);
    if (this.sheets[faction] < cost) return false;
    if (def.capacityCost > 0) {
      const { capacity, used } = this.getDeskStats(faction);
      if (used + def.capacityCost > capacity + ECONOMY_CONFIG.maxOverloadMargin) {
        return false;
      }
    }
    return true;
  }

  upgradeModule(faction: Faction, moduleId: ModuleId): boolean {
    if (!this.canUpgradeModule(faction, moduleId)) return false;
    const lv = this.modules[faction][moduleId];
    const cost = getModuleCost(moduleId, lv);
    this.sheets[faction] -= cost;
    this.modules[faction][moduleId] = lv + 1;
    soundEngine.playModuleUpgrade();

    const base = this.bases[faction];
    const modName =
      this.lang === 'en'
        ? moduleId === 'workboard'
          ? 'Board'
          : moduleId === 'cutter'
            ? 'Cutter'
            : 'Stapler'
        : BASE_MODULES[moduleId].shortFa;
    this.floats.push({
      x: base.x + (faction === 'player' ? 24 : -24),
      y: base.y - 78,
      text:
        this.lang === 'en'
          ? `${modName} Lv.${lv + 1}`
          : `${modName} سطح ${toPersianDigits(lv + 1)}`,
      color: faction === 'player' ? PALETTE.player.primary : PALETTE.enemy.primary,
      life: 1.3,
      maxLife: 1.3,
    });
    this.onDiscreteEvent();
    return true;
  }

  canSpawn(faction: Faction, unitType: UnitType): boolean {
    if (this.status !== 'playing') return false;
    const cost = getEffectiveUnitCost(this.commanders[faction], unitType);
    return this.sheets[faction] >= cost && this.cooldowns[faction][unitType] <= 0.001;
  }

  canUseCommanderPower(faction: Faction): boolean {
    if (this.status !== 'playing') return false;
    return this.commanderCooldowns[faction] <= 0.001;
  }

  private spawnUnitInternal(
    faction: Faction,
    unitType: UnitType,
    laneIndex: number,
    freeSpawn = false
  ): boolean {
    const def = UNIT_DEFS[unitType];
    const lane = LANES[laneIndex];
    if (!lane) return false;

    const cid = this.commanders[faction];
    if (!freeSpawn) {
      const cost = getEffectiveUnitCost(cid, unitType);
      this.sheets[faction] -= cost;
      this.cooldowns[faction][unitType] = def.cooldown;
    }

    const count = this.laneSpawnCounters[faction][laneIndex]++;
    const yOffset = LANE_Y_OFFSETS[count % LANE_Y_OFFSETS.length] ?? 0;
    const spawnX = faction === 'player' ? LANE_CURVE.playerGateX : LANE_CURVE.enemyGateX;
    const spawnY = getLaneCenterY(laneIndex, spawnX);
    const maxHp = getEffectiveUnitMaxHp(cid, unitType);

    const unit: UnitEntity = {
      id: this.nextId++,
      faction,
      type: unitType,
      domain: def.domain,
      lane: laneIndex,
      x: spawnX,
      y: spawnY,
      yOffset,
      facingAngle: faction === 'player' ? 0 : Math.PI,
      hp: maxHp,
      maxHp,
      isArmoredRhino: cid === 'archive_stamp' && unitType === 'rhino',
      attackTimer: 0.15,
      spinAngle: Math.random() * Math.PI * 2,
      bobPhase: Math.random() * Math.PI * 2,
      hitFlash: 0,
      spawnScale: 0.25,
      stunTimer: 0,
      vulnTimer: 0,
      knockbackVx: 0,
      knockbackTimer: 0,
    };

    this.units.push(unit);

    if (faction === 'player') {
      this.telemetry.playerUnitsFolded += 1;
      if (!freeSpawn) soundEngine.playFold();
      this.onDiscreteEvent();
    } else {
      this.telemetry.enemyUnitsFolded += 1;
      if (this.mode === '2p' && !freeSpawn) {
        soundEngine.playFold();
        this.onDiscreteEvent();
      }
    }

    return true;
  }

  spawnUnit(faction: Faction, unitType: UnitType, laneIndex: number): boolean {
    if (!this.canSpawn(faction, unitType)) return false;
    return this.spawnUnitInternal(faction, unitType, laneIndex, false);
  }

  private findBestStampTargetX(targetFaction: Faction, laneIndex: number): number {
    const candidates = this.units.filter(
      (u) => u.faction === targetFaction && u.lane === laneIndex && u.hp > 0
    );
    if (candidates.length === 0) return 600;

    let bestX = candidates[0].x;
    let bestCount = -1;
    const r = COMMANDERS.archive_stamp.radius ?? 165;

    for (const c of candidates) {
      let count = 0;
      for (const other of candidates) {
        if (Math.abs(other.x - c.x) <= r) count++;
      }
      if (count > bestCount) {
        bestCount = count;
        bestX = c.x;
      }
    }
    return Math.max(190, Math.min(1010, bestX));
  }

  triggerCommanderPower(faction: Faction, laneIndex = this.selectedLanes[faction]): boolean {
    if (!this.canUseCommanderPower(faction)) return false;
    const cid = this.commanders[faction];
    const def = COMMANDERS[cid];

    this.commanderCooldowns[faction] = def.cooldown;
    const enemyFaction: Faction = faction === 'player' ? 'enemy' : 'player';
    const dir = faction === 'player' ? 1 : -1;

    if (cid === 'fan_gust') {
      soundEngine.playFanGust();
      const kbDist = def.knockbackDist ?? 150;
      const kbDur = def.knockbackDuration ?? 0.45;
      const dmg = def.damage ?? 18;
      const buffDur = def.buffDuration ?? 4.5;

      for (const u of this.units) {
        if (u.faction === enemyFaction && u.lane === laneIndex && u.hp > 0) {
          u.knockbackVx = dir * (kbDist / kbDur);
          u.knockbackTimer = kbDur;
          u.hp -= dmg;
          u.hitFlash = 1;
        }
      }
      this.activeBuffs.push({
        faction,
        kind: 'fan_gust',
        lane: laneIndex,
        remaining: buffDur,
        maxDuration: buffDur,
      });

      const scraps: WindScrap[] = [];
      for (let i = 0; i < 18; i++) {
        scraps.push({
          x: faction === 'player' ? 130 + Math.random() * 260 : 1070 - Math.random() * 260,
          yOff: (Math.random() - 0.5) * 90,
          speed: 480 + Math.random() * 280,
          size: 4 + Math.random() * 5,
          rot: Math.random() * Math.PI * 2,
        });
      }
      this.powerVfx.push({
        kind: 'fan_gust',
        faction,
        lane: laneIndex,
        life: 0.9,
        maxLife: 0.9,
        scraps,
      });
    } else if (cid === 'archive_stamp') {
      soundEngine.playArchiveStamp();
      this.screenShake = 0.25;
      const radius = def.radius ?? 165;
      const stunDur = def.stunDuration ?? 4.0;
      const vulnDur = def.vulnDuration ?? 4.0;
      const dmg = def.damage ?? 35;

      const targetX = this.findBestStampTargetX(enemyFaction, laneIndex);
      const targetY = getLaneCenterY(laneIndex, targetX);

      for (const u of this.units) {
        if (u.faction === enemyFaction && u.lane === laneIndex && u.hp > 0) {
          const dist = Math.hypot(u.x - targetX, u.y - targetY);
          if (dist <= radius) {
            u.stunTimer = Math.max(u.stunTimer, stunDur);
            u.vulnTimer = Math.max(u.vulnTimer, vulnDur);
            u.hp -= dmg;
            u.hitFlash = 1;
          }
        }
      }

      this.powerVfx.push({
        kind: 'archive_stamp',
        faction,
        x: targetX,
        y: targetY,
        radius,
        life: stunDur,
        maxLife: stunDur,
      });
    } else if (cid === 'ink_spring') {
      soundEngine.playInkSpring();
      this.sheets[faction] = Math.min(
        ECONOMY_CONFIG.maxSheets,
        this.sheets[faction] + (def.instantSheets ?? 120)
      );

      for (const u of this.units) {
        if (u.faction === faction && u.hp > 0) {
          u.hp = Math.min(u.maxHp, u.hp + (def.instantHeal ?? 45));
        }
      }

      const buffDur = def.buffDuration ?? 5.0;
      this.activeBuffs.push({
        faction,
        kind: 'ink_spring',
        lane: -1,
        remaining: buffDur,
        maxDuration: buffDur,
      });

      this.spawnUnitInternal(faction, 'star', 1, true);
      this.spawnUnitInternal(faction, 'star', 1, true);

      const base = this.bases[faction];
      this.powerVfx.push({
        kind: 'ink_spring',
        faction,
        x: base.x,
        y: base.y,
        life: 1.5,
        maxLife: 1.5,
      });

      this.floats.push({
        x: base.x + (faction === 'player' ? 28 : -28),
        y: base.y - 68,
        text: this.lang === 'en' ? '+120 Sheets & 2 Stars!' : '+۱۲۰ برگه و ۲ ستاره!',
        color: faction === 'player' ? PALETTE.player.primary : PALETTE.enemy.primary,
        life: 1.6,
        maxLife: 1.6,
      });
    }

    this.onDiscreteEvent();
    return true;
  }

  getUnitBuffModifiers(unit: UnitEntity): {
    speedMult: number;
    attackRateMult: number;
    healPerSec: number;
    hasWindBuff: boolean;
    hasInkBuff: boolean;
  } {
    let speedMult = 1.0;
    let attackRateMult = 1.0;
    let healPerSec =
      this.commanders[unit.faction] === 'ink_spring'
        ? (COMMANDERS.ink_spring.passiveHealPerSec ?? 4)
        : 0;
    let hasWindBuff = false;
    let hasInkBuff = false;

    for (let i = 0; i < this.activeBuffs.length; i++) {
      const b = this.activeBuffs[i];
      if (b.faction !== unit.faction) continue;
      if (b.kind === 'fan_gust' && b.lane === unit.lane) {
        speedMult += COMMANDERS.fan_gust.speedBonus ?? 0.4;
        attackRateMult += COMMANDERS.fan_gust.attackRateBonus ?? 0.2;
        hasWindBuff = true;
      } else if (b.kind === 'ink_spring') {
        attackRateMult += COMMANDERS.ink_spring.attackRateBonus ?? 0.25;
        healPerSec += COMMANDERS.ink_spring.healPerSec ?? 16;
        hasInkBuff = true;
      }
    }
    return { speedMult, attackRateMult, healPerSec, hasWindBuff, hasInkBuff };
  }

  update(rawDt: number): void {
    if (this.status !== 'playing') return;

    const dt = Math.min(Math.max(rawDt, 0), 0.05);
    this.matchTime += dt;

    if (this.screenShake > 0) this.screenShake = Math.max(0, this.screenShake - dt);
    if (this.bannerNotification) {
      this.bannerNotification.life -= dt;
      if (this.bannerNotification.life <= 0) this.bannerNotification = null;
    }

    for (const faction of ['player', 'enemy'] as const) {
      this.sheets[faction] = Math.min(
        ECONOMY_CONFIG.maxSheets,
        this.sheets[faction] + this.getIncomeRate(faction) * dt
      );

      if (this.commanderCooldowns[faction] > 0) {
        this.commanderCooldowns[faction] = Math.max(0, this.commanderCooldowns[faction] - dt);
      }

      const { overloaded } = this.getDeskStats(faction);
      const cdRate = overloaded ? 0.6 : 1.0;
      for (const uType of UNIT_ORDER) {
        if (this.cooldowns[faction][uType] > 0) {
          this.cooldowns[faction][uType] = Math.max(
            0,
            this.cooldowns[faction][uType] - dt * cdRate
          );
        }
      }

      if (this.bases[faction].hitFlash > 0) {
        this.bases[faction].hitFlash = Math.max(0, this.bases[faction].hitFlash - dt * 3.5);
      }
    }

    for (let i = this.activeBuffs.length - 1; i >= 0; i--) {
      this.activeBuffs[i].remaining -= dt;
      if (this.activeBuffs[i].remaining <= 0) this.activeBuffs.splice(i, 1);
    }

    if (this.pendingEnemyPower) {
      this.pendingEnemyPower.timer -= dt;
      if (this.pendingEnemyPower.timer <= 0) {
        const { lane } = this.pendingEnemyPower;
        this.pendingEnemyPower = null;
        this.triggerCommanderPower('enemy', lane);
      }
    }

    this.updateObjective(dt);
    this.updateFortressTurrets(dt);
    if (this.mode === '1p') {
      this.updateEnemyAI(dt);
    }
    this.updateUnits(dt);
    this.updateProjectiles(dt);
    this.updateEffects(dt);

    if (this.bases.enemy.hp <= 0) {
      this.bases.enemy.hp = 0;
      this.status = 'victory';
      soundEngine.playEnd(true);
      this.onDiscreteEvent();
    } else if (this.bases.player.hp <= 0) {
      this.bases.player.hp = 0;
      this.status = 'defeat';
      soundEngine.playEnd(false);
      this.onDiscreteEvent();
    }
  }

  private updateFortressTurrets(dt: number): void {
    for (const faction of ['player', 'enemy'] as const) {
      const lv = this.modules[faction].stapler;
      if (lv <= 0) continue;

      const { overloaded } = this.getDeskStats(faction);
      if (overloaded) continue;

      const base = this.bases[faction];
      if (base.turretCooldown > 0) {
        base.turretCooldown = Math.max(0, base.turretCooldown - dt);
      }

      let target: UnitEntity | null = null;
      let bestDist = Infinity;
      const range = BASE_MODULES.stapler.range ?? 270;

      for (let i = 0; i < this.units.length; i++) {
        const u = this.units[i];
        if (u.faction === faction || u.hp <= 0) continue;
        const d = Math.hypot(u.x - base.x, u.y - base.y);
        if (d <= range && d < bestDist) {
          bestDist = d;
          target = u;
        }
      }

      if (target) {
        base.turretAngle = Math.atan2(target.y - (base.y - 52), target.x - base.x);
        if (base.turretCooldown <= 0) {
          const dmg = 22 + (lv - 1) * 10;
          const interval = Math.max(0.55, 1.15 - (lv - 1) * 0.18);
          base.turretCooldown = interval;

          this.projectiles.push({
            id: this.nextId++,
            faction,
            unitType: 'staple',
            x: base.x + Math.cos(base.turretAngle) * 18,
            y: base.y - 52 + Math.sin(base.turretAngle) * 18,
            targetUnitId: target.id,
            targetBaseFaction: null,
            tx: target.x,
            ty: target.y - (target.domain === 'air' ? 14 : 0),
            speed: 560,
            damage: dmg,
            isSuperEffective: false,
          });
          soundEngine.playStaple();
        }
      }
    }
  }

  private updateObjective(dt: number): void {
    const obj = this.objective;
    let playerIn = 0;
    let enemyIn = 0;

    for (let i = 0; i < this.units.length; i++) {
      const u = this.units[i];
      if (u.hp <= 0) continue;
      const dx = u.x - obj.x;
      const dy = u.y - obj.y;
      if (dx * dx + dy * dy <= obj.radius * obj.radius) {
        if (u.faction === 'player') playerIn++;
        else enemyIn++;
      }
    }

    if (obj.owner === 'player') this.telemetry.playerObjectiveSeconds += dt;
    if (obj.owner === 'enemy') this.telemetry.enemyObjectiveSeconds += dt;

    if (playerIn > 0 && enemyIn > 0) {
      obj.contested = true;
      return;
    }

    obj.contested = false;

    if (playerIn > 0 && obj.owner !== 'player') {
      if (obj.capturingFaction !== 'player') {
        obj.capturingFaction = 'player';
        obj.progress = 0;
      }
      obj.progress += dt / OBJECTIVE_CONFIG.captureTime;
      if (obj.progress >= 1) {
        obj.owner = 'player';
        obj.capturingFaction = null;
        obj.progress = 0;
        soundEngine.playCapture(true);
        this.floats.push({
          x: obj.x,
          y: obj.y - 45,
          text: this.lang === 'en' ? '+18 Sheets/s' : '+۱۸ برگه/ثانیه',
          color: PALETTE.player.primary,
          life: 1.4,
          maxLife: 1.4,
        });
        this.onDiscreteEvent();
      }
    } else if (enemyIn > 0 && obj.owner !== 'enemy') {
      if (obj.capturingFaction !== 'enemy') {
        obj.capturingFaction = 'enemy';
        obj.progress = 0;
      }
      obj.progress += dt / OBJECTIVE_CONFIG.captureTime;
      if (obj.progress >= 1) {
        obj.owner = 'enemy';
        obj.capturingFaction = null;
        obj.progress = 0;
        soundEngine.playCapture(false);
        this.onDiscreteEvent();
      }
    } else if (playerIn === 0 && enemyIn === 0 && obj.progress > 0) {
      obj.progress = Math.max(0, obj.progress - dt * 0.45);
      if (obj.progress === 0) obj.capturingFaction = null;
    }
  }

  private updateEnemyAI(dt: number): void {
    this.ai.decisionTimer -= dt;
    if (this.ai.decisionTimer > 0) return;

    const diff = DIFFICULTIES[this.difficulty];
    const pressureFactor = Math.min(1, this.matchTime / 200);
    this.ai.decisionTimer =
      diff.aiBaseDelay -
      pressureFactor * (this.difficulty === 'hard' ? 0.25 : 0.35) +
      (Math.random() * 0.14 - 0.07);

    const laneData = [0, 1, 2].map((laneIdx) => {
      const pUnits = this.units.filter(
        (u) => u.faction === 'player' && u.lane === laneIdx && u.hp > 0
      );
      const eUnits = this.units.filter(
        (u) => u.faction === 'enemy' && u.lane === laneIdx && u.hp > 0
      );
      const closestPlayerX = pUnits.reduce((max, u) => Math.max(max, u.x), 0);
      return { laneIdx, pUnits, eUnits, closestPlayerX };
    });

    // 1. Smart Enemy Commander Power (with 0.6s telegraph)
    if (this.canUseCommanderPower('enemy') && !this.pendingEnemyPower) {
      const ecid = this.commanders.enemy;
      let shouldFire = false;
      let targetLane = 1;

      if (ecid === 'fan_gust') {
        const pushed = laneData
          .filter((l) => l.pUnits.length >= 2 && l.closestPlayerX > 540)
          .sort((a, b) => b.pUnits.length - a.pUnits.length);
        if (pushed.length > 0) {
          shouldFire = true;
          targetLane = pushed[0].laneIdx;
        }
      } else if (ecid === 'archive_stamp') {
        const dense = laneData
          .filter((l) => l.pUnits.length >= 2)
          .sort((a, b) => b.pUnits.length - a.pUnits.length);
        if (dense.length > 0) {
          shouldFire = true;
          targetLane = dense[0].laneIdx;
        }
      } else if (ecid === 'ink_spring') {
        const enemyUnits = this.units.filter((u) => u.faction === 'enemy' && u.hp > 0);
        const damagedCount = enemyUnits.filter((u) => u.hp < u.maxHp * 0.85).length;
        if (
          damagedCount >= 2 ||
          (enemyUnits.length >= 2 && this.sheets.enemy < 180) ||
          this.bases.enemy.hp < 900
        ) {
          shouldFire = true;
          targetLane = 1;
        }
      }

      if (shouldFire) {
        const def = COMMANDERS[ecid];
        const targetX =
          ecid === 'archive_stamp' ? this.findBestStampTargetX('player', targetLane) : 600;
        this.pendingEnemyPower = {
          commanderId: ecid,
          lane: targetLane,
          targetX,
          timer: 0.6,
          maxTimer: 0.6,
        };
        const powerEn =
          ecid === 'fan_gust'
            ? 'Fan Gust'
            : ecid === 'archive_stamp'
              ? 'Archive Stamp'
              : 'Ink Spring';
        this.bannerNotification = {
          text: this.lang === 'en' ? `Enemy Power: ${powerEn}!` : `قدرت دشمن: ${def.powerNameFa}!`,
          color: PALETTE.enemy.primary,
          life: 2.0,
          maxLife: 2.0,
        };
      }
    }

    // 2. AI Base Modules & Desk Capacity Management
    if (this.difficulty !== 'easy' && this.matchTime > 12) {
      const { capacity, used, overloaded } = this.getDeskStats('enemy');
      if (overloaded && this.canUpgradeModule('enemy', 'workboard')) {
        this.upgradeModule('enemy', 'workboard');
        return;
      }
      const modChance = this.difficulty === 'hard' ? 0.28 : 0.14;
      if (this.sheets.enemy > 220 && Math.random() < modChance) {
        if (used + 2 > capacity && this.canUpgradeModule('enemy', 'workboard')) {
          this.upgradeModule('enemy', 'workboard');
          return;
        }
        const threatenedBase = laneData.some((l) => l.closestPlayerX > 760);
        if (threatenedBase && this.canUpgradeModule('enemy', 'stapler')) {
          this.upgradeModule('enemy', 'stapler');
          return;
        }
        if (
          this.modules.enemy.cutter < (this.difficulty === 'hard' ? 3 : 2) &&
          this.canUpgradeModule('enemy', 'cutter')
        ) {
          this.upgradeModule('enemy', 'cutter');
          return;
        }
      }
    }

    // 3. Execute queued Hard combined-arms follow-up unit
    if (this.ai.comboQueue && this.canSpawn('enemy', this.ai.comboQueue.unitType)) {
      const { lane, unitType } = this.ai.comboQueue;
      this.ai.comboQueue = null;
      this.spawnUnit('enemy', unitType, lane);
      return;
    }

    const pickCounter = (pUnits: UnitEntity[]): UnitType | null => {
      let jets = 0;
      let rhinos = 0;
      let stars = 0;
      for (const u of pUnits) {
        if (u.type === 'jet') jets++;
        else if (u.type === 'rhino') rhinos++;
        else stars++;
      }
      if (jets > 0 && this.canSpawn('enemy', 'star')) return 'star';
      if (rhinos > 0 && this.canSpawn('enemy', 'jet')) return 'jet';
      if (stars > 0 && this.canSpawn('enemy', 'rhino')) return 'rhino';
      if (this.canSpawn('enemy', 'star')) return 'star';
      return null;
    };

    // Priority 1: Defend enemy base
    const threatened = laneData
      .filter((l) => l.closestPlayerX > 730 && l.pUnits.length > 0)
      .sort((a, b) => b.closestPlayerX - a.closestPlayerX);

    if (threatened.length > 0) {
      const counter = pickCounter(threatened[0].pUnits);
      if (counter) {
        this.spawnUnit('enemy', counter, threatened[0].laneIdx);
        return;
      }
    }

    // Priority 2 (HARD): Anti-tunnel-vision Flanking Push!
    if (this.difficulty === 'hard') {
      const heavyPlayerLane = laneData.find((l) => l.pUnits.length >= 2);
      const emptyLanes = laneData.filter((l) => l.pUnits.length === 0 && l.eUnits.length === 0);
      if (
        heavyPlayerLane &&
        emptyLanes.length > 0 &&
        this.sheets.enemy >= 225 &&
        Math.random() < 0.55
      ) {
        const flank = emptyLanes[Math.floor(Math.random() * emptyLanes.length)];
        if (flank && this.canSpawn('enemy', 'rhino')) {
          this.spawnUnit('enemy', 'rhino', flank.laneIdx);
          this.ai.comboQueue = {
            lane: flank.laneIdx,
            unitType: Math.random() < 0.55 ? 'star' : 'jet',
          };
          return;
        }
      }
    }

    // Priority 3: Contest Middle Lane Golden Paper Stack
    const mid = laneData[1];
    if (this.objective.owner !== 'enemy' && mid.eUnits.length <= mid.pUnits.length + 1) {
      if (mid.pUnits.length > 0) {
        const counter = pickCounter(mid.pUnits);
        if (counter) {
          this.spawnUnit('enemy', counter, 1);
          return;
        }
      } else {
        const choice: UnitType =
          this.canSpawn('enemy', 'rhino') && Math.random() < 0.45 ? 'rhino' : 'star';
        if (this.canSpawn('enemy', choice)) {
          this.spawnUnit('enemy', choice, 1);
          return;
        }
      }
    }

    // Priority 4: Counter player push
    const activePlayerLanes = laneData.filter((l) => l.pUnits.length > l.eUnits.length);
    if (activePlayerLanes.length > 0 && Math.random() < (this.difficulty === 'easy' ? 0.45 : 0.72)) {
      const chosen = activePlayerLanes[Math.floor(Math.random() * activePlayerLanes.length)];
      if (chosen) {
        const counter = pickCounter(chosen.pUnits);
        if (counter) {
          this.spawnUnit('enemy', counter, chosen.laneIdx);
          return;
        }
      }
    }

    // Priority 5: Proactive push
    const surplusThreshold = (this.difficulty === 'hard' ? 190 : 230) - pressureFactor * 55;
    if (this.sheets.enemy >= surplusThreshold) {
      const pushLane = ([0, 2, 1] as const)[Math.floor(Math.random() * 3)] ?? 1;
      const roll = Math.random();
      const unitChoice: UnitType = roll < 0.36 ? 'rhino' : roll < 0.7 ? 'jet' : 'star';
      if (this.canSpawn('enemy', unitChoice)) {
        this.spawnUnit('enemy', unitChoice, pushLane);
        if (this.difficulty === 'hard' && unitChoice === 'rhino') {
          this.ai.comboQueue = { lane: pushLane, unitType: 'star' };
        }
      }
    }
  }

  private updateUnits(dt: number): void {
    for (let i = 0; i < this.units.length; i++) {
      const u = this.units[i];
      if (u.hp <= 0) continue;

      const def = UNIT_DEFS[u.type];
      const cid = this.commanders[u.faction];
      const baseSpeed = getEffectiveUnitSpeed(cid, u.type);
      const buffs = this.getUnitBuffModifiers(u);

      u.spawnScale = Math.min(1, u.spawnScale + dt * 4.5);
      if (u.hitFlash > 0) u.hitFlash = Math.max(0, u.hitFlash - dt * 4);
      if (u.vulnTimer > 0) u.vulnTimer = Math.max(0, u.vulnTimer - dt);
      u.bobPhase += dt * 4.2;

      if (buffs.healPerSec > 0 && u.hp < u.maxHp) {
        u.hp = Math.min(u.maxHp, u.hp + buffs.healPerSec * dt);
      }

      if (u.knockbackTimer > 0) {
        u.knockbackTimer = Math.max(0, u.knockbackTimer - dt);
        u.x = Math.max(
          LANE_CURVE.playerGateX,
          Math.min(LANE_CURVE.enemyGateX, u.x + u.knockbackVx * dt)
        );
        u.y = getLaneCenterY(u.lane, u.x) + u.yOffset * getLaneOffsetDamp(u.x);
      }

      if (u.stunTimer > 0) {
        u.stunTimer = Math.max(0, u.stunTimer - dt);
        continue;
      }

      u.spinAngle += dt * (u.type === 'star' ? 7.5 : 1.5);
      if (u.attackTimer > 0) u.attackTimer -= dt * buffs.attackRateMult;

      const dir = u.faction === 'player' ? 1 : -1;
      const enemyFaction: Faction = u.faction === 'player' ? 'enemy' : 'player';
      const enemyBase = this.bases[enemyFaction];

      let bestTarget: UnitEntity | null = null;
      let bestDist = Infinity;

      const inLeftMerge = u.x < BASE_CONFIG.perimeterMergeLeft;
      const inRightMerge = u.x > BASE_CONFIG.perimeterMergeRight;

      for (let j = 0; j < this.units.length; j++) {
        const other = this.units[j];
        if (other.faction === u.faction || other.hp <= 0) continue;
        if (other.domain === 'air' && !def.canAttackAir) continue;

        const sameLane = other.lane === u.lane;
        const sharedMerge =
          (inLeftMerge && other.x < BASE_CONFIG.perimeterMergeLeft) ||
          (inRightMerge && other.x > BASE_CONFIG.perimeterMergeRight);

        if (!sameLane && !sharedMerge) continue;

        const dist = Math.hypot(other.x - u.x, other.y - u.y);
        const otherRadius = UNIT_DEFS[other.type].radius;
        if (dist <= def.range + otherRadius && dist < bestDist) {
          bestDist = dist;
          bestTarget = other;
        }
      }

      const distToBase = Math.hypot(enemyBase.x - u.x, enemyBase.y - u.y) - BASE_CONFIG.radius;
      const canHitBase = distToBase <= def.range;

      if (bestTarget) {
        u.facingAngle = Math.atan2(bestTarget.y - u.y, bestTarget.x - u.x);
        if (u.attackTimer <= 0) {
          this.fireProjectile(u, bestTarget, null);
          u.attackTimer = def.attackInterval;
        }
      } else if (canHitBase) {
        u.facingAngle = Math.atan2(enemyBase.y - u.y, enemyBase.x - u.x);
        if (u.attackTimer <= 0) {
          this.fireProjectile(u, null, enemyBase);
          u.attackTimer = def.attackInterval;
        }
      } else if (u.knockbackTimer <= 0) {
        const sampleDx = dir * 6;
        const nextSampleX = u.x + sampleDx;
        const currCurveY = getLaneCenterY(u.lane, u.x) + u.yOffset * getLaneOffsetDamp(u.x);
        const nextCurveY =
          getLaneCenterY(u.lane, nextSampleX) + u.yOffset * getLaneOffsetDamp(nextSampleX);
        const dy = nextCurveY - currCurveY;
        const segLen = Math.hypot(sampleDx, dy) || 1;
        const step = baseSpeed * buffs.speedMult * dt;

        u.x = Math.max(
          LANE_CURVE.playerGateX,
          Math.min(LANE_CURVE.enemyGateX, u.x + (sampleDx / segLen) * step)
        );
        u.y = getLaneCenterY(u.lane, u.x) + u.yOffset * getLaneOffsetDamp(u.x);
        u.facingAngle = Math.atan2(dy, sampleDx);
      }
    }

    for (let i = this.units.length - 1; i >= 0; i--) {
      const u = this.units[i];
      if (u.hp <= 0) {
        this.spawnCrumple(u);
        if (u.faction === 'enemy') this.telemetry.enemyUnitsCrumpled += 1;
        else this.telemetry.playerUnitsCrumpled += 1;
        soundEngine.playCrumple();
        this.units.splice(i, 1);
      }
    }
  }

  private fireProjectile(
    attacker: UnitEntity,
    targetUnit: UnitEntity | null,
    targetBase: BaseEntity | null
  ): void {
    const def = UNIT_DEFS[attacker.type];
    let mult = 1.0;
    if (targetUnit) mult = def.multipliers[targetUnit.domain];
    else if (targetBase) mult = def.multipliers.base;

    const damage = Math.round(def.baseDamage * mult);
    const tx = targetUnit ? targetUnit.x : (targetBase?.x ?? 0);
    const ty = targetUnit ? targetUnit.y : (targetBase?.y ?? 0);

    this.projectiles.push({
      id: this.nextId++,
      faction: attacker.faction,
      unitType: attacker.type,
      x: attacker.x + Math.cos(attacker.facingAngle) * 14,
      y: attacker.y + Math.sin(attacker.facingAngle) * 14 - (attacker.domain === 'air' ? 14 : 0),
      targetUnitId: targetUnit ? targetUnit.id : null,
      targetBaseFaction: targetBase ? targetBase.faction : null,
      tx,
      ty,
      speed: def.projectileSpeed,
      damage,
      isSuperEffective: mult >= 1.5,
    });

    if (attacker.type === 'rhino') soundEngine.playThump();
    else soundEngine.playFlick();
  }

  private updateProjectiles(dt: number): void {
    for (let i = this.projectiles.length - 1; i >= 0; i--) {
      const p = this.projectiles[i];

      let targetUnit: UnitEntity | null = null;
      if (p.targetUnitId !== null) {
        targetUnit = this.units.find((u) => u.id === p.targetUnitId && u.hp > 0) ?? null;
        if (targetUnit) {
          p.tx = targetUnit.x;
          p.ty = targetUnit.y - (targetUnit.domain === 'air' ? 14 : 0);
        }
      }

      const dx = p.tx - p.x;
      const dy = p.ty - p.y;
      const dist = Math.hypot(dx, dy);
      const step = p.speed * dt;

      if (dist <= step + 8) {
        if (targetUnit) {
          const vulnMult =
            targetUnit.vulnTimer > 0 ? (COMMANDERS.archive_stamp.vulnMult ?? 1.25) : 1.0;
          targetUnit.hp -= Math.round(p.damage * vulnMult);
          targetUnit.hitFlash = 1;
        } else if (p.targetBaseFaction) {
          const base = this.bases[p.targetBaseFaction];
          base.hp = Math.max(0, base.hp - p.damage);
          base.hitFlash = 1;
        }
        this.projectiles.splice(i, 1);
      } else {
        p.x += (dx / dist) * step;
        p.y += (dy / dist) * step;
      }
    }
  }

  private spawnCrumple(unit: UnitEntity): void {
    const shards: CrumpleShard[] = [];
    for (let i = 0; i < 6; i++) {
      const angle = (Math.PI * 2 * i) / 6 + Math.random() * 0.5;
      const speed = 28 + Math.random() * 48;
      shards.push({
        dx: Math.cos(angle) * speed,
        dy: Math.sin(angle) * speed - 10,
        rot: Math.random() * Math.PI * 2,
        vRot: (Math.random() - 0.5) * 9,
        size: 5 + Math.random() * 5,
      });
    }
    this.crumples.push({
      x: unit.x,
      y: unit.y,
      faction: unit.faction,
      life: 0.45,
      maxLife: 0.45,
      shards,
    });
  }

  private updateEffects(dt: number): void {
    for (let i = this.crumples.length - 1; i >= 0; i--) {
      this.crumples[i].life -= dt;
      if (this.crumples[i].life <= 0) this.crumples.splice(i, 1);
    }
    for (let i = this.floats.length - 1; i >= 0; i--) {
      this.floats[i].life -= dt;
      this.floats[i].y -= dt * 24;
      if (this.floats[i].life <= 0) this.floats.splice(i, 1);
    }
    for (let i = this.powerVfx.length - 1; i >= 0; i--) {
      const v = this.powerVfx[i];
      v.life -= dt;
      if (v.kind === 'fan_gust') {
        const dir = v.faction === 'player' ? 1 : -1;
        for (const s of v.scraps) {
          s.x += dir * s.speed * dt;
          s.rot += dt * 7;
        }
      }
      if (v.life <= 0) this.powerVfx.splice(i, 1);
    }
  }

  private getFactionHud(faction: Faction): FactionHudSnapshot {
    const desk = this.getDeskStats(faction);
    return {
      commander: this.commanders[faction],
      commanderCd: this.commanderCooldowns[faction],
      selectedLane: this.selectedLanes[faction],
      sheets: Math.floor(this.sheets[faction]),
      income: this.getIncomeRate(faction),
      baseHp: Math.ceil(this.bases[faction].hp),
      baseMaxHp: this.bases[faction].maxHp,
      cooldowns: { ...this.cooldowns[faction] },
      modules: { ...this.modules[faction] },
      deskCapacity: desk.capacity,
      deskUsed: desk.used,
      overloaded: desk.overloaded,
    };
  }

  getMusicMood(): MusicMood {
    if (this.status !== 'playing' && this.status !== 'paused') {
      this.musicMood = 'calm';
      this.battleMoodUntil = -1;
      return 'calm';
    }

    const playerHpRatio = this.bases.player.hp / this.bases.player.maxHp;
    const enemyHpRatio = this.bases.enemy.hp / this.bases.enemy.maxHp;
    const isTense =
      playerHpRatio < 0.8 ||
      enemyHpRatio < 0.8 ||
      this.objective.contested ||
      this.units.length >= 6 ||
      this.matchTime >= 45;

    if (isTense) {
      this.musicMood = 'battle';
      this.battleMoodUntil = this.matchTime + 15;
      return 'battle';
    }

    if (this.musicMood === 'battle' && this.matchTime < this.battleMoodUntil) {
      return 'battle';
    }

    this.musicMood = 'calm';
    return 'calm';
  }

  getHudSnapshot(): HudSnapshot {
    return {
      status: this.status,
      mode: this.mode,
      difficulty: this.difficulty,
      matchTime: this.matchTime,
      objectiveOwner: this.objective.owner,
      objectiveProgress: this.objective.progress,
      objectiveCapturing: this.objective.capturingFaction,
      objectiveContested: this.objective.contested,
      p1: this.getFactionHud('player'),
      p2: this.getFactionHud('enemy'),
    };
  }

  getMatchSummary(): MatchSummary {
    const victory = this.status === 'victory';
    const diffMult = this.mode === '1p' ? DIFFICULTIES[this.difficulty].scoreMult : 1.0;
    const baseScore = victory ? 1000 : 250;
    const hpBonus = Math.round((this.bases.player.hp / this.bases.player.maxHp) * 500);
    const objBonus = Math.round(this.telemetry.playerObjectiveSeconds * 6);
    const killBonus = this.telemetry.enemyUnitsCrumpled * 35;
    const speedBonus = victory ? Math.max(0, Math.round(400 - this.matchTime * 1.4)) : 0;
    const tacticalScore = Math.round((baseScore + hpBonus + objBonus + killBonus + speedBonus) * diffMult);

    return {
      mode: this.mode,
      difficulty: this.difficulty,
      diffMult,
      victory,
      durationSeconds: Math.round(this.matchTime),
      playerUnitsFolded: this.telemetry.playerUnitsFolded,
      enemyUnitsFolded: this.telemetry.enemyUnitsFolded,
      enemyUnitsCrumpled: this.telemetry.enemyUnitsCrumpled,
      playerUnitsCrumpled: this.telemetry.playerUnitsCrumpled,
      objectiveControlSeconds: Math.round(this.telemetry.playerObjectiveSeconds),
      enemyObjectiveControlSeconds: Math.round(this.telemetry.enemyObjectiveSeconds),
      tacticalScore,
      commanderId: this.commanders.player,
    };
  }
}
