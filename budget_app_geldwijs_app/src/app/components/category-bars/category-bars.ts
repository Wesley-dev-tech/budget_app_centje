import { Component, input, output } from '@angular/core';
import { plain } from '../../services/money';

export interface Bar {
  name: string;
  cents: number;
  isNow: boolean;   // de week van vandaag
}

// Uitgaven als liggende balken: naam, balk en bedrag, met overal evenveel ruimte ertussen
@Component({
  selector: 'app-category-bars',
  host: { style: 'display:contents' },
  template: `
    @for (bar of bars(); track $index) {
      <button type="button" class="balkrij" [class.deze]="bar.isNow" (click)="chosen.emit($index)"><span>{{ bar.name }}</span><span class="staaf"><i [style.width.%]="width(bar)"></i></span><b>{{ plain(bar.cents) }}</b></button>
    }
  `,
})
export class CategoryBars {
  readonly bars = input.required<Bar[]>();
  readonly chosen = output<number>();
  protected readonly plain = plain;

  protected width(bar: Bar) {
    const largest = Math.max(1, ...this.bars().map((b) => b.cents));
    return bar.cents ? Math.max(3, (bar.cents / largest) * 100) : 0;
  }
}
