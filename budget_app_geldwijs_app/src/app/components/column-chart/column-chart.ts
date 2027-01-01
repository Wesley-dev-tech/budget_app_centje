import { Component, computed, input } from '@angular/core';

export interface Column {
  label: string;       // de letter eronder
  cents: number;
  isNow: boolean;      // vandaag of deze maand
}

// De hoogte van een staaf in procent. Een klein bedrag blijft zichtbaar.
export function heights(values: number[], minimum = 6): number[] {
  const largest = Math.max(1, ...values);
  return values.map((value) => (value ? Math.max(minimum, (value / largest) * 100) : 0));
}

// Kleine staven naast elkaar, voor een tegel op Home
@Component({
  selector: 'app-column-chart',
  host: { class: 'week maanden' },
  template: `
    @for (column of columns(); track $index) {
      <span class="kolom"><span><i [style.height.%]="sizes()[$index]"></i></span><b [class.deze]="column.isNow">{{ column.label }}</b></span>
    }
  `,
})
export class ColumnChart {
  readonly columns = input.required<Column[]>();
  protected readonly sizes = computed(() => heights(this.columns().map((c) => c.cents)));
}
