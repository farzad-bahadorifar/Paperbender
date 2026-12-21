import { Component, inject, input, output } from '@angular/core';
import { DIFFICULTY_ORDER } from '../game/constants';
import { Difficulty, LeaderboardEntry } from '../game/types';
import { I18nService } from '../services/i18n.service';
import { CommanderEmblemComponent } from './commander-emblem';

@Component({
  selector: 'app-leaderboard-modal',
  standalone: true,
  imports: [CommanderEmblemComponent],
  template: `
    <div class="absolute inset-0 bg-[#292524]/55 backdrop-blur-[2px] flex items-center justify-center p-2.5 sm:p-4 short:p-2 z-50">
      <div class="w-full max-w-lg bg-[#FAF6EC] border-2 border-[#292524] rounded-lg p-3.5 sm:p-5 short:p-3 shadow-[6px_6px_0px_#292524] max-h-[94%] flex flex-col">
        <div class="flex items-center justify-between gap-2 mb-2.5">
          <div class="flex items-center gap-2">
            <span class="p-1.5 bg-amber-100 border border-[#292524] rounded text-amber-800">
              <svg class="w-4 h-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
                <path d="M6 9H4.5a2.5 2.5 0 0 1 0-5H6" />
                <path d="M18 9h1.5a2.5 2.5 0 0 0 0-5H18" />
                <path d="M4 22h16" />
                <path d="M10 14.66V17c0 .55-.47.98-.97 1.21C7.85 18.75 7 20.24 7 22" />
                <path d="M14 14.66V17c0 .55.47.98.97 1.21C16.15 18.75 17 20.24 17 22" />
                <path d="M18 2H6v7a6 6 0 0 0 12 0V2Z" />
              </svg>
            </span>
            <div>
              <h2 class="text-sm sm:text-lg font-black text-[#1E3A8A] leading-tight">
                {{ i18n.t().leaderboardTitle }}
              </h2>
              <div class="text-[10px] font-bold text-[#57534E]">
                {{ source() === 'edge' ? i18n.t().lbSourceRemote : i18n.t().lbSourceLocal }}
              </div>
            </div>
          </div>

          <button
            type="button"
            (click)="closeModal.emit()"
            class="p-1.5 bg-[#F6F1E5] border border-[#292524] rounded hover:bg-[#EAE2CF] cursor-pointer"
            [title]="i18n.t().closeBtn"
          >
            <svg class="w-4 h-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
              <path d="M18 6 6 18" /><path d="m6 6 12 12" />
            </svg>
          </button>
        </div>

        <!-- Difficulty Filter Tabs -->
        <div class="grid grid-cols-4 gap-1 p-1 bg-[#EAE2CF] border border-[#292524] rounded-md mb-2.5">
          <button
            type="button"
            (click)="filterChange.emit('all')"
            class="py-1 rounded text-[11px] font-extrabold cursor-pointer transition-colors"
            [class]="activeFilter() === 'all' ? 'bg-[#1D4ED8] text-white' : 'bg-[#FAF6EC] text-[#292524] hover:bg-white'"
          >
            {{ i18n.t().lbAll }}
          </button>
          @for (did of diffOrder; track did) {
            <button
              type="button"
              (click)="filterChange.emit(did)"
              class="py-1 rounded text-[11px] font-extrabold cursor-pointer transition-colors"
              [class]="
                activeFilter() === did
                  ? did === 'hard'
                    ? 'bg-[#B91C1C] text-white'
                    : 'bg-[#292524] text-[#FAF6EC]'
                  : 'bg-[#FAF6EC] text-[#292524] hover:bg-white'
              "
            >
              {{ i18n.diff(did) }}
            </button>
          }
        </div>

        <div class="flex-1 overflow-y-auto space-y-1.5 pr-0.5 min-h-[120px]">
          @if (loading()) {
            <div class="py-8 text-center text-xs font-bold text-[#57534E]">
              {{ i18n.t().lbLoading }}
            </div>
          } @else if (entries().length === 0) {
            <div class="py-8 px-4 bg-[#F6F1E5] border border-dashed border-[#292524]/40 rounded-md text-center text-xs text-[#57534E] leading-relaxed">
              {{ i18n.t().lbEmpty }}
            </div>
          } @else {
            @for (entry of entries(); track $index) {
              <div
                class="flex items-center justify-between gap-2 px-2.5 py-1.5 rounded-md border border-[#292524]"
                [class]="$index === 0 ? 'bg-amber-50' : $index === 1 ? 'bg-[#F6F1E5]' : 'bg-white/70'"
              >
                <div class="flex items-center gap-2 min-w-0">
                  <span
                    class="w-6 h-6 rounded-full border border-[#292524] text-[11px] font-black flex items-center justify-center shrink-0"
                    [class]="
                      $index === 0
                        ? 'bg-[#F59E0B] text-[#292524]'
                        : $index === 1
                          ? 'bg-stone-300 text-[#292524]'
                          : $index === 2
                            ? 'bg-amber-700 text-white'
                            : 'bg-[#EAE2CF] text-[#57534E]'
                    "
                  >
                    {{ i18n.num($index + 1) }}
                  </span>

                  <app-commander-emblem [id]="entry.commanderId" svgClass="w-6 h-6 shrink-0" />

                  <div class="min-w-0">
                    <div class="text-xs font-extrabold text-[#292524] truncate">
                      {{ entry.playerName }}
                    </div>
                    <div class="text-[10px] text-[#57534E] flex items-center gap-1.5">
                      <span>{{ i18n.commander(entry.commanderId).name }}</span>
                      <span>•</span>
                      <span>{{ i18n.diff(entry.difficulty) }}</span>
                      <span>•</span>
                      <span dir="ltr" class="tabular-nums inline-block" style="unicode-bidi: isolate">
                        {{ i18n.time(entry.durationSeconds) }}
                      </span>
                    </div>
                  </div>
                </div>

                <div
                  dir="ltr"
                  class="text-sm sm:text-base font-black text-[#1D4ED8] tabular-nums shrink-0"
                  style="unicode-bidi: isolate"
                >
                  {{ i18n.num(entry.score) }}
                </div>
              </div>
            }
          }
        </div>

        <button
          type="button"
          (click)="closeModal.emit()"
          class="mt-3 w-full py-2 bg-[#1D4ED8] hover:bg-[#1E40AF] text-white font-bold text-sm rounded-md border-2 border-[#292524] shadow-[2px_2px_0px_#292524] cursor-pointer"
        >
          {{ i18n.t().closeBtn }}
        </button>
      </div>
    </div>
  `,
})
export class LeaderboardModalComponent {
  protected readonly i18n = inject(I18nService);
  protected readonly diffOrder = DIFFICULTY_ORDER;

  readonly entries = input.required<LeaderboardEntry[]>();
  readonly source = input.required<'edge' | 'local'>();
  readonly loading = input<boolean>(false);
  readonly activeFilter = input<Difficulty | 'all'>('all');

  readonly filterChange = output<Difficulty | 'all'>();
  readonly closeModal = output<void>();
}
