import { Component, computed, input, output } from '@angular/core';

const LABELS = { maand: ['Vorige maand', 'Volgende maand'], jaar: ['Vorig jaar', 'Volgend jaar'], iconen: ['Vorige iconen', 'Volgende iconen'] };

// Boven een kalender of de iconen: links de naam, rechts de pijlen om te bladeren.
// De knop Vandaag staat er enkel als je ergens anders bent. De rest blijft dan op zijn plaats.
@Component({
  selector: 'app-calendar-bar',
  host: { class: 'kalenderbalk' },
  template: `
    <strong aria-live="polite">{{ title() }}</strong>
    @if (away()) { <button type="button" class="vandaag" (click)="today.emit()">Vandaag</button> }
    <button type="button" class="blader" [attr.aria-label]="labels()[0]" [disabled]="atStart()" (click)="moved.emit(-1)"><i class="fa-solid fa-chevron-left"></i></button>
    <button type="button" class="blader" [attr.aria-label]="labels()[1]" [disabled]="atEnd()" (click)="moved.emit(1)"><i class="fa-solid fa-chevron-right"></i></button>
  `,
})
export class CalendarBar {
  readonly title = input.required<string>();
  readonly unit = input.required<keyof typeof LABELS>();
  readonly away = input(false);
  readonly atStart = input(false);
  readonly atEnd = input(false);
  readonly moved = output<number>();
  readonly today = output<void>();
  protected readonly labels = computed(() => LABELS[this.unit()]);
}
