import { Component, computed, input } from '@angular/core';
import { Faction, UnitType } from '../game/types';

@Component({
  selector: 'app-origami-unit-icon',
  standalone: true,
  template: `
    @if (type() === 'star') {
      <svg viewBox="0 0 40 40" [class]="svgClass()" aria-hidden="true">
        <polygon points="20,4 24,16 20,20" [attr.fill]="light()" stroke="#292524" stroke-width="1.2" />
        <polygon points="20,4 16,16 20,20" [attr.fill]="dark()" stroke="#292524" stroke-width="1.2" />
        <polygon points="36,20 24,24 20,20" [attr.fill]="light()" stroke="#292524" stroke-width="1.2" />
        <polygon points="36,20 24,16 20,20" [attr.fill]="dark()" stroke="#292524" stroke-width="1.2" />
        <polygon points="20,36 16,24 20,20" [attr.fill]="light()" stroke="#292524" stroke-width="1.2" />
        <polygon points="20,36 24,24 20,20" [attr.fill]="dark()" stroke="#292524" stroke-width="1.2" />
        <polygon points="4,20 16,16 20,20" [attr.fill]="light()" stroke="#292524" stroke-width="1.2" />
        <polygon points="4,20 16,24 20,20" [attr.fill]="dark()" stroke="#292524" stroke-width="1.2" />
        <circle cx="20" cy="20" r="2.5" [attr.fill]="crease()" />
      </svg>
    } @else if (type() === 'rhino') {
      <svg viewBox="0 0 40 40" [class]="svgClass()" aria-hidden="true">
        <polygon points="5,15 24,11 32,20 8,21" [attr.fill]="light()" stroke="#292524" stroke-width="1.3" />
        <polygon points="5,15 8,21 32,20 29,30 6,30" [attr.fill]="dark()" stroke="#292524" stroke-width="1.3" />
        <polygon points="29,19 37,10 33,23" [attr.fill]="crease()" stroke="#292524" stroke-width="1.2" />
      </svg>
    } @else {
      <svg viewBox="0 0 40 40" [class]="svgClass()" aria-hidden="true">
        <polygon points="36,20 7,8 13,20" [attr.fill]="light()" stroke="#292524" stroke-width="1.3" />
        <polygon points="36,20 7,32 13,20" [attr.fill]="dark()" stroke="#292524" stroke-width="1.3" />
        <line x1="34" y1="20" x2="13" y2="20" [attr.stroke]="crease()" stroke-width="1.5" />
      </svg>
    }
  `,
})
export class OrigamiUnitIconComponent {
  readonly type = input.required<UnitType>();
  readonly faction = input<Faction>('player');
  readonly svgClass = input<string>('w-7 h-7');

  protected readonly light = computed(() => (this.faction() === 'player' ? '#3B82F6' : '#EF4444'));
  protected readonly dark = computed(() => (this.faction() === 'player' ? '#1E3A8A' : '#7F1D1D'));
  protected readonly crease = computed(() => (this.faction() === 'player' ? '#93C5FD' : '#FCA5A5'));
}
