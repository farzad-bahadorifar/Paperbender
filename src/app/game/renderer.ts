import {
  COMMANDERS,
  getLaneCenterY,
  LANE_CURVE,
  LANES,
  PALETTE,
  WORLD_HEIGHT,
  WORLD_WIDTH,
} from './constants';
import type { KaghazAfzarEngine } from './engine';
import {
  BannerNotification,
  BaseEntity,
  CrumpleEffect,
  FloatingIndicator,
  ObjectiveState,
  PendingEnemyPower,
  ProjectileEntity,
  UnitEntity,
} from './types';

interface ViewportState {
  dpr: number;
  scale: number;
  offsetX: number;
  offsetY: number;
  width: number;
  height: number;
}

export class KaghazAfzarRenderer {
  private canvas: HTMLCanvasElement;
  private ctx: CanvasRenderingContext2D;
  private rotated90 = false;
  private viewport: ViewportState = {
    dpr: 1,
    scale: 1,
    offsetX: 0,
    offsetY: 0,
    width: WORLD_WIDTH,
    height: WORLD_HEIGHT,
  };

  constructor(canvas: HTMLCanvasElement) {
    this.canvas = canvas;
    const context = canvas.getContext('2d');
    if (!context) {
      throw new Error('Could not initialize 2D canvas context');
    }
    this.ctx = context;
  }

  setRotated90(rotated: boolean): void {
    this.rotated90 = rotated;
  }

  resize(containerWidth: number, containerHeight: number): void {
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const w = Math.max(1, Math.floor(containerWidth));
    const h = Math.max(1, Math.floor(containerHeight));

    this.canvas.width = Math.floor(w * dpr);
    this.canvas.height = Math.floor(h * dpr);
    this.canvas.style.width = `${w}px`;
    this.canvas.style.height = `${h}px`;

    const scale = Math.min(w / WORLD_WIDTH, h / WORLD_HEIGHT);
    const drawW = WORLD_WIDTH * scale;
    const drawH = WORLD_HEIGHT * scale;
    const offsetX = (w - drawW) / 2;
    const offsetY = (h - drawH) / 2;

    this.viewport = { dpr, scale, offsetX, offsetY, width: w, height: h };
  }

  screenToWorld(clientX: number, clientY: number): { x: number; y: number } {
    const rect = this.canvas.getBoundingClientRect();
    let sx: number;
    let sy: number;
    if (this.rotated90) {
      // Container is rotated 90deg clockwise and translated +100dvw along X
      sx = clientY - rect.top;
      sy = rect.right - clientX;
    } else {
      sx = clientX - rect.left;
      sy = clientY - rect.top;
    }
    return {
      x: (sx - this.viewport.offsetX) / this.viewport.scale,
      y: (sy - this.viewport.offsetY) / this.viewport.scale,
    };
  }

  render(engine: KaghazAfzarEngine, nowMs: number): void {
    const ctx = this.ctx;
    const { dpr, scale, offsetX, offsetY, width, height } = this.viewport;

    ctx.save();
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

    let shakeX = 0;
    let shakeY = 0;
    if (engine.screenShake > 0) {
      const mag = (engine.screenShake / 0.25) * 6;
      shakeX = (Math.random() - 0.5) * mag * 2;
      shakeY = (Math.random() - 0.5) * mag * 2;
    }

    ctx.translate(offsetX + shakeX, offsetY + shakeY);
    ctx.scale(scale, scale);

    this.drawDraftingPaper(ctx, width, height, scale, offsetX, offsetY);
    this.drawCurvedLanes(ctx, engine, nowMs);
    this.drawPowerVfxUnder(ctx, engine);
    this.drawObjective(ctx, engine.objective, engine.lang, nowMs);
    this.drawOrigamiBase(ctx, engine.bases.player, engine, nowMs);
    this.drawOrigamiBase(ctx, engine.bases.enemy, engine, nowMs);

    if (engine.pendingEnemyPower) {
      this.drawEnemyTelegraph(ctx, engine.pendingEnemyPower);
    }

    const groundUnits: UnitEntity[] = [];
    const airUnits: UnitEntity[] = [];
    for (let i = 0; i < engine.units.length; i++) {
      const u = engine.units[i];
      if (u.domain === 'air') airUnits.push(u);
      else groundUnits.push(u);
    }

    for (const u of groundUnits) this.drawUnit(ctx, u, engine);
    for (const p of engine.projectiles) this.drawProjectile(ctx, p);
    for (const u of airUnits) this.drawUnit(ctx, u, engine);
    for (const c of engine.crumples) this.drawCrumpleEffect(ctx, c);

    this.drawPowerVfxOver(ctx, engine);

    for (const f of engine.floats) this.drawFloatingIndicator(ctx, f);
    if (engine.bannerNotification) this.drawBannerNotification(ctx, engine.bannerNotification);

    ctx.restore();
  }

  private drawDraftingPaper(
    ctx: CanvasRenderingContext2D,
    canvasW: number,
    canvasH: number,
    scale: number,
    offsetX: number,
    offsetY: number
  ): void {
    const rawMinX = -offsetX / scale;
    const rawMaxX = (canvasW - offsetX) / scale;
    const rawMinY = -offsetY / scale;
    const rawMaxY = (canvasH - offsetY) / scale;

    const minX = Math.floor(rawMinX / 100) * 100 - 100;
    const maxX = Math.ceil(rawMaxX / 100) * 100 + 100;
    const minY = Math.floor(rawMinY / 100) * 100 - 100;
    const maxY = Math.ceil(rawMaxY / 100) * 100 + 100;

    ctx.fillStyle = PALETTE.paperBg;
    ctx.fillRect(minX, minY, maxX - minX, maxY - minY);

    // Millimeter minor grid (20px)
    ctx.strokeStyle = PALETTE.gridMinor;
    ctx.lineWidth = 0.75;
    ctx.beginPath();
    for (let x = minX; x <= maxX; x += 20) {
      ctx.moveTo(x, minY);
      ctx.lineTo(x, maxY);
    }
    for (let y = minY; y <= maxY; y += 20) {
      ctx.moveTo(minX, y);
      ctx.lineTo(maxX, y);
    }
    ctx.stroke();

    // Centimeter major grid (100px)
    ctx.strokeStyle = PALETTE.gridMajor;
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    for (let x = minX; x <= maxX; x += 100) {
      ctx.moveTo(x, minY);
      ctx.lineTo(x, maxY);
    }
    for (let y = minY; y <= maxY; y += 100) {
      ctx.moveTo(minX, y);
      ctx.lineTo(maxX, y);
    }
    ctx.stroke();

    // Continuous drafting ruler ticks along top & bottom edges of screen
    ctx.strokeStyle = 'rgba(41, 37, 36, 0.22)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    for (let x = minX; x <= maxX; x += 20) {
      const len = x % 100 === 0 ? 11 : 5;
      ctx.moveTo(x, rawMinY);
      ctx.lineTo(x, rawMinY + len);
      ctx.moveTo(x, rawMaxY);
      ctx.lineTo(x, rawMaxY - len);
    }
    ctx.stroke();

    // Subtle warm radial vignette across entire canvas
    const centerX = WORLD_WIDTH / 2;
    const centerY = WORLD_HEIGHT / 2;
    const outerRadius = Math.max(maxX - minX, maxY - minY) * 0.65;
    const grad = ctx.createRadialGradient(centerX, centerY, 240, centerX, centerY, outerRadius);
    grad.addColorStop(0, 'rgba(246, 241, 229, 0)');
    grad.addColorStop(1, 'rgba(120, 98, 68, 0.12)');
    ctx.fillStyle = grad;
    ctx.fillRect(minX, minY, maxX - minX, maxY - minY);

    // Subtle architect corner crop marks around the active 1200x600 battle area
    ctx.strokeStyle = 'rgba(41, 37, 36, 0.25)';
    ctx.lineWidth = 1.5;
    const m = 14;
    ctx.beginPath();
    ctx.moveTo(0, m); ctx.lineTo(0, 0); ctx.lineTo(m, 0);
    ctx.moveTo(WORLD_WIDTH - m, 0); ctx.lineTo(WORLD_WIDTH, 0); ctx.lineTo(WORLD_WIDTH, m);
    ctx.moveTo(0, WORLD_HEIGHT - m); ctx.lineTo(0, WORLD_HEIGHT); ctx.lineTo(m, WORLD_HEIGHT);
    ctx.moveTo(WORLD_WIDTH - m, WORLD_HEIGHT); ctx.lineTo(WORLD_WIDTH, WORLD_HEIGHT); ctx.lineTo(WORLD_WIDTH, WORLD_HEIGHT - m);
    ctx.stroke();
  }

  private traceLanePath(ctx: CanvasRenderingContext2D, laneIndex: number): void {
    ctx.beginPath();
    ctx.moveTo(LANE_CURVE.playerGateX, getLaneCenterY(laneIndex, LANE_CURVE.playerGateX));
    for (let x = LANE_CURVE.playerGateX + 10; x <= LANE_CURVE.leftStraightX; x += 10) {
      ctx.lineTo(x, getLaneCenterY(laneIndex, x));
    }
    ctx.lineTo(LANE_CURVE.rightStraightX, (LANES[laneIndex] ?? LANES[1]).y);
    for (let x = LANE_CURVE.rightStraightX + 10; x <= LANE_CURVE.enemyGateX; x += 10) {
      ctx.lineTo(x, getLaneCenterY(laneIndex, x));
    }
  }

  private drawCurvedLanes(ctx: CanvasRenderingContext2D, engine: KaghazAfzarEngine, nowMs: number): void {
    const p1Lane = engine.selectedLanes.player;
    const p2Lane = engine.selectedLanes.enemy;
    const is2P = engine.mode === '2p';

    for (const lane of LANES) {
      const isP1Selected = lane.index === p1Lane;
      const isP2Selected = is2P && lane.index === p2Lane;

      if (isP1Selected) {
        ctx.save();
        if (is2P) {
          ctx.beginPath();
          ctx.rect(0, 0, WORLD_WIDTH / 2, WORLD_HEIGHT);
          ctx.clip();
        }
        this.traceLanePath(ctx, lane.index);
        ctx.strokeStyle = PALETTE.player.tint;
        ctx.lineWidth = 88;
        ctx.lineCap = 'round';
        ctx.lineJoin = 'round';
        ctx.stroke();

        const shift = (nowMs * 0.045) % 90;
        ctx.strokeStyle = 'rgba(29, 78, 216, 0.26)';
        ctx.lineWidth = 2;
        ctx.beginPath();
        const maxX = is2P ? 580 : 960;
        for (let x = 230 + shift; x < maxX; x += 90) {
          ctx.moveTo(x - 7, lane.y - 10);
          ctx.lineTo(x + 4, lane.y);
          ctx.lineTo(x - 7, lane.y + 10);
        }
        ctx.stroke();
        ctx.restore();
      }

      if (isP2Selected) {
        ctx.save();
        ctx.beginPath();
        ctx.rect(WORLD_WIDTH / 2, 0, WORLD_WIDTH / 2, WORLD_HEIGHT);
        ctx.clip();
        this.traceLanePath(ctx, lane.index);
        ctx.strokeStyle = PALETTE.enemy.tint;
        ctx.lineWidth = 88;
        ctx.lineCap = 'round';
        ctx.lineJoin = 'round';
        ctx.stroke();

        const shift = (nowMs * 0.045) % 90;
        ctx.strokeStyle = 'rgba(185, 28, 28, 0.26)';
        ctx.lineWidth = 2;
        ctx.beginPath();
        for (let x = 970 - shift; x > 620; x -= 90) {
          ctx.moveTo(x + 7, lane.y - 10);
          ctx.lineTo(x - 4, lane.y);
          ctx.lineTo(x + 7, lane.y + 10);
        }
        ctx.stroke();
        ctx.restore();
      }

      ctx.save();
      ctx.setLineDash([10, 8]);
      this.traceLanePath(ctx, lane.index);
      ctx.strokeStyle = isP1Selected
        ? 'rgba(29, 78, 216, 0.45)'
        : isP2Selected
          ? 'rgba(185, 28, 28, 0.45)'
          : 'rgba(87, 83, 78, 0.24)';
      ctx.lineWidth = isP1Selected || isP2Selected ? 2 : 1.3;
      ctx.stroke();
      ctx.restore();

      // Minimalist architectural blueprint lane number badge on left entry (no center clutter)
      const badgeX = 248;
      const badgeY = lane.y - 24;
      const badgeText = engine.lang === 'en' ? String(lane.index + 1) : lane.p1Key;
      ctx.save();
      ctx.beginPath();
      ctx.arc(badgeX, badgeY, 10, 0, Math.PI * 2);
      ctx.fillStyle = isP1Selected ? PALETTE.player.primary : 'rgba(250, 246, 236, 0.85)';
      ctx.fill();
      ctx.strokeStyle = isP1Selected ? PALETTE.player.dark : 'rgba(87, 83, 78, 0.4)';
      ctx.lineWidth = 1.2;
      ctx.stroke();

      ctx.font = '800 11px Vazirmatn, sans-serif';
      ctx.fillStyle = isP1Selected ? '#FFFFFF' : 'rgba(87, 83, 78, 0.72)';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(badgeText, badgeX, badgeY + 0.5);
      ctx.restore();
    }
  }

  private drawPowerVfxUnder(ctx: CanvasRenderingContext2D, engine: KaghazAfzarEngine): void {
    for (const v of engine.powerVfx) {
      if (v.kind === 'ink_spring') {
        const p = 1 - v.life / v.maxLife;
        const colors = v.faction === 'player' ? PALETTE.player : PALETTE.enemy;
        ctx.save();
        for (let ring = 0; ring < 3; ring++) {
          const rp = Math.max(0, p - ring * 0.16);
          if (rp <= 0) continue;
          ctx.beginPath();
          ctx.arc(v.x, v.y, 40 + rp * 220, 0, Math.PI * 2);
          ctx.strokeStyle = colors.primary;
          ctx.globalAlpha = Math.max(0, (1 - rp) * 0.55);
          ctx.lineWidth = 3.5;
          ctx.stroke();
        }
        ctx.restore();
      }
    }
  }

  private drawPowerVfxOver(ctx: CanvasRenderingContext2D, engine: KaghazAfzarEngine): void {
    for (const v of engine.powerVfx) {
      if (v.kind === 'archive_stamp') {
        const alpha = Math.min(1, v.life / 0.8);
        const colors = v.faction === 'player' ? PALETTE.player : PALETTE.enemy;
        ctx.save();
        ctx.translate(v.x, v.y);
        ctx.globalAlpha = alpha;

        ctx.beginPath();
        ctx.arc(0, 0, v.radius, 0, Math.PI * 2);
        ctx.fillStyle =
          v.faction === 'player' ? 'rgba(29, 78, 216, 0.08)' : 'rgba(185, 28, 28, 0.08)';
        ctx.fill();
        ctx.setLineDash([6, 6]);
        ctx.strokeStyle = colors.primary;
        ctx.lineWidth = 1.8;
        ctx.stroke();
        ctx.setLineDash([]);

        ctx.rotate((-11 * Math.PI) / 180);
        const sw = 166;
        const sh = 54;
        ctx.fillStyle = 'rgba(250, 246, 236, 0.86)';
        ctx.fillRect(-sw / 2, -sh / 2, sw, sh);

        ctx.strokeStyle = colors.primary;
        ctx.lineWidth = 3.8;
        ctx.strokeRect(-sw / 2, -sh / 2, sw, sh);
        ctx.lineWidth = 1.4;
        ctx.strokeRect(-sw / 2 + 5, -sh / 2 + 5, sw - 10, sh - 10);

        ctx.font = '900 22px Vazirmatn, sans-serif';
        ctx.fillStyle = colors.primary;
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(engine.lang === 'en' ? 'ARCHIVED!' : 'بایگانی شد', 0, 2);
        ctx.restore();
      } else if (v.kind === 'fan_gust') {
        const alpha = Math.max(0, v.life / v.maxLife);
        const laneY = (LANES[v.lane] ?? LANES[1]).y;
        const colors = v.faction === 'player' ? PALETTE.player : PALETTE.enemy;
        ctx.save();
        ctx.globalAlpha = alpha * 0.72;

        for (let r = -1; r <= 1; r++) {
          ctx.beginPath();
          ctx.moveTo(160, laneY + r * 28);
          ctx.bezierCurveTo(
            420,
            laneY + r * 28 - 18,
            780,
            laneY + r * 28 + 18,
            1040,
            laneY + r * 28
          );
          ctx.strokeStyle = r === 0 ? colors.light : '#FFFFFF';
          ctx.lineWidth = r === 0 ? 4 : 2.5;
          ctx.stroke();
        }

        for (const s of v.scraps) {
          ctx.save();
          ctx.translate(s.x, laneY + s.yOff);
          ctx.rotate(s.rot);
          ctx.fillStyle = s.size > 6.5 ? '#FFFFFF' : colors.crease;
          ctx.fillRect(-s.size / 2, -s.size / 2, s.size, s.size * 0.7);
          ctx.restore();
        }
        ctx.restore();
      }
    }
  }

  private drawEnemyTelegraph(ctx: CanvasRenderingContext2D, pending: PendingEnemyPower): void {
    const pulse = 0.5 + 0.5 * Math.sin(performance.now() * 0.025);
    ctx.save();
    if (pending.commanderId === 'archive_stamp') {
      const ty = getLaneCenterY(pending.lane, pending.targetX);
      ctx.beginPath();
      ctx.arc(pending.targetX, ty, COMMANDERS.archive_stamp.radius ?? 165, 0, Math.PI * 2);
      ctx.fillStyle = `rgba(185, 28, 28, ${0.12 + pulse * 0.14})`;
      ctx.fill();
      ctx.strokeStyle = PALETTE.enemy.primary;
      ctx.lineWidth = 2.5;
      ctx.setLineDash([8, 6]);
      ctx.stroke();
    } else if (pending.commanderId === 'fan_gust') {
      const laneY = (LANES[pending.lane] ?? LANES[1]).y;
      ctx.fillStyle = `rgba(185, 28, 28, ${0.1 + pulse * 0.1})`;
      ctx.fillRect(140, laneY - 50, 920, 100);
    }
    ctx.restore();
  }

  private drawBannerNotification(ctx: CanvasRenderingContext2D, banner: BannerNotification): void {
    const alpha = Math.min(1, banner.life / 0.4);
    ctx.save();
    ctx.globalAlpha = alpha;
    const bw = 270;
    const bh = 36;
    const bx = WORLD_WIDTH / 2 - bw / 2;
    const by = 18;
    ctx.fillStyle = '#FAF6EC';
    ctx.fillRect(bx, by, bw, bh);
    ctx.strokeStyle = banner.color;
    ctx.lineWidth = 2.5;
    ctx.strokeRect(bx, by, bw, bh);
    ctx.font = '800 14px Vazirmatn, sans-serif';
    ctx.fillStyle = banner.color;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(banner.text, WORLD_WIDTH / 2, by + bh / 2 + 1);
    ctx.restore();
  }

  private drawObjective(
    ctx: CanvasRenderingContext2D,
    obj: ObjectiveState,
    lang: 'fa' | 'en',
    nowMs: number
  ): void {
    const { x, y, radius, owner, progress, capturingFaction, contested } = obj;
    const ownerColors =
      owner === 'player'
        ? PALETTE.player
        : owner === 'enemy'
          ? PALETTE.enemy
          : PALETTE.neutral;

    ctx.save();

    ctx.beginPath();
    ctx.arc(x, y, radius, 0, Math.PI * 2);
    ctx.fillStyle =
      owner === 'player'
        ? 'rgba(29, 78, 216, 0.07)'
        : owner === 'enemy'
          ? 'rgba(185, 28, 28, 0.07)'
          : 'rgba(217, 119, 6, 0.06)';
    ctx.fill();

    ctx.setLineDash([6, 6]);
    ctx.strokeStyle = contested
      ? 'rgba(217, 119, 6, 0.85)'
      : owner === 'neutral'
        ? 'rgba(217, 119, 6, 0.45)'
        : ownerColors.primary;
    ctx.lineWidth = contested ? 2.5 : 1.6;
    ctx.stroke();
    ctx.setLineDash([]);

    if (progress > 0 && capturingFaction) {
      const capColor = capturingFaction === 'player' ? PALETTE.player.primary : PALETTE.enemy.primary;
      ctx.beginPath();
      ctx.arc(x, y, radius - 4, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * progress);
      ctx.strokeStyle = capColor;
      ctx.lineWidth = 4.5;
      ctx.lineCap = 'round';
      ctx.stroke();
    }

    ctx.fillStyle = 'rgba(41, 37, 36, 0.16)';
    ctx.beginPath();
    ctx.ellipse(x + 4, y + 18, 28, 12, 0, 0, Math.PI * 2);
    ctx.fill();

    const bob = Math.sin(nowMs * 0.003) * 1.5;
    for (let layer = 0; layer < 3; layer++) {
      const ly = y + 8 - layer * 7 + bob;
      ctx.beginPath();
      ctx.moveTo(x, ly - 15);
      ctx.lineTo(x + 26, ly);
      ctx.lineTo(x, ly + 15);
      ctx.closePath();
      ctx.fillStyle = PALETTE.neutral.light;
      ctx.fill();

      ctx.beginPath();
      ctx.moveTo(x, ly - 15);
      ctx.lineTo(x - 26, ly);
      ctx.lineTo(x, ly + 15);
      ctx.closePath();
      ctx.fillStyle = PALETTE.neutral.dark;
      ctx.fill();

      ctx.strokeStyle = PALETTE.ink;
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.moveTo(x, ly - 15);
      ctx.lineTo(x + 26, ly);
      ctx.lineTo(x, ly + 15);
      ctx.lineTo(x - 26, ly);
      ctx.closePath();
      ctx.stroke();

      ctx.strokeStyle = PALETTE.neutral.crease;
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(x, ly - 14);
      ctx.lineTo(x, ly + 14);
      ctx.stroke();
    }

    const topY = y - 6 + bob;
    ctx.beginPath();
    ctx.moveTo(x, topY - 7);
    ctx.lineTo(x + 9, topY);
    ctx.lineTo(x, topY + 7);
    ctx.lineTo(x - 9, topY);
    ctx.closePath();
    ctx.fillStyle = ownerColors.primary;
    ctx.fill();
    ctx.strokeStyle = '#FFF';
    ctx.lineWidth = 1.2;
    ctx.stroke();

    ctx.font = '700 12px Vazirmatn, sans-serif';
    ctx.fillStyle = PALETTE.ink;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'top';
    ctx.fillText(lang === 'en' ? 'Golden Paper Stack' : 'دسته کاغذ طلایی', x, y + 32);

    ctx.restore();
  }

  private drawOrigamiBase(
    ctx: CanvasRenderingContext2D,
    base: BaseEntity,
    engine: KaghazAfzarEngine,
    nowMs: number
  ): void {
    const { x, y, faction, hp, maxHp, hitFlash, turretAngle } = base;
    const colors = faction === 'player' ? PALETTE.player : PALETTE.enemy;
    const mods = engine.modules[faction];
    const { overloaded } = engine.getDeskStats(faction);
    const dir = faction === 'player' ? 1 : -1;
    const wave = Math.sin(nowMs * 0.005 + (faction === 'player' ? 0 : 2)) * 4;

    ctx.save();
    ctx.translate(x, y);

    if (mods.workboard > 0) {
      ctx.fillStyle = 'rgba(15, 118, 110, 0.14)';
      ctx.strokeStyle = '#0F766E';
      ctx.lineWidth = 1.5;
      ctx.fillRect(-48, -54, 96, 108);
      ctx.strokeRect(-48, -54, 96, 108);
    }

    for (const gy of [-34, 0, 34]) {
      ctx.beginPath();
      ctx.moveTo(dir * 24, gy - 8);
      ctx.lineTo(dir * 38, gy - 5);
      ctx.lineTo(dir * 38, gy + 5);
      ctx.lineTo(dir * 24, gy + 8);
      ctx.closePath();
      ctx.fillStyle = colors.dark;
      ctx.fill();
      ctx.strokeStyle = PALETTE.ink;
      ctx.lineWidth = 1.2;
      ctx.stroke();
    }

    ctx.fillStyle = 'rgba(41, 37, 36, 0.18)';
    ctx.beginPath();
    ctx.ellipse(4, 38, 46, 18, 0, 0, Math.PI * 2);
    ctx.fill();

    ctx.beginPath();
    ctx.moveTo(0, -48);
    ctx.lineTo(-42, -16);
    ctx.lineTo(-42, 26);
    ctx.lineTo(0, 44);
    ctx.closePath();
    ctx.fillStyle = hitFlash > 0.2 ? '#FFFFFF' : colors.dark;
    ctx.fill();
    ctx.strokeStyle = PALETTE.ink;
    ctx.lineWidth = 1.6;
    ctx.stroke();

    ctx.beginPath();
    ctx.moveTo(0, -48);
    ctx.lineTo(42, -16);
    ctx.lineTo(42, 26);
    ctx.lineTo(0, 44);
    ctx.closePath();
    ctx.fillStyle = hitFlash > 0.2 ? '#FFFFFF' : colors.light;
    ctx.fill();
    ctx.stroke();

    ctx.beginPath();
    ctx.moveTo(0, -76);
    ctx.lineTo(-22, -26);
    ctx.lineTo(0, -14);
    ctx.closePath();
    ctx.fillStyle = colors.dark;
    ctx.fill();
    ctx.stroke();

    ctx.beginPath();
    ctx.moveTo(0, -76);
    ctx.lineTo(22, -26);
    ctx.lineTo(0, -14);
    ctx.closePath();
    ctx.fillStyle = colors.light;
    ctx.fill();
    ctx.stroke();

    ctx.strokeStyle = colors.crease;
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.moveTo(0, -74);
    ctx.lineTo(0, 42);
    ctx.stroke();

    ctx.beginPath();
    ctx.moveTo(0, -76);
    ctx.lineTo(0, -96);
    ctx.strokeStyle = PALETTE.ink;
    ctx.lineWidth = 2;
    ctx.stroke();

    ctx.beginPath();
    ctx.moveTo(0, -96);
    ctx.lineTo(dir * 24, -90 + wave);
    ctx.lineTo(0, -82);
    ctx.closePath();
    ctx.fillStyle = colors.primary;
    ctx.fill();
    ctx.strokeStyle = PALETTE.ink;
    ctx.lineWidth = 1;
    ctx.stroke();

    if (mods.stapler > 0) {
      ctx.save();
      ctx.translate(0, -52);
      ctx.rotate(turretAngle);
      ctx.fillStyle = overloaded ? '#9CA3AF' : '#E5E7EB';
      ctx.strokeStyle = PALETTE.ink;
      ctx.lineWidth = 1.4;
      ctx.fillRect(-10, -7, 26, 14);
      ctx.strokeRect(-10, -7, 26, 14);
      ctx.fillStyle = overloaded ? '#6B7280' : colors.primary;
      ctx.fillRect(-8, -4, 14, 8);
      ctx.restore();

      if (overloaded) {
        ctx.strokeStyle = '#DC2626';
        ctx.lineWidth = 2.5;
        ctx.beginPath();
        ctx.moveTo(-8, -60);
        ctx.lineTo(8, -44);
        ctx.moveTo(8, -60);
        ctx.lineTo(-8, -44);
        ctx.stroke();
      }
    }

    if (overloaded) {
      ctx.fillStyle = '#FEF2F2';
      ctx.strokeStyle = '#DC2626';
      ctx.lineWidth = 1.5;
      ctx.fillRect(-48, -118, 96, 20);
      ctx.strokeRect(-48, -118, 96, 20);
      ctx.font = '800 10px Vazirmatn, sans-serif';
      ctx.fillStyle = '#B91C1C';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(engine.lang === 'en' ? 'Desk Cluttered!' : 'میز شلوغ شد!', 0, -107);
    }

    const barW = 76;
    const barH = 7;
    const ratio = Math.max(0, hp / maxHp);
    ctx.fillStyle = '#FAF6EC';
    ctx.fillRect(-barW / 2, 54, barW, barH);
    ctx.fillStyle = colors.primary;
    ctx.fillRect(-barW / 2, 54, barW * ratio, barH);
    ctx.strokeStyle = PALETTE.ink;
    ctx.lineWidth = 1.2;
    ctx.strokeRect(-barW / 2, 54, barW, barH);

    ctx.restore();
  }

  private drawUnit(ctx: CanvasRenderingContext2D, unit: UnitEntity, engine: KaghazAfzarEngine): void {
    const buffs = engine.getUnitBuffModifiers(unit);

    if (buffs.hasWindBuff) {
      ctx.save();
      ctx.strokeStyle = 'rgba(14, 165, 233, 0.78)';
      ctx.lineWidth = 2;
      const dir = unit.faction === 'player' ? 1 : -1;
      ctx.beginPath();
      ctx.moveTo(unit.x - dir * 18, unit.y - 6);
      ctx.lineTo(unit.x - dir * 11, unit.y);
      ctx.lineTo(unit.x - dir * 18, unit.y + 6);
      ctx.stroke();
      ctx.restore();
    }
    if (buffs.hasInkBuff) {
      ctx.save();
      ctx.beginPath();
      ctx.arc(unit.x, unit.y + 4, 18, 0, Math.PI * 2);
      ctx.strokeStyle = 'rgba(15, 118, 110, 0.55)';
      ctx.lineWidth = 2;
      ctx.stroke();
      ctx.restore();
    }

    if (unit.type === 'star') this.drawFoldedStar(ctx, unit);
    else if (unit.type === 'rhino') this.drawCardboardRhino(ctx, unit);
    else if (unit.type === 'jet') this.drawPaperJet(ctx, unit);

    if (unit.stunTimer > 0) {
      ctx.save();
      ctx.strokeStyle = PALETTE.ink;
      ctx.lineWidth = 2.2;
      const r = 18;
      const uy = unit.y - (unit.domain === 'air' ? 14 : 0);
      ctx.beginPath();
      ctx.moveTo(unit.x - r, uy - r + 7);
      ctx.lineTo(unit.x - r, uy - r);
      ctx.lineTo(unit.x - r + 7, uy - r);
      ctx.moveTo(unit.x + r, uy + r - 7);
      ctx.lineTo(unit.x + r, uy + r);
      ctx.lineTo(unit.x + r - 7, uy + r);
      ctx.stroke();
      ctx.restore();
    }

    if (unit.vulnTimer > 0) {
      ctx.save();
      const uy = unit.y - (unit.domain === 'air' ? 30 : 20);
      ctx.fillStyle = '#DC2626';
      ctx.beginPath();
      ctx.moveTo(unit.x, uy - 6);
      ctx.lineTo(unit.x + 5, uy + 2);
      ctx.lineTo(unit.x - 5, uy + 2);
      ctx.closePath();
      ctx.fill();
      ctx.restore();
    }

    if (unit.hp < unit.maxHp) {
      const barW = 28;
      const barH = 4;
      const yOff = unit.domain === 'air' ? -34 : -24;
      const ratio = Math.max(0, unit.hp / unit.maxHp);
      const colors = unit.faction === 'player' ? PALETTE.player : PALETTE.enemy;

      ctx.save();
      ctx.fillStyle = '#FAF6EC';
      ctx.fillRect(unit.x - barW / 2, unit.y + yOff, barW, barH);
      ctx.fillStyle = colors.primary;
      ctx.fillRect(unit.x - barW / 2, unit.y + yOff, barW * ratio, barH);
      ctx.strokeStyle = PALETTE.ink;
      ctx.lineWidth = 0.8;
      ctx.strokeRect(unit.x - barW / 2, unit.y + yOff, barW, barH);
      ctx.restore();
    }
  }

  private drawFoldedStar(ctx: CanvasRenderingContext2D, unit: UnitEntity): void {
    const colors = unit.faction === 'player' ? PALETTE.player : PALETTE.enemy;
    ctx.save();
    ctx.translate(unit.x, unit.y);
    ctx.scale(unit.spawnScale, unit.spawnScale);

    ctx.fillStyle = 'rgba(41, 37, 36, 0.16)';
    ctx.beginPath();
    ctx.ellipse(2, 10, 12, 5, 0, 0, Math.PI * 2);
    ctx.fill();

    ctx.rotate(unit.spinAngle);

    for (let i = 0; i < 4; i++) {
      ctx.save();
      ctx.rotate((Math.PI / 2) * i);
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.lineTo(15, -3);
      ctx.lineTo(5, -6);
      ctx.closePath();
      ctx.fillStyle = unit.hitFlash > 0.2 ? '#FFFFFF' : colors.light;
      ctx.fill();

      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.lineTo(15, -3);
      ctx.lineTo(4, 4);
      ctx.closePath();
      ctx.fillStyle = unit.hitFlash > 0.2 ? '#FFFFFF' : colors.dark;
      ctx.fill();

      ctx.strokeStyle = PALETTE.ink;
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.lineTo(15, -3);
      ctx.lineTo(5, -6);
      ctx.closePath();
      ctx.stroke();
      ctx.restore();
    }

    ctx.beginPath();
    ctx.arc(0, 0, 3, 0, Math.PI * 2);
    ctx.fillStyle = colors.crease;
    ctx.fill();
    ctx.restore();
  }

  private drawCardboardRhino(ctx: CanvasRenderingContext2D, unit: UnitEntity): void {
    const colors = unit.faction === 'player' ? PALETTE.player : PALETTE.enemy;
    const faceLeft = Math.cos(unit.facingAngle) < 0;
    ctx.save();
    ctx.translate(unit.x, unit.y);
    ctx.scale(unit.spawnScale * (faceLeft ? -1 : 1), unit.spawnScale);

    ctx.fillStyle = 'rgba(41, 37, 36, 0.2)';
    ctx.beginPath();
    ctx.ellipse(0, 13, 21, 7, 0, 0, Math.PI * 2);
    ctx.fill();

    ctx.beginPath();
    ctx.moveTo(-18, -8);
    ctx.lineTo(6, -13);
    ctx.lineTo(16, -2);
    ctx.lineTo(-14, 0);
    ctx.closePath();
    ctx.fillStyle = unit.hitFlash > 0.2 ? '#FFFFFF' : colors.light;
    ctx.fill();
    ctx.strokeStyle = PALETTE.ink;
    ctx.lineWidth = 1.3;
    ctx.stroke();

    ctx.beginPath();
    ctx.moveTo(-18, -8);
    ctx.lineTo(-14, 0);
    ctx.lineTo(16, -2);
    ctx.lineTo(12, 10);
    ctx.lineTo(-16, 10);
    ctx.closePath();
    ctx.fillStyle = unit.hitFlash > 0.2 ? '#FFFFFF' : colors.dark;
    ctx.fill();
    ctx.stroke();

    if (unit.isArmoredRhino) {
      ctx.strokeStyle = '#F59E0B';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(-15, -4);
      ctx.lineTo(8, -8);
      ctx.lineTo(13, 1);
      ctx.stroke();
    }

    ctx.beginPath();
    ctx.moveTo(13, -3);
    ctx.lineTo(24, -12);
    ctx.lineTo(18, 2);
    ctx.closePath();
    ctx.fillStyle = colors.crease;
    ctx.fill();
    ctx.stroke();

    ctx.strokeStyle = colors.crease;
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.moveTo(-13, 0);
    ctx.lineTo(14, -2);
    ctx.stroke();

    ctx.restore();
  }

  private drawPaperJet(ctx: CanvasRenderingContext2D, unit: UnitEntity): void {
    const colors = unit.faction === 'player' ? PALETTE.player : PALETTE.enemy;
    const bob = Math.sin(unit.bobPhase) * 2.5;

    ctx.save();
    ctx.translate(unit.x, unit.y);
    ctx.scale(unit.spawnScale, unit.spawnScale);

    ctx.save();
    ctx.translate(0, 18);
    ctx.rotate(unit.facingAngle);
    ctx.fillStyle = 'rgba(41, 37, 36, 0.18)';
    ctx.beginPath();
    ctx.moveTo(16, 0);
    ctx.lineTo(-14, -7);
    ctx.lineTo(-9, 0);
    ctx.lineTo(-14, 7);
    ctx.closePath();
    ctx.fill();
    ctx.restore();

    ctx.translate(0, -14 + bob);
    ctx.rotate(unit.facingAngle);

    ctx.beginPath();
    ctx.moveTo(20, 0);
    ctx.lineTo(-15, -13);
    ctx.lineTo(-9, 0);
    ctx.closePath();
    ctx.fillStyle = unit.hitFlash > 0.2 ? '#FFFFFF' : colors.light;
    ctx.fill();
    ctx.strokeStyle = PALETTE.ink;
    ctx.lineWidth = 1.2;
    ctx.stroke();

    ctx.beginPath();
    ctx.moveTo(20, 0);
    ctx.lineTo(-15, 13);
    ctx.lineTo(-9, 0);
    ctx.closePath();
    ctx.fillStyle = unit.hitFlash > 0.2 ? '#FFFFFF' : colors.dark;
    ctx.fill();
    ctx.stroke();

    ctx.strokeStyle = colors.crease;
    ctx.lineWidth = 1.3;
    ctx.beginPath();
    ctx.moveTo(18, 0);
    ctx.lineTo(-9, 0);
    ctx.stroke();

    ctx.restore();
  }

  private drawProjectile(ctx: CanvasRenderingContext2D, p: ProjectileEntity): void {
    const colors = p.faction === 'player' ? PALETTE.player : PALETTE.enemy;
    const angle = Math.atan2(p.ty - p.y, p.tx - p.x);

    ctx.save();
    ctx.translate(p.x, p.y);
    ctx.rotate(angle);

    if (p.unitType === 'staple') {
      ctx.fillStyle = '#D1D5DB';
      ctx.strokeStyle = '#1F2937';
      ctx.lineWidth = 1.2;
      ctx.fillRect(-7, -2.5, 14, 5);
      ctx.strokeRect(-7, -2.5, 14, 5);
    } else if (p.unitType === 'rhino') {
      ctx.beginPath();
      ctx.moveTo(9, 0);
      ctx.lineTo(-6, -6);
      ctx.lineTo(-3, 0);
      ctx.lineTo(-6, 6);
      ctx.closePath();
      ctx.fillStyle = colors.dark;
      ctx.fill();
      ctx.strokeStyle = PALETTE.ink;
      ctx.lineWidth = 1;
      ctx.stroke();
    } else {
      ctx.beginPath();
      ctx.moveTo(8, 0);
      ctx.lineTo(-6, -3);
      ctx.lineTo(-6, 3);
      ctx.closePath();
      ctx.fillStyle = p.isSuperEffective ? PALETTE.neutral.light : colors.primary;
      ctx.fill();
    }

    ctx.restore();
  }

  private drawCrumpleEffect(ctx: CanvasRenderingContext2D, c: CrumpleEffect): void {
    const progress = 1 - c.life / c.maxLife;
    const alpha = Math.max(0, 1 - progress);
    const colors = c.faction === 'player' ? PALETTE.player : PALETTE.enemy;

    ctx.save();
    ctx.globalAlpha = alpha;
    for (let i = 0; i < c.shards.length; i++) {
      const s = c.shards[i];
      const sx = c.x + s.dx * progress;
      const sy = c.y + s.dy * progress;
      ctx.save();
      ctx.translate(sx, sy);
      ctx.rotate(s.rot + s.vRot * progress);
      ctx.beginPath();
      ctx.moveTo(0, -s.size);
      ctx.lineTo(s.size, s.size * 0.7);
      ctx.lineTo(-s.size * 0.8, s.size * 0.5);
      ctx.closePath();
      ctx.fillStyle = i % 2 === 0 ? colors.light : colors.dark;
      ctx.fill();
      ctx.strokeStyle = PALETTE.ink;
      ctx.lineWidth = 0.8;
      ctx.stroke();
      ctx.restore();
    }
    ctx.restore();
  }

  private drawFloatingIndicator(ctx: CanvasRenderingContext2D, f: FloatingIndicator): void {
    const alpha = Math.max(0, f.life / f.maxLife);
    ctx.save();
    ctx.globalAlpha = alpha;
    ctx.font = '800 14px Vazirmatn, sans-serif';
    ctx.fillStyle = f.color;
    ctx.textAlign = 'center';
    ctx.fillText(f.text, f.x, f.y);
    ctx.restore();
  }
}
