import { Component, computed, input } from '@angular/core';
import { euro } from '../../services/money';
import { Share } from '../../services/totals';

// Een cirkel met een deel per categorie en het totaal in het midden
@Component({
  selector: 'app-ring-chart',
  host: { class: 'cirkel' },
  template: `
    <svg viewBox="0 0 200 200" aria-hidden="true">
      @for (arc of arcs(); track $index) {
        <circle class="boogdeel" r="78" cx="100" cy="100" pathLength="100" [style.stroke]="shades()[$index]" [style.stroke-dasharray]="arc.length + ' 100'" [style.stroke-dashoffset]="-arc.start" />
      } @empty { <circle class="boogdeel spoor" r="78" cx="100" cy="100" /> }
    </svg>
    <span><b [style.--lang]="euro(total()).length">{{ euro(total()) }}</b><small>uitgegeven</small></span>
  `,
})
export class RingChart {
  readonly shares = input.required<Share[]>();
  readonly total = input.required<number>();
  readonly shades = input.required<string[]>();
  protected readonly euro = euro;

  protected readonly arcs = computed(() => {
    const gap = this.shares().length > 1 ? 0.8 : 0;
    let start = 0;
    return this.shares().map((share) => {
      const part = (share.cents / this.total()) * 100;
      const arc = { start, length: Math.max(0.6, part - gap) };
      start += part;
      return arc;
    });
  });
}
