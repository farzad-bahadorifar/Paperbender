import { Component, computed, inject, input, output } from '@angular/core';
import {
  COMMANDERS,
  getEffectiveUnitCost,
  LANES,
  UNIT_DEFS,
  UNIT_ORDER,
} from '../game/constants';
import { Faction, FactionHudSnapshot, HudSnapshot, ModuleId, UnitType } from '../game/types';
import { I18nService } from '../services/i18n.service';
import { CommanderEmblemComponent } from './commander-emblem';
import { ModuleStripComponent } from './module-strip';
import { OrigamiUnitIconComponent } from './origami-unit-icon';

@Component({
  selector: 'app-local-2p-bar',
  standalone: true,
  imports: [OrigamiUnitIconComponent, CommanderEmblemComponent, ModuleStripComponent],
  template: `
    <footer
      dir="ltr"
      class="w-full shrink-0 px-1.5 sm:px-2 py-1 sm:py-1.5 bg-[#FAF6EC] border-t-2 border-[#292524] z-20"
    >
      <div
        class="max-w-7xl mx-auto flex items-stretch gap-1 sm:gap-2"
        [class]="landscape() ? 'flex-row' : 'flex-col sm:flex-row'"
      >
        @for (side of sides(); track side.faction) {
          <div
            [dir]="i18n.isRtl() ? 'rtl' : 'ltr'"
            class="flex-1 min-w-0 p-1 sm:p-1.5 bg-[#F6F1E5] border-2 rounded-md flex flex-col gap-1"
            [class]="side.isLeft ? 'border-[#1D4ED8]' : 'border-[#B91C1C]'"
          >
            @if (side.fHud.overloaded) {
              <div class="text-[9px] font-extrabold text-red-900 bg-red-100 border border-red-700 rounded px-1.5 py-0.5 text-center">
                {{ i18n.t().deskCluttered2p }}
              </div>
            }

            <!-- Row 1: Sheets + Lanes + Modules -->
            <div class="flex flex-wrap items-center justify-between gap-1">
              <div class="flex items-center gap-1">
                <span
                  dir="ltr"
                  class="text-xs sm:text-sm font-black tabular-nums inline-block"
                  [class]="side.isLeft ? 'text-[#1D4ED8]' : 'text-[#B91C1C]'"
                  style="unicode-bidi: isolate"
                >
                  {{ i18n.num(side.fHud.sheets) }}
                </span>
                <span dir="ltr" class="text-[9px] sm:text-[10px] font-bold text-[#57534E] tabular-nums inline-block" style="unicode-bidi: isolate">
                  (+{{ i18n.num(side.fHud.income) }})
                </span>
              </div>

              <div class="flex items-center gap-0.5">
                @for (l of lanes; track l.index) {
                  <button
                    type="button"
                    (click)="selectLane.emit({ faction: side.faction, lane: l.index })"
                    class="px-1.5 py-0.5 text-[10px] font-bold rounded border border-[#292524] cursor-pointer"
                    [class]="
                      side.fHud.selectedLane === l.index
                        ? side.isLeft
                          ? 'bg-[#1D4ED8] text-white'
                          : 'bg-[#B91C1C] text-white'
                        : 'bg-[#FAF6EC] text-[#292524]'
                    "
                  >
                    {{ side.isLeft ? i18n.num(l.index + 1) : i18n.num(l.index + 7) }}
                  </button>
                }
              </div>

              <app-module-strip
                [factionHud]="side.fHud"
                [status]="hud().status"
                [compact]="true"
                (upgrade)="upgradeModule.emit({ faction: side.faction, moduleId: $event })"
              />
            </div>

            <!-- Row 2: 3 Units + Commander Power -->
            <div class="grid grid-cols-4 gap-1">
              @for (ut of unitOrder; track ut) {
                <button
                  type="button"
                  (click)="spawnUnit.emit({ faction: side.faction, unitType: ut })"
                  [disabled]="!isUnitReady(side.fHud, ut)"
                  class="relative overflow-hidden px-1 py-1 rounded border border-[#292524] flex items-center justify-center gap-0.5 sm:gap-1 text-[10px] font-extrabold"
                  [class]="
                    isUnitReady(side.fHud, ut)
                      ? 'bg-white hover:bg-[#FAF6EC] cursor-pointer'
                      : 'bg-[#E6DEC8]/70 opacity-65 cursor-not-allowed'
                  "
                >
                  @if (side.fHud.cooldowns[ut] > 0.01) {
                    <div
                      class="absolute inset-x-0 bottom-0 bg-[#292524]/25 pointer-events-none"
                      [style.height.%]="getUnitCdPct(side.fHud, ut)"
                    ></div>
                  }
                  <app-origami-unit-icon [type]="ut" [faction]="side.faction" svgClass="w-4 h-4 shrink-0" />
                  <span class="truncate">{{ i18n.unit(ut).name }}</span>
                  <span class="hidden sm:inline text-[9px] font-mono bg-[#292524] text-white px-1 rounded">
                    {{ side.isLeft ? getUnitDef(ut).p1Key : getUnitDef(ut).p2Key }}
                  </span>
                </button>
              }

              <button
                type="button"
                (click)="usePower.emit(side.faction)"
                [disabled]="!isCmdReady(side.fHud)"
                class="relative overflow-hidden px-1 py-1 rounded border border-[#292524] flex items-center justify-center gap-1 text-[10px] font-extrabold"
                [class]="
                  isCmdReady(side.fHud)
                    ? 'bg-amber-100 border-[#D97706] cursor-pointer'
                    : 'bg-[#E6DEC8]/70 opacity-70 cursor-not-allowed'
                "
              >
                @if (side.fHud.commanderCd > 0.01) {
                  <div
                    class="absolute inset-x-0 bottom-0 bg-[#292524]/25 pointer-events-none"
                    [style.height.%]="getCmdCdPct(side.fHud)"
                  ></div>
                }
                <app-commander-emblem [id]="side.fHud.commander" svgClass="w-4 h-4 shrink-0" />
                @if (side.fHud.commanderCd > 0.01) {
                  <span dir="ltr" class="text-[9px] font-bold text-[#B91C1C] tabular-nums" style="unicode-bidi: isolate">
                    {{ i18n.cd(side.fHud.commanderCd) }}s
                  </span>
                } @else {
                  <span class="hidden sm:inline text-[9px] font-mono bg-[#292524] text-white px-1 rounded">
                    {{ side.isLeft ? 'R' : 'P' }}
                  </span>
                  <span class="sm:hidden text-[9px] font-extrabold text-[#D97706]">{{ i18n.t().powerShort }}</span>
                }
              </button>
            </div>
          </div>
        }
      </div>
    </footer>
  `,
})
export class Local2PBarComponent {
  protected readonly i18n = inject(I18nService);

  readonly hud = input.required<HudSnapshot>();
  readonly landscape = input<boolean>(false);

  readonly selectLane = output<{ faction: Faction; lane: number }>();
  readonly spawnUnit = output<{ faction: Faction; unitType: UnitType }>();
  readonly usePower = output<Faction>();
  readonly upgradeModule = output<{ faction: Faction; moduleId: ModuleId }>();

  protected readonly lanes = LANES;
  protected readonly unitOrder = UNIT_ORDER;

  protected readonly sides = computed(() => [
    { faction: 'player' as const, fHud: this.hud().p1, isLeft: true },
    { faction: 'enemy' as const, fHud: this.hud().p2, isLeft: false },
  ]);

  protected getUnitDef(ut: UnitType) {
    return UNIT_DEFS[ut];
  }

  protected isUnitReady(fHud: FactionHudSnapshot, ut: UnitType): boolean {
    const cost = getEffectiveUnitCost(fHud.commander, ut);
    return fHud.sheets >= cost && fHud.cooldowns[ut] <= 0.01 && this.hud().status === 'playing';
  }

  protected getUnitCdPct(fHud: FactionHudSnapshot, ut: UnitType): number {
    return Math.min(100, (fHud.cooldowns[ut] / UNIT_DEFS[ut].cooldown) * 100);
  }

  protected isCmdReady(fHud: FactionHudSnapshot): boolean {
    return fHud.commanderCd <= 0.01 && this.hud().status === 'playing';
  }

  protected getCmdCdPct(fHud: FactionHudSnapshot): number {
    return Math.min(100, (fHud.commanderCd / COMMANDERS[fHud.commander].cooldown) * 100);
  }
}
