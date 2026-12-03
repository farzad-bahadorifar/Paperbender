import { Component, input, output } from '@angular/core';
import {
  BASE_MODULES,
  ECONOMY_CONFIG,
  getModuleCost,
  MODULE_ORDER,
} from '../game/constants';
import { FactionHudSnapshot, GameStatus, ModuleId } from '../game/types';
import { toPersianDigits } from '../game/utils';

@Component({
  selector: 'app-module-strip',
  standalone: true,
  template: `
    <div class="flex items-center" [class]="compact() ? 'gap-0.5' : 'gap-1'">
      <div
        title="ظرفیت میز (مصرف / سقف)"
        class="py-0.5 rounded border text-[9px] sm:text-[10px] font-extrabold flex flex-col items-center justify-center leading-tight shrink-0"
        [class]="
          (compact() ? 'px-1 ' : 'px-1.5 py-1 ') +
          (factionHud().overloaded
            ? 'bg-red-100 text-red-900 border-red-700 animate-pulse'
            : 'bg-[#EAE2CF] text-[#292524] border-[#292524]')
        "
      >
        <span class="text-[8px] sm:text-[9px]">{{ factionHud().overloaded ? 'شلوغ!' : compact() ? 'ظرفیت' : 'ظرفیت میز' }}</span>
        <span dir="ltr" class="tabular-nums inline-block" style="unicode-bidi: isolate">
          {{ toPersianDigits(factionHud().deskUsed) }}/{{ toPersianDigits(factionHud().deskCapacity) }}
        </span>
      </div>

      @for (mid of moduleOrder; track mid) {
        <button
          type="button"
          (click)="upgrade.emit(mid)"
          [disabled]="!isEnabled(mid)"
          [title]="getTitle(mid)"
          class="rounded border border-[#292524] text-center transition-all leading-tight"
          [class]="
            (compact() ? 'px-1 py-0.5 ' : 'px-1.5 py-1 ') +
            (isEnabled(mid)
              ? 'bg-[#F6F1E5] hover:bg-white shadow-[1px_1px_0px_#292524] cursor-pointer'
              : 'bg-[#E6DEC8]/70 opacity-60 cursor-not-allowed')
          "
        >
          <div class="flex items-center justify-center gap-0.5 text-[10px] font-extrabold text-[#292524]">
            @if (mid === 'workboard') {
              <svg class="w-3 h-3 text-teal-700" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round">
                <path d="M14.7 6.3a1 1 0 0 0 0 1.4l1.6 1.6a1 1 0 0 0 1.4 0l3.77-3.77a6 6 0 0 1-7.94 7.94l-6.91 6.91a2.12 2.12 0 0 1-3-3l6.91-6.91a6 6 0 0 1 7.94-7.94l-3.76 3.76z" />
              </svg>
            } @else if (mid === 'cutter') {
              <svg class="w-3 h-3 text-amber-700" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round">
                <circle cx="6" cy="6" r="3" />
                <path d="M8.12 8.12 12 12" />
                <path d="M20 4 8.12 15.88" />
                <circle cx="6" cy="18" r="3" />
                <path d="M14.8 14.8 20 20" />
              </svg>
            } @else {
              <svg class="w-3 h-3 text-blue-800" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round">
                <circle cx="12" cy="12" r="10" />
                <line x1="22" x2="18" y1="12" y2="12" />
                <line x1="6" x2="2" y1="12" y2="12" />
                <line x1="12" x2="12" y1="6" y2="2" />
                <line x1="12" x2="12" y1="22" y2="18" />
              </svg>
            }
            @if (!compact()) {
              <span>{{ getDef(mid).shortFa }}</span>
            }
            <span class="text-[9px] text-[#57534E]">({{ toPersianDigits(getLevel(mid)) }})</span>
          </div>
          <div class="text-[9px] font-bold text-[#1D4ED8]">
            {{ isMaxed(mid) ? 'کامل' : toPersianDigits(getCost(mid)) }}
          </div>
        </button>
      }
    </div>
  `,
})
export class ModuleStripComponent {
  readonly factionHud = input.required<FactionHudSnapshot>();
  readonly status = input.required<GameStatus>();
  readonly compact = input<boolean>(false);

  readonly upgrade = output<ModuleId>();

  protected readonly moduleOrder = MODULE_ORDER;
  protected readonly toPersianDigits = toPersianDigits;

  protected getDef(mid: ModuleId) {
    return BASE_MODULES[mid];
  }

  protected getLevel(mid: ModuleId): number {
    return this.factionHud().modules[mid];
  }

  protected isMaxed(mid: ModuleId): boolean {
    return this.getLevel(mid) >= BASE_MODULES[mid].maxLevel;
  }

  protected getCost(mid: ModuleId): number {
    return getModuleCost(mid, this.getLevel(mid));
  }

  protected isEnabled(mid: ModuleId): boolean {
    const f = this.factionHud();
    const def = BASE_MODULES[mid];
    const lv = f.modules[mid];
    if (lv >= def.maxLevel || this.status() !== 'playing') return false;
    if (f.sheets < getModuleCost(mid, lv)) return false;
    if (def.capacityCost > 0) {
      return f.deskUsed + def.capacityCost <= f.deskCapacity + ECONOMY_CONFIG.maxOverloadMargin;
    }
    return true;
  }

  protected getTitle(mid: ModuleId): string {
    const def = BASE_MODULES[mid];
    return `${def.nameFa}: ${def.descFa} — هزینه: ${toPersianDigits(this.getCost(mid))} برگه`;
  }
}
