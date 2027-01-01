import { Component, computed, input, output } from '@angular/core';

// Bovenaan Maand en Jaar: de naam van de periode, met een pijl naar de vorige en de volgende
@Component({
  selector: 'app-period-bar',
  host: { class: 'maandbalk glas' },
  template: `<button type="button" [attr.aria-label]="labels()[0]" (click)="moved.emit(-1)"><span class="gezicht"><i class="fa-solid fa-chevron-left"></i></span></button><h1 aria-live="polite">{{ title() }}</h1><button type="button" [attr.aria-label]="labels()[1]" (click)="moved.emit(1)"><span class="gezicht"><i class="fa-solid fa-chevron-right"></i></span></button>`,
})
export class PeriodBar {
  readonly title = input.required<string>();
  readonly unit = input.required<'maand' | 'jaar'>();
  readonly moved = output<number>();
  protected readonly labels = computed(() => (this.unit() === 'maand' ? ['Vorige maand', 'Volgende maand'] : ['Vorig jaar', 'Volgend jaar']));
}
