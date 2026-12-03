import { Component, input } from '@angular/core';
import { CommanderId } from '../game/types';

@Component({
  selector: 'app-commander-emblem',
  standalone: true,
  template: `
    @if (id() === 'fan_gust') {
      <svg viewBox="0 0 40 40" [class]="svgClass()" aria-hidden="true">
        <polygon points="20,20 20,4 32,12" fill="#0EA5E9" stroke="#292524" stroke-width="1.3" />
        <polygon points="20,20 36,20 28,32" fill="#F59E0B" stroke="#292524" stroke-width="1.3" />
        <polygon points="20,20 20,36 8,28" fill="#0284C7" stroke="#292524" stroke-width="1.3" />
        <polygon points="20,20 4,20 12,8" fill="#FBBF24" stroke="#292524" stroke-width="1.3" />
        <circle cx="20" cy="20" r="3.5" fill="#FAF6EC" stroke="#292524" stroke-width="1.2" />
      </svg>
    } @else if (id() === 'archive_stamp') {
      <svg viewBox="0 0 40 40" [class]="svgClass()" aria-hidden="true">
        <polygon points="20,3 35,11 32,29 20,37 8,29 5,11" fill="#B45309" stroke="#292524" stroke-width="1.4" />
        <polygon points="20,3 35,11 32,29 20,37" fill="#92400E" stroke="#292524" stroke-width="1.4" />
        <polygon points="20,10 29,15 27,26 20,31 13,26 11,15" fill="#059669" stroke="#292524" stroke-width="1.2" />
        <line x1="20" y1="10" x2="20" y2="31" stroke="#A7F3D0" stroke-width="1.4" />
      </svg>
    } @else {
      <svg viewBox="0 0 40 40" [class]="svgClass()" aria-hidden="true">
        <polygon points="20,4 33,22 20,36" fill="#0F766E" stroke="#292524" stroke-width="1.3" />
        <polygon points="20,4 7,22 20,36" fill="#1E3A8A" stroke="#292524" stroke-width="1.3" />
        <polygon points="20,16 28,25 20,32 12,25" fill="#2DD4BF" stroke="#292524" stroke-width="1.1" />
      </svg>
    }
  `,
})
export class CommanderEmblemComponent {
  readonly id = input.required<CommanderId>();
  readonly svgClass = input<string>('w-7 h-7');
}
