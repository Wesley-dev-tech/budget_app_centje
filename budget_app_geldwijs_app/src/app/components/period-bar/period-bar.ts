import { Component, computed, input, output } from '@angular/core';
import { FaIconComponent } from '@fortawesome/angular-fontawesome';
import { faChevronLeft, faChevronRight } from '@fortawesome/free-solid-svg-icons';

// Bovenaan Maand en Jaar: de naam van de periode, met een pijl naar de vorige en de volgende
@Component({
  selector: 'app-period-bar',
  imports: [FaIconComponent],
  host: { class: 'maandbalk glas' },
  template: `
    <button type="button" [attr.aria-label]="labels()[0]" (click)="moved.emit(-1)">
      <span class="gezicht"><fa-icon [icon]="faChevronLeft" /></span>
    </button>
    <h1 aria-live="polite">{{ title() }}</h1>
    <button type="button" [attr.aria-label]="labels()[1]" (click)="moved.emit(1)">
      <span class="gezicht"><fa-icon [icon]="faChevronRight" /></span>
    </button>
  `,
})
export class PeriodBar {
  title = input.required<string>();
  unit = input.required<'maand' | 'jaar'>();
  moved = output<number>();

  faChevronLeft = faChevronLeft;
  faChevronRight = faChevronRight;

  labels = computed(() => (this.unit() === 'maand' ? ['Vorige maand', 'Volgende maand'] : ['Vorig jaar', 'Volgend jaar']));
}
