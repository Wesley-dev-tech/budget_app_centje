import { Component, computed, input, output } from '@angular/core';
import { FaIconComponent } from '@fortawesome/angular-fontawesome';
import { faChevronLeft, faChevronRight } from '@fortawesome/free-solid-svg-icons';

const LABELS = { maand: ['Vorige maand', 'Volgende maand'], jaar: ['Vorig jaar', 'Volgend jaar'], iconen: ['Vorige iconen', 'Volgende iconen'] };

// Boven een kalender of de iconen: links de naam, rechts de pijlen om te bladeren.
// De knop Vandaag staat er enkel als je ergens anders bent. De rest blijft dan op zijn plaats.
@Component({
  selector: 'app-calendar-bar',
  imports: [FaIconComponent],
  host: { class: 'kalenderbalk' },
  template: `
    <strong aria-live="polite">{{ title() }}</strong>
    @if (away()) {
      <button type="button" class="vandaag" (click)="today.emit()">Vandaag</button>
    }
    <button type="button" class="blader" [attr.aria-label]="labels()[0]" [disabled]="atStart()" (click)="moved.emit(-1)">
      <fa-icon [icon]="faChevronLeft" />
    </button>
    <button type="button" class="blader" [attr.aria-label]="labels()[1]" [disabled]="atEnd()" (click)="moved.emit(1)">
      <fa-icon [icon]="faChevronRight" />
    </button>
  `,
})
export class CalendarBar {
  title = input.required<string>();
  unit = input.required<keyof typeof LABELS>();
  away = input(false);
  atStart = input(false);
  atEnd = input(false);
  moved = output<number>();
  today = output<void>();

  faChevronLeft = faChevronLeft;
  faChevronRight = faChevronRight;

  labels = computed(() => LABELS[this.unit()]);
}
