import { Component, computed, inject, input, output } from '@angular/core';
import { HudSnapshot } from '../game/types';
import { I18nService } from '../services/i18n.service';

@Component({
  selector: 'app-top-status-bar',
  standalone: true,
  template: `
    <header
      dir="ltr"
      class="w-full shrink-0 px-1.5 sm:px-4 py-1 sm:py-1.5 bg-[#FAF6EC] border-b-2 border-[#292524] flex flex-row items-center justify-between gap-1 sm:gap-2 z-20"
    >
      <!-- LEFT SIDE: Player 1 / Blue Fortress -->
      <div class="flex items-center gap-1.5 min-w-0 flex-1 max-w-[220px]">
        <div class="w-full">
          <div class="flex items-center justify-between text-[10px] sm:text-xs font-bold text-[#1E3A8A] mb-0.5 gap-1">
            <span [dir]="i18n.isRtl() ? 'rtl' : 'ltr'" class="truncate">
              {{ hud().mode === '2p' ? i18n.t().p1Short : i18n.t().youShort }}<span class="hidden lg:inline">{{ hud().mode === '2p' ? i18n.t().p1Blue : i18n.t().youBase }}</span>
            </span>
            <span dir="ltr" class="tabular-nums inline-block font-extrabold shrink-0" style="unicode-bidi: isolate">
              {{ i18n.num(hud().p1.baseHp) }}<span class="hidden lg:inline"> / {{ i18n.num(hud().p1.baseMaxHp) }}</span>
            </span>
          </div>
          <div class="h-2 sm:h-2.5 w-full bg-[#E6DEC8] border border-[#292524] rounded-sm overflow-hidden flex justify-start">
            <div class="h-full bg-[#1D4ED8] transition-all duration-150" [style.width.%]="p1Pct()"></div>
          </div>
        </div>
      </div>

      <!-- CENTER: Timer + Golden Stack Pill + Menu/Controls + Lang -->
      <div class="flex items-center gap-1 sm:gap-1.5 shrink-0">
        <div class="px-1.5 sm:px-2 py-0.5 bg-[#F6F1E5] border border-[#292524] rounded text-[11px] sm:text-xs font-extrabold text-[#292524] flex items-center gap-1 shadow-[1px_1px_0px_#292524]">
          <svg class="w-3 h-3 sm:w-3.5 sm:h-3.5 text-[#57534E]" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round">
            <circle cx="12" cy="12" r="10" />
            <polyline points="12 6 12 12 16 14" />
          </svg>
          <span dir="ltr" class="tabular-nums inline-block" style="unicode-bidi: isolate">
            {{ i18n.time(hud().matchTime) }}
          </span>
        </div>

        <div
          [dir]="i18n.isRtl() ? 'rtl' : 'ltr'"
          class="hidden xl:flex items-center gap-1.5 px-2.5 py-0.5 border rounded text-xs font-bold shadow-[1px_1px_0px_#292524]"
          [class]="objColorClass()"
        >
          <svg class="w-3.5 h-3.5" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
            <polygon points="12 2 2 7 12 12 22 7 12 2" />
            <polyline points="2 17 12 22 22 17" />
            <polyline points="2 12 12 17 22 12" />
          </svg>
          <span>{{ objLabel() }}</span>
        </div>

        <div class="flex items-center gap-0.5 sm:gap-1">
          <!-- Explicit Menu / Home button -->
          <button
            type="button"
            (click)="openMenu.emit()"
            [title]="i18n.t().menuTipTitle"
            class="px-1.5 sm:px-2 py-1 bg-[#F6F1E5] hover:bg-[#EAE2CF] border border-[#292524] rounded shadow-[1px_1px_0px_#292524] flex items-center gap-1 text-[10px] sm:text-[11px] font-extrabold text-[#292524] cursor-pointer"
          >
            <svg class="w-3.5 h-3.5" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round">
              <path d="m3 9 9-7 9 7v11a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z" />
              <polyline points="9 22 9 12 15 12 15 22" />
            </svg>
            <span class="hidden sm:inline">{{ i18n.t().menuBtn }}</span>
          </button>

          <button
            type="button"
            (click)="togglePause.emit()"
            [title]="i18n.t().pauseTipTitle"
            class="p-1 sm:p-1.5 bg-[#F6F1E5] hover:bg-[#EAE2CF] border border-[#292524] rounded shadow-[1px_1px_0px_#292524] cursor-pointer"
          >
            @if (hud().status === 'paused') {
              <svg class="w-3.5 h-3.5 text-[#1D4ED8]" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round">
                <polygon points="6 3 20 12 6 21 6 3" />
              </svg>
            } @else {
              <svg class="w-3.5 h-3.5 text-[#292524]" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round">
                <rect width="4" height="16" x="6" y="4" />
                <rect width="4" height="16" x="14" y="4" />
              </svg>
            }
          </button>

          <button
            type="button"
            (click)="restart.emit()"
            [title]="i18n.t().restartTipTitle"
            class="p-1 sm:p-1.5 bg-[#F6F1E5] hover:bg-[#EAE2CF] border border-[#292524] rounded shadow-[1px_1px_0px_#292524] cursor-pointer"
          >
            <svg class="w-3.5 h-3.5 text-[#292524]" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
              <path d="M3 12a9 9 0 1 0 9-9 9.75 9.75 0 0 0-6.74 2.74L3 8" />
              <path d="M3 3v5h5" />
            </svg>
          </button>

          <button
            type="button"
            (click)="openLeaderboard.emit()"
            [title]="i18n.t().leaderboardTitle"
            class="p-1 sm:p-1.5 bg-[#F6F1E5] hover:bg-[#EAE2CF] border border-[#292524] rounded shadow-[1px_1px_0px_#292524] cursor-pointer"
          >
            <svg class="w-3.5 h-3.5 text-[#D97706]" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
              <path d="M6 9H4.5a2.5 2.5 0 0 1 0-5H6" />
              <path d="M18 9h1.5a2.5 2.5 0 0 0 0-5H18" />
              <path d="M4 22h16" />
              <path d="M10 14.66V17c0 .55-.47.98-.97 1.21C7.85 18.75 7 20.24 7 22" />
              <path d="M14 14.66V17c0 .55.47.98.97 1.21C16.15 18.75 17 20.24 17 22" />
              <path d="M18 2H6v7a6 6 0 0 0 12 0V2Z" />
            </svg>
          </button>

          <button
            type="button"
            (click)="openHelp.emit()"
            [title]="i18n.t().helpTitle"
            class="p-1 sm:p-1.5 bg-[#F6F1E5] hover:bg-[#EAE2CF] border border-[#292524] rounded shadow-[1px_1px_0px_#292524] cursor-pointer"
          >
            <svg class="w-3.5 h-3.5 text-[#1D4ED8]" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
              <circle cx="12" cy="12" r="10" />
              <path d="M9.09 9a3 3 0 0 1 5.83 1c0 2-3 3-3 3" />
              <path d="M12 17h.01" />
            </svg>
          </button>

          <button
            type="button"
            (click)="toggleMute.emit()"
            [title]="muted() ? i18n.t().unmuteTitle : i18n.t().muteTitle"
            class="p-1 sm:p-1.5 bg-[#F6F1E5] hover:bg-[#EAE2CF] border border-[#292524] rounded shadow-[1px_1px_0px_#292524] cursor-pointer"
          >
            @if (muted()) {
              <svg class="w-3.5 h-3.5 text-[#57534E]" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
                <polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5" />
                <line x1="22" x2="16" y1="9" y2="15" />
                <line x1="16" x2="22" y1="9" y2="15" />
              </svg>
            } @else {
              <svg class="w-3.5 h-3.5 text-[#292524]" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
                <polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5" />
                <path d="M15.54 8.46a5 5 0 0 1 0 7.07" />
                <path d="M19.07 4.93a10 10 0 0 1 0 14.14" />
              </svg>
            }
          </button>

          <button
            type="button"
            (click)="toggleLang.emit()"
            title="FA / EN"
            class="px-1.5 py-1 bg-[#EAE2CF] hover:bg-[#DDD3BA] border border-[#292524] rounded shadow-[1px_1px_0px_#292524] text-[10px] font-black text-[#292524] cursor-pointer"
          >
            {{ i18n.lang() === 'fa' ? 'EN' : 'فا' }}
          </button>
        </div>
      </div>

      <!-- RIGHT SIDE: Player 2 / Enemy Red Fortress -->
      <div class="flex items-center gap-1.5 min-w-0 flex-1 max-w-[220px] justify-end">
        <div class="w-full">
          <div class="flex items-center justify-between text-[10px] sm:text-xs font-bold text-[#7F1D1D] mb-0.5 gap-1">
            <span dir="ltr" class="tabular-nums inline-block font-extrabold shrink-0" style="unicode-bidi: isolate">
              {{ i18n.num(hud().p2.baseHp) }}<span class="hidden lg:inline"> / {{ i18n.num(hud().p2.baseMaxHp) }}</span>
            </span>
            <span [dir]="i18n.isRtl() ? 'rtl' : 'ltr'" class="truncate">
              {{ hud().mode === '2p' ? i18n.t().p2Short : i18n.t().enemyShort }}<span class="hidden lg:inline">{{ hud().mode === '2p' ? i18n.t().p2Red : i18n.t().enemyBase }}</span>
            </span>
          </div>
          <div class="h-2 sm:h-2.5 w-full bg-[#E6DEC8] border border-[#292524] rounded-sm overflow-hidden flex justify-end">
            <div class="h-full bg-[#B91C1C] transition-all duration-150" [style.width.%]="p2Pct()"></div>
          </div>
        </div>
      </div>
    </header>
  `,
})
export class TopStatusBarComponent {
  protected readonly i18n = inject(I18nService);

  readonly hud = input.required<HudSnapshot>();
  readonly muted = input.required<boolean>();

  readonly toggleMute = output<void>();
  readonly openLeaderboard = output<void>();
  readonly openHelp = output<void>();
  readonly togglePause = output<void>();
  readonly restart = output<void>();
  readonly openMenu = output<void>();
  readonly toggleLang = output<void>();

  protected readonly p1Pct = computed(() =>
    Math.max(0, Math.min(100, (this.hud().p1.baseHp / this.hud().p1.baseMaxHp) * 100))
  );
  protected readonly p2Pct = computed(() =>
    Math.max(0, Math.min(100, (this.hud().p2.baseHp / this.hud().p2.baseMaxHp) * 100))
  );

  protected readonly objLabel = computed(() => {
    const h = this.hud();
    const t = this.i18n.t();
    if (h.objectiveOwner === 'player') return h.mode === '2p' ? t.goldBlue : t.goldYou;
    if (h.objectiveOwner === 'enemy') return h.mode === '2p' ? t.goldRed : t.goldEnemy;
    return t.goldNeutral;
  });

  protected readonly objColorClass = computed(() => {
    const owner = this.hud().objectiveOwner;
    if (owner === 'player') return 'bg-blue-100 text-blue-900 border-blue-800';
    if (owner === 'enemy') return 'bg-red-100 text-red-900 border-red-800';
    return 'bg-amber-100 text-amber-900 border-amber-700';
  });
}
