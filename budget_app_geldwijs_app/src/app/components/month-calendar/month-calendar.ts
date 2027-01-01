import { Component, ElementRef, computed, inject, input, linkedSignal, output, viewChild } from '@angular/core';
import { CalendarBar } from '../calendar-bar/calendar-bar';
import { Swipe, slideIn } from '../../directives/swipe';
import { Clock } from '../../services/clock';
import { addMonths, capitalize, dayName, dayOf, daysInMonth, monthAndYear, monthOf, weekNumber, weekday, weeksOf } from '../../services/dates';

// Een maand met een gekozen dag en vooraan de weeknummers. Je bladert met de pijlen of door te vegen.
// In het formulier kies je er een dag mee, in een pop-up toont ze op welke dagen iets terugkomt.
@Component({
  selector: 'app-month-calendar',
  imports: [CalendarBar, Swipe],
  host: { class: 'maandkalender' },
  template: `
    <app-calendar-bar unit="maand" [title]="name()" [away]="away()" (moved)="move($event)" (today)="goToToday()" />
    <div class="kalender" (appSwipe)="move($event)"><div class="rooster metweek" #grid [style.--rijen]="rows().length">
      <span class="wd">Wk</span>@for (day of days; track $index) { <span class="wd">{{ day }}</span> }
      @for (row of rows(); track $index) {
        <span class="weeknr">@if (row.week) { <span class="visually-hidden">Week </span>{{ row.week }} }</span>
        @for (cell of row.cells; track $index) {
          @if (cell) {
            <button type="button" class="dag-cel" [class.nu]="cell === clock.today()" [class.aan]="cell === date()" [class.ook]="cell !== date() && marks().includes(cell)" [disabled]="readOnly()" [attr.aria-pressed]="cell === date() || marks().includes(cell)" [attr.aria-label]="dayName(cell)" (click)="picked.emit(cell)"><b>{{ dayOf(cell) }}</b></button>
          } @else { <span></span> }
        }
      }
    </div></div>
  `,
})
export class MonthCalendar {
  readonly date = input.required<string>();                              // de gekozen dag
  readonly marked = input<(month: string) => string[]>(() => []);        // welke dagen van een maand er nog bij horen
  readonly readOnly = input(false);
  readonly picked = output<string>();
  protected readonly clock = inject(Clock);
  private readonly grid = viewChild.required<ElementRef<HTMLElement>>('grid');
  protected readonly days = ['M', 'D', 'W', 'D', 'V', 'Z', 'Z'];
  protected readonly dayName = dayName;
  protected readonly dayOf = dayOf;

  // De maand in de kalender: die van de gekozen dag, tot je bladert
  private readonly shown = linkedSignal(() => monthOf(this.date()));
  protected readonly name = computed(() => capitalize(monthAndYear(this.shown())));
  protected readonly marks = computed(() => this.marked()(this.shown()));

  // Een andere dag gekozen, of naar een andere maand gebladerd: dan is er een knop om terug te gaan
  protected readonly away = computed(() => !this.readOnly() && (this.date() !== this.clock.today() || this.shown() !== this.clock.month()));

  // Per week een rij, met het weeknummer vooraan. Minstens 5 rijen, zo blijft een korte maand even groot.
  protected readonly rows = computed(() => {
    const month = this.shown();
    const weeks = weeksOf(month);
    const before = weekday(month + '-01');
    const count = daysInMonth(month);
    return Array.from({ length: Math.max(5, weeks.length) }, (_, row) => ({
      week: weeks[row] ? weekNumber(weeks[row].from) : null,
      cells: Array.from({ length: 7 }, (_, column) => {
        const day = row * 7 + column - before + 1;
        return day >= 1 && day <= count ? `${month}-${String(day).padStart(2, '0')}` : null;
      }),
    }));
  });

  protected move(count: number) {
    this.shown.update((month) => addMonths(month, count));
    slideIn(this.grid().nativeElement, count);
  }

  // Kiest vandaag en toont die maand
  protected goToToday() {
    const month = this.clock.month();
    if (this.shown() !== month) slideIn(this.grid().nativeElement, this.shown() > month ? -1 : 1);
    this.shown.set(month);
    this.picked.emit(this.clock.today());
  }
}
