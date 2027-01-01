import { Component, computed, input, output } from '@angular/core';

// Boven een kalender: links de maand of het jaar, rechts de pijlen om te bladeren.
// De knop Vandaag staat er enkel als je ergens anders bent. De rest blijft dan op zijn plaats.
@Component({
  selector: 'app-calendar-bar',
  host: { class: 'kalenderbalk' },
  template: `
    <strong aria-live="polite">{{ title() }}</strong>
    @if (away()) { <button type="button" class="vandaag" (click)="today.emit()">Vandaag</button> }
    <button type="button" class="blader" [attr.aria-label]="labels()[0]" (click)="moved.emit(-1)"><i class="fa-solid fa-chevron-left"></i></button>
    <button type="button" class="blader" [attr.aria-label]="labels()[1]" (click)="moved.emit(1)"><i class="fa-solid fa-chevron-right"></i></button>
  `,
})
export class CalendarBar {
  readonly title = input.required<string>();
  readonly unit = input.required<'maand' | 'jaar'>();
  readonly away = input(false);
  readonly moved = output<number>();
  readonly today = output<void>();
  protected readonly labels = computed(() => (this.unit() === 'maand' ? ['Vorige maand', 'Volgende maand'] : ['Vorig jaar', 'Volgend jaar']));
}
