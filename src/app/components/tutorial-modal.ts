import { Component, inject, output, signal } from '@angular/core';
import { I18nService } from '../services/i18n.service';
import { OrigamiUnitIconComponent } from './origami-unit-icon';

@Component({
  selector: 'app-tutorial-modal',
  standalone: true,
  imports: [OrigamiUnitIconComponent],
  template: `
    <div class="absolute inset-0 bg-[#292524]/55 backdrop-blur-[2px] flex items-center justify-center p-2.5 sm:p-4 short:p-2 z-50">
      <div class="w-full max-w-lg short:max-w-2xl bg-[#FAF6EC] border-2 border-[#292524] rounded-lg p-3.5 sm:p-5 short:p-3 shadow-[6px_6px_0px_#292524] max-h-[95%] flex flex-col">
        <!-- Header -->
        <div class="flex items-center justify-between gap-2 mb-3 short:mb-1.5 shrink-0">
          <div class="flex items-center gap-2">
            <span class="px-2 py-0.5 bg-[#1D4ED8] text-white rounded text-[11px] font-black">
              {{ i18n.num(slide() + 1) }} / {{ i18n.num(3) }}
            </span>
            <h2 class="text-sm sm:text-base font-black text-[#1E3A8A]">
              {{ i18n.t().tutTitle }}
            </h2>
          </div>

          <button
            type="button"
            (click)="closeModal.emit()"
            class="p-1.5 short:p-1 bg-[#F6F1E5] border border-[#292524] rounded hover:bg-[#EAE2CF] cursor-pointer"
            [title]="i18n.t().closeBtn"
          >
            <svg class="w-4 h-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
              <path d="M18 6 6 18" /><path d="m6 6 12 12" />
            </svg>
          </button>
        </div>

        <!-- Slide Body -->
        <div class="flex-1 overflow-y-auto min-h-0">
          @if (slide() === 0) {
            <div class="text-center mb-3 short:mb-1.5">
              <h3 class="text-base short:text-sm font-black text-[#292524]">{{ i18n.t().tutSlide1Title }}</h3>
              <p class="text-xs short:text-[11px] text-[#57534E] mt-1 short:mt-0.5">{{ i18n.t().tutSlide1Desc }}</p>
            </div>

            <div class="grid grid-cols-3 gap-2 short:gap-1.5 mb-2 short:mb-1">
              <div class="p-2.5 short:p-1.5 bg-[#F6F1E5] border-2 border-[#292524] rounded-md text-center">
                <div class="flex justify-center mb-1 short:mb-0.5">
                  <app-origami-unit-icon type="star" svgClass="w-10 h-10 short:w-7 short:h-7" />
                </div>
                <div class="text-xs short:text-[11px] font-black text-[#1E3A8A]">{{ i18n.unit('star').name }}</div>
                <div class="text-[10px] short:text-[9px] font-bold text-blue-800 bg-blue-100 rounded px-1 py-0.5 my-1 short:my-0.5">
                  {{ i18n.unit('star').role }}
                </div>
                <p class="text-[10px] short:text-[9px] text-[#57534E] leading-snug short:leading-tight">{{ i18n.unit('star').tip }}</p>
              </div>

              <div class="p-2.5 short:p-1.5 bg-[#F6F1E5] border-2 border-[#292524] rounded-md text-center">
                <div class="flex justify-center mb-1 short:mb-0.5">
                  <app-origami-unit-icon type="jet" svgClass="w-10 h-10 short:w-7 short:h-7" />
                </div>
                <div class="text-xs short:text-[11px] font-black text-[#1E3A8A]">{{ i18n.unit('jet').name }}</div>
                <div class="text-[10px] short:text-[9px] font-bold text-amber-900 bg-amber-100 rounded px-1 py-0.5 my-1 short:my-0.5">
                  {{ i18n.unit('jet').role }}
                </div>
                <p class="text-[10px] short:text-[9px] text-[#57534E] leading-snug short:leading-tight">{{ i18n.unit('jet').tip }}</p>
              </div>

              <div class="p-2.5 short:p-1.5 bg-[#F6F1E5] border-2 border-[#292524] rounded-md text-center">
                <div class="flex justify-center mb-1 short:mb-0.5">
                  <app-origami-unit-icon type="rhino" svgClass="w-10 h-10 short:w-7 short:h-7" />
                </div>
                <div class="text-xs short:text-[11px] font-black text-[#1E3A8A]">{{ i18n.unit('rhino').name }}</div>
                <div class="text-[10px] short:text-[9px] font-bold text-stone-800 bg-stone-200 rounded px-1 py-0.5 my-1 short:my-0.5">
                  {{ i18n.unit('rhino').role }}
                </div>
                <p class="text-[10px] short:text-[9px] text-[#B91C1C] font-bold leading-snug short:leading-tight">{{ i18n.unit('rhino').tip }}</p>
              </div>
            </div>
          } @else if (slide() === 1) {
            <div class="text-center mb-3 short:mb-1.5">
              <h3 class="text-base short:text-sm font-black text-[#292524]">{{ i18n.t().tutSlide2Title }}</h3>
              <p class="text-xs short:text-[11px] text-[#57534E] mt-1 short:mt-0.5">{{ i18n.t().tutSlide2Desc }}</p>
            </div>

            <div class="p-3 short:p-1.5 bg-[#F6F1E5] border-2 border-[#292524] rounded-md mb-1">
              <svg viewBox="0 0 360 140" class="w-full h-32 short:h-24">
                <rect x="0" y="0" width="360" height="140" fill="#FAF6EC" rx="6" />
                <path d="M44,58 C90,26 110,26 180,26 C250,26 270,26 316,58" fill="none" stroke="#94A3B8" stroke-width="2" stroke-dasharray="5 4" />
                <line x1="44" y1="70" x2="316" y2="70" stroke="#1D4ED8" stroke-width="3" stroke-dasharray="6 4" />
                <path d="M44,82 C90,114 110,114 180,114 C250,114 270,114 316,82" fill="none" stroke="#94A3B8" stroke-width="2" stroke-dasharray="5 4" />
                <polygon points="32,42 50,70 32,96 14,70" fill="#1D4ED8" stroke="#292524" stroke-width="2" />
                <polygon points="328,42 346,70 328,96 310,70" fill="#B91C1C" stroke="#292524" stroke-width="2" />
                <circle cx="180" cy="70" r="26" fill="rgba(217,119,6,0.14)" stroke="#D97706" stroke-width="1.5" stroke-dasharray="4 3" />
                <polygon points="180,55 196,70 180,85 164,70" fill="#F59E0B" stroke="#292524" stroke-width="1.8" />
                <circle cx="105" cy="26" r="9" fill="#FAF6EC" stroke="#57534E" />
                <text x="105" y="30" text-anchor="middle" font-size="10" font-weight="bold" fill="#292524">{{ i18n.num(1) }}</text>
                <circle cx="105" cy="70" r="9" fill="#1D4ED8" />
                <text x="105" y="74" text-anchor="middle" font-size="10" font-weight="bold" fill="#FFF">{{ i18n.num(2) }}</text>
                <circle cx="105" cy="114" r="9" fill="#FAF6EC" stroke="#57534E" />
                <text x="105" y="118" text-anchor="middle" font-size="10" font-weight="bold" fill="#292524">{{ i18n.num(3) }}</text>
              </svg>
            </div>
          } @else {
            <div class="text-center mb-3 short:mb-1.5">
              <h3 class="text-base short:text-sm font-black text-[#292524]">{{ i18n.t().tutSlide3Title }}</h3>
              <p class="text-xs short:text-[11px] text-[#57534E] mt-1 short:mt-0.5">{{ i18n.t().tutSlide3Desc }}</p>
            </div>

            <div class="grid grid-cols-3 gap-2 short:gap-1.5 mb-2.5 short:mb-1.5">
              <div class="p-2 short:p-1.5 bg-teal-50 border border-teal-800 rounded text-center">
                <div class="text-xs short:text-[11px] font-black text-teal-900">{{ i18n.module('workboard').name }}</div>
                <div class="text-[11px] short:text-[10px] font-bold text-[#292524] mt-1 short:mt-0.5">{{ i18n.module('workboard').desc }}</div>
              </div>
              <div class="p-2 short:p-1.5 bg-amber-50 border border-amber-700 rounded text-center">
                <div class="text-xs short:text-[11px] font-black text-amber-900">{{ i18n.module('cutter').name }}</div>
                <div class="text-[11px] short:text-[10px] font-bold text-[#292524] mt-1 short:mt-0.5">{{ i18n.module('cutter').desc }}</div>
              </div>
              <div class="p-2 short:p-1.5 bg-blue-50 border border-blue-800 rounded text-center">
                <div class="text-xs short:text-[11px] font-black text-blue-900">{{ i18n.module('stapler').name }}</div>
                <div class="text-[11px] short:text-[10px] font-bold text-[#292524] mt-1 short:mt-0.5">{{ i18n.module('stapler').desc }}</div>
              </div>
            </div>

            <div class="p-2 short:p-1.5 bg-[#EAE2CF]/70 border border-[#292524]/30 rounded text-[11px] short:text-[10px] text-[#57534E] text-center font-semibold">
              {{ i18n.t().tutKeysSummary }}
            </div>
          }
        </div>

        <!-- Slide Dots + Navigation Footer -->
        <div class="mt-3 short:mt-1.5 pt-2.5 short:pt-1.5 border-t border-[#292524]/20 flex items-center justify-between gap-2 shrink-0">
          <button
            type="button"
            (click)="prev()"
            [disabled]="slide() === 0"
            class="px-3 py-1.5 short:py-1 rounded border-2 border-[#292524] text-xs font-extrabold cursor-pointer"
            [class]="slide() === 0 ? 'bg-[#E6DEC8] opacity-50 cursor-not-allowed' : 'bg-[#F6F1E5] hover:bg-white'"
          >
            {{ i18n.t().tutPrev }}
          </button>

          <div class="flex items-center gap-1.5">
            @for (idx of [0, 1, 2]; track idx) {
              <button
                type="button"
                (click)="slide.set(idx)"
                class="h-2.5 rounded-full border border-[#292524] transition-all cursor-pointer"
                [class]="slide() === idx ? 'w-6 bg-[#1D4ED8]' : 'w-2.5 bg-[#EAE2CF]'"
              ></button>
            }
          </div>

          @if (slide() < 2) {
            <button
              type="button"
              (click)="next()"
              class="px-4 py-1.5 short:py-1 bg-[#1D4ED8] hover:bg-[#1E40AF] text-white rounded border-2 border-[#292524] text-xs font-extrabold shadow-[2px_2px_0px_#292524] cursor-pointer"
            >
              {{ i18n.t().tutNext }}
            </button>
          } @else {
            <button
              type="button"
              (click)="closeModal.emit()"
              class="px-4 py-1.5 short:py-1 bg-[#1D4ED8] hover:bg-[#1E40AF] text-white rounded border-2 border-[#292524] text-xs font-extrabold shadow-[2px_2px_0px_#292524] cursor-pointer"
            >
              {{ i18n.t().tutStart }}
            </button>
          }
        </div>
      </div>
    </div>
  `,
})
export class TutorialModalComponent {
  protected readonly i18n = inject(I18nService);
  protected readonly slide = signal(0);

  readonly closeModal = output<void>();

  protected next(): void {
    this.slide.update((s) => Math.min(2, s + 1));
  }

  protected prev(): void {
    this.slide.update((s) => Math.max(0, s - 1));
  }
}
