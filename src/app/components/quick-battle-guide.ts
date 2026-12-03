import { Component } from '@angular/core';
import { OrigamiUnitIconComponent } from './origami-unit-icon';

@Component({
  selector: 'app-quick-battle-guide',
  standalone: true,
  imports: [OrigamiUnitIconComponent],
  template: `
    <div class="space-y-2 text-right">
      <div class="grid grid-cols-1 sm:grid-cols-3 gap-2">
        <div class="p-2 bg-[#F6F1E5] border border-[#292524] rounded-md">
          <div class="flex items-center gap-1.5 mb-0.5">
            <app-origami-unit-icon type="star" svgClass="w-5 h-5 shrink-0" />
            <span class="text-xs font-extrabold text-[#1E3A8A]">ستاره</span>
            <span class="text-[9px] px-1 py-0.5 bg-blue-100 text-blue-900 rounded font-bold mr-auto">
              ضدهوایی
            </span>
          </div>
          <p class="text-[11px] text-[#57534E] leading-snug">
            شکارچی <strong class="text-[#292524]">موشک</strong> است، ولی مقابل زره <strong class="text-[#292524]">کرگدن</strong> ضعیف است.
          </p>
        </div>

        <div class="p-2 bg-[#F6F1E5] border border-[#292524] rounded-md">
          <div class="flex items-center gap-1.5 mb-0.5">
            <app-origami-unit-icon type="rhino" svgClass="w-5 h-5 shrink-0" />
            <span class="text-xs font-extrabold text-[#1E3A8A]">کرگدن</span>
            <span class="text-[9px] px-1 py-0.5 bg-stone-200 text-stone-900 rounded font-bold mr-auto">
              سنگین
            </span>
          </div>
          <p class="text-[11px] text-[#57534E] leading-snug">
            <strong class="text-[#292524]">ستاره</strong> و <strong class="text-[#292524]">قلعه</strong> را خرد می‌کند، اما <strong class="text-[#B91C1C]">به موشک شلیک نمی‌کند!</strong>
          </p>
        </div>

        <div class="p-2 bg-[#F6F1E5] border border-[#292524] rounded-md">
          <div class="flex items-center gap-1.5 mb-0.5">
            <app-origami-unit-icon type="jet" svgClass="w-5 h-5 shrink-0" />
            <span class="text-xs font-extrabold text-[#1E3A8A]">موشک</span>
            <span class="text-[9px] px-1 py-0.5 bg-amber-100 text-amber-900 rounded font-bold mr-auto">
              هوایی
            </span>
          </div>
          <p class="text-[11px] text-[#57534E] leading-snug">
            بهترین شکارچی <strong class="text-[#292524]">کرگدن</strong> و <strong class="text-[#292524]">قلعه</strong> است، اما مقابل <strong class="text-[#292524]">ستاره</strong> آسیب‌پذیر است.
          </p>
        </div>
      </div>

      <div class="grid grid-cols-1 sm:grid-cols-2 gap-2">
        <div class="p-2 bg-amber-50 border border-amber-700 rounded-md flex items-start gap-1.5">
          <svg class="w-4 h-4 text-[#D97706] shrink-0 mt-0.5" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
            <polygon points="12 2 2 7 12 12 22 7 12 2" />
            <polyline points="2 17 12 22 22 17" />
            <polyline points="2 12 12 17 22 12" />
          </svg>
          <p class="text-[11px] text-amber-950 leading-snug">
            <strong>دسته کاغذ طلایی (وسط):</strong> تصرف آن
            <span dir="ltr" class="font-extrabold inline-block" style="unicode-bidi: isolate">+۱۸</span>
            برگه/ثانیه درآمد اضافی می‌دهد.
          </p>
        </div>
        <div class="p-2 bg-teal-50 border border-teal-800 rounded-md flex items-start gap-1.5">
          <svg class="w-4 h-4 text-teal-800 shrink-0 mt-0.5" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
            <path d="m21.73 18-8-14a2 2 0 0 0-3.48 0l-8 14A2 2 0 0 0 4 21h16a2 2 0 0 0 1.73-3Z" />
            <path d="M12 9v4" />
            <path d="M12 17h.01" />
          </svg>
          <p class="text-[11px] text-teal-950 leading-snug">
            <strong>ظرفیت میز:</strong> «کاتر» و «منگنه‌زن» ظرفیت مصرف می‌کنند؛ با «تخته کار» ظرفیت بسازید تا میز شلوغ نشود!
          </p>
        </div>
      </div>
    </div>
  `,
})
export class QuickBattleGuideComponent {}
