import { Component, computed, input, output } from '@angular/core';
import {
  COMMANDERS,
  getEffectiveUnitCost,
  LANES,
  UNIT_DEFS,
  UNIT_ORDER,
} from '../game/constants';
import { HudSnapshot, ModuleId, UnitType } from '../game/types';
import { formatCooldownFa, toPersianDigits } from '../game/utils';
import { CommanderEmblemComponent } from './commander-emblem';
import { ModuleStripComponent } from './module-strip';
import { OrigamiUnitIconComponent } from './origami-unit-icon';

@Component({
  selector: 'app-single-player-bar',
  standalone: true,
  imports: [OrigamiUnitIconComponent, CommanderEmblemComponent, ModuleStripComponent],
  template: `
    <footer
      dir="rtl"
      class="w-full shrink-0 px-1.5 sm:px-3 py-1.5 bg-[#FAF6EC] border-t-2 border-[#292524] z-20"
    >
      <div class="max-w-7xl mx-auto flex flex-col gap-1">
        @if (p1().overloaded) {
          <div class="px-2 py-0.5 sm:py-1 bg-red-50 border border-red-700 rounded text-[10px] sm:text-[11px] font-bold text-red-900 flex items-center justify-center gap-1 text-center">
            <span>⚠️ میز شلوغ شد! منگنه‌زن خاموش و ساخت نیرو ۴۰٪ کند شد — «تخته کار» بسازید.</span>
          </div>
        }

        <div class="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-1.5">
          <!-- Row 1 on mobile: Economy + Lanes + Modules -->
          <div class="flex items-center justify-between lg:justify-start gap-1 sm:gap-1.5">
            <div class="flex items-center gap-1 px-1.5 sm:px-2 py-0.5 sm:py-1 bg-[#F6F1E5] border-2 border-[#292524] rounded-md shadow-[1px_1px_0px_#292524] shrink-0">
              <span dir="ltr" class="text-xs sm:text-lg font-extrabold text-[#1D4ED8] leading-none tabular-nums inline-block" style="unicode-bidi: isolate">
                {{ toPersianDigits(p1().sheets) }}
              </span>
              <span class="hidden sm:inline text-[10px] font-bold text-[#57534E]">برگه</span>
              <span
                class="text-[9px] sm:text-[10px] font-bold px-1 py-0.5 rounded border inline-flex items-center gap-0.5"
                [class]="
                  hud().objectiveOwner === 'player'
                    ? 'bg-amber-100 text-amber-900 border-amber-700'
                    : 'bg-[#EAE2CF] text-[#57534E] border-[#292524]/30'
                "
              >
                <span dir="ltr" class="tabular-nums inline-block font-extrabold" style="unicode-bidi: isolate">
                  +{{ toPersianDigits(p1().income) }}
                </span>
                <span>/ث</span>
              </span>
            </div>

            <div class="flex items-center gap-0.5 sm:gap-1 bg-[#EAE2CF] p-0.5 border-2 border-[#292524] rounded-md shrink-0">
              @for (lane of lanes; track lane.index) {
                <button
                  type="button"
                  (click)="selectLane.emit(lane.index)"
                  class="px-1 sm:px-2 py-0.5 sm:py-1 rounded text-[10px] sm:text-[11px] font-bold transition-colors flex items-center gap-0.5 sm:gap-1 cursor-pointer"
                  [class]="
                    p1().selectedLane === lane.index
                      ? 'bg-[#1D4ED8] text-white shadow-[1px_1px_0px_#292524]'
                      : 'bg-[#FAF6EC] text-[#292524] hover:bg-[#F6F1E5]'
                  "
                >
                  <span>{{ lane.shortName }}</span>
                  <span
                    class="hidden sm:inline text-[9px] px-1 rounded"
                    [class]="
                      p1().selectedLane === lane.index
                        ? 'bg-blue-900/50 text-blue-100'
                        : 'bg-[#EAE2CF] text-[#57534E]'
                    "
                  >
                    {{ lane.p1Key }}
                  </span>
                </button>
              }
            </div>

            <div class="lg:hidden shrink-0">
              <app-module-strip
                [factionHud]="p1()"
                [status]="hud().status"
                [compact]="true"
                (upgrade)="upgradeModule.emit($event)"
              />
            </div>
          </div>

          <!-- Row 2 on mobile / Center on Desktop: 3 Unit Cards + Commander Power -->
          <div class="grid grid-cols-4 lg:flex lg:flex-1 items-stretch gap-1 sm:gap-1.5">
            @for (unitType of unitOrder; track unitType) {
              <button
                type="button"
                (click)="spawnUnit.emit(unitType)"
                [disabled]="!isUnitReady(unitType)"
                class="relative overflow-hidden lg:flex-1 flex items-center gap-1 sm:gap-1.5 px-1.5 sm:px-2 py-1 border-2 border-[#292524] rounded-md text-right transition-all"
                [class]="
                  isUnitReady(unitType)
                    ? 'bg-[#F6F1E5] hover:bg-white shadow-[2px_2px_0px_#292524] active:translate-y-[1px] cursor-pointer'
                    : 'bg-[#E6DEC8]/70 opacity-65 cursor-not-allowed'
                "
              >
                @if (getUnitCd(unitType) > 0.01) {
                  <div
                    class="absolute inset-x-0 bottom-0 bg-[#292524]/25 pointer-events-none"
                    [style.height.%]="getUnitCdPct(unitType)"
                  ></div>
                }
                <app-origami-unit-icon [type]="unitType" svgClass="w-5 h-5 sm:w-7 sm:h-7 shrink-0" />
                <div class="flex-1 min-w-0">
                  <div class="flex items-center justify-between gap-0.5">
                    <span class="text-[10px] sm:text-xs font-extrabold text-[#292524] truncate">
                      {{ getUnitDef(unitType).nameFa }}
                    </span>
                    <span class="hidden sm:inline text-[9px] font-mono font-bold px-1 bg-[#292524] text-[#FAF6EC] rounded">
                      {{ getUnitDef(unitType).p1Key }}
                    </span>
                  </div>
                  <div class="flex items-center justify-between gap-1">
                    <span
                      class="text-[9px] sm:text-[10px] font-extrabold"
                      [class]="canAffordUnit(unitType) ? 'text-[#1D4ED8]' : 'text-[#B91C1C]'"
                    >
                      {{ toPersianDigits(getEffCost(unitType)) }}<span class="hidden sm:inline"> برگه</span>
                    </span>
                  </div>
                </div>
              </button>
            }

            <!-- Commander Special Power -->
            <button
              type="button"
              (click)="usePower.emit()"
              [disabled]="!cmdReady()"
              class="relative overflow-hidden flex items-center gap-1 sm:gap-1.5 px-1.5 sm:px-2.5 py-1 border-2 rounded-md text-right transition-all lg:shrink-0 lg:min-w-[148px]"
              [class]="
                cmdReady()
                  ? 'bg-amber-50 hover:bg-amber-100 border-[#D97706] shadow-[2px_2px_0px_#292524] ring-1 ring-amber-400 cursor-pointer'
                  : 'bg-[#E6DEC8]/80 border-[#292524] opacity-75 cursor-not-allowed'
              "
            >
              @if (p1().commanderCd > 0.01) {
                <div
                  class="absolute inset-x-0 bottom-0 bg-[#292524]/25 pointer-events-none"
                  [style.height.%]="cmdCdPct()"
                ></div>
              }
              <app-commander-emblem [id]="cmdDef().id" svgClass="w-5 h-5 sm:w-6 sm:h-6 shrink-0" />
              <div class="flex-1 min-w-0">
                <div class="flex items-center justify-between gap-0.5">
                  <span class="text-[10px] sm:text-[11px] font-extrabold text-[#292524] truncate">
                    {{ cmdDef().powerNameFa }}
                  </span>
                  <span class="hidden sm:inline text-[9px] font-mono font-bold px-1 bg-[#292524] text-[#FAF6EC] rounded">
                    R
                  </span>
                </div>
                <div class="text-[9px] sm:text-[10px] font-bold">
                  @if (p1().commanderCd > 0.01) {
                    <span dir="ltr" class="tabular-nums inline-block text-[#B91C1C]" style="unicode-bidi: isolate">
                      {{ formatCooldownFa(p1().commanderCd) }}s
                    </span>
                  } @else {
                    <span class="text-[#D97706] font-extrabold">آماده!</span>
                  }
                </div>
              </div>
            </button>
          </div>

          <!-- Desktop Module Strip -->
          <div class="hidden lg:block shrink-0">
            <app-module-strip
              [factionHud]="p1()"
              [status]="hud().status"
              (upgrade)="upgradeModule.emit($event)"
            />
          </div>
        </div>
      </div>
    </footer>
  `,
})
export class SinglePlayerBarComponent {
  readonly hud = input.required<HudSnapshot>();

  readonly selectLane = output<number>();
  readonly spawnUnit = output<UnitType>();
  readonly usePower = output<void>();
  readonly upgradeModule = output<ModuleId>();

  protected readonly lanes = LANES;
  protected readonly unitOrder = UNIT_ORDER;
  protected readonly toPersianDigits = toPersianDigits;
  protected readonly formatCooldownFa = formatCooldownFa;

  protected readonly p1 = computed(() => this.hud().p1);
  protected readonly cmdDef = computed(() => COMMANDERS[this.p1().commander]);
  protected readonly cmdCdPct = computed(() =>
    Math.min(100, (this.p1().commanderCd / this.cmdDef().cooldown) * 100)
  );
  protected readonly cmdReady = computed(
    () => this.p1().commanderCd <= 0.01 && this.hud().status === 'playing'
  );

  protected getUnitDef(unitType: UnitType) {
    return UNIT_DEFS[unitType];
  }

  protected getEffCost(unitType: UnitType): number {
    return getEffectiveUnitCost(this.p1().commander, unitType);
  }

  protected canAffordUnit(unitType: UnitType): boolean {
    return this.p1().sheets >= this.getEffCost(unitType);
  }

  protected getUnitCd(unitType: UnitType): number {
    return this.p1().cooldowns[unitType];
  }

  protected getUnitCdPct(unitType: UnitType): number {
    return Math.min(100, (this.getUnitCd(unitType) / UNIT_DEFS[unitType].cooldown) * 100);
  }

  protected isUnitReady(unitType: UnitType): boolean {
    return (
      this.canAffordUnit(unitType) &&
      this.getUnitCd(unitType) <= 0.01 &&
      this.hud().status === 'playing'
    );
  }
}
