import { Component, computed, inject, linkedSignal, model } from '@angular/core';
import { Clock } from '../../services/clock';
import { addMonths, capitalize, dayName, dayOf, daysInMonth, formatDate, monthAndYear, monthOf, weekday } from '../../services/dates';

// Een datum kiezen. De kalender staat altijd open, een tik op een dag is genoeg.
@Component({
  selector: 'app-date-picker',
  host: { class: 'datumvak' },
  template: `
    <div class="veldrij"><i class="fa-solid fa-calendar-day"></i><span class="datumtekst" aria-live="polite">{{ text() }}</span><span class="pijlen"><button type="button" class="vandaag-knop" [disabled]="date() === clock.today() && shown() === clock.month()" (click)="choose(clock.today())">Vandaag</button><button type="button" class="pijl" aria-label="Vorige maand" (click)="move(-1)"><i class="fa-solid fa-chevron-left"></i></button><button type="button" class="pijl" aria-label="Volgende maand" (click)="move(1)"><i class="fa-solid fa-chevron-right"></i></button></span></div>
    <div class="kalender kies"><div class="rooster" [style.--rijen]="cells().length / 7">
      @for (name of names; track name) { <span class="wd">{{ name }}</span> }
      @for (cell of cells(); track $index) {
        @if (cell) {
          <button type="button" class="dag-cel" [class.nu]="cell === clock.today()" [class.aan]="cell === date()" [attr.aria-pressed]="cell === date()" [attr.aria-label]="dayName(cell)" (click)="choose(cell)"><b>{{ dayOf(cell) }}</b></button>
        } @else { <span class="dag-cel"></span> }
      }
    </div></div>
  `,
})
export class DatePicker {
  readonly date = model.required<string>();
  protected readonly clock = inject(Clock);
  protected readonly names = ['MA', 'DI', 'WO', 'DO', 'VR', 'ZA', 'ZO'];
  protected readonly dayName = dayName;
  protected readonly dayOf = dayOf;
  // De maand in de kalender: die van de gekozen dag, tot je bladert
  protected readonly shown = linkedSignal(() => monthOf(this.date()));

  protected readonly text = computed(() => {
    const date = this.date();
    if (monthOf(date) !== this.shown()) return capitalize(monthAndYear(this.shown()));
    const thisYear = date.slice(0, 4) === this.clock.today().slice(0, 4);
    return capitalize(formatDate(date, { weekday: 'short', day: 'numeric', month: thisYear ? 'long' : 'short', ...(thisYear ? {} : { year: 'numeric' }) }).replaceAll('.', ''));
  });

  // Altijd minstens 5 rijen, zo blijft een korte maand even groot
  protected readonly cells = computed(() => {
    const month = this.shown();
    const before = weekday(month + '-01');
    const count = daysInMonth(month);
    return Array.from({ length: Math.max(5, Math.ceil((before + count) / 7)) * 7 }, (_, i) => {
      const day = i - before + 1;
      return day >= 1 && day <= count ? `${month}-${String(day).padStart(2, '0')}` : null;
    });
  });

  protected choose(date: string) {
    this.date.set(date);
    this.shown.set(monthOf(date));
  }

  protected move(count: number) {
    this.shown.update((month) => addMonths(month, count));
  }
}
