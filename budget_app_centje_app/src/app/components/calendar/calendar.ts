import { Component, computed, inject, input, output } from '@angular/core';
import { Clock } from '../../services/clock';
import { addDays, dayName, dayOf, daysInMonth, weekNumber, weekday, weeksOf } from '../../services/dates';
import { Ledger } from '../../services/ledger';
import { euro } from '../../services/money';
import { total } from '../../services/totals';

const DAYS = ['M', 'D', 'W', 'D', 'V', 'Z', 'Z'];

// De kalender van Maand, zoals op de iPhone: van maandag tot zondag, enkel de dagen van deze maand.
// Vooraan staat het weeknummer. Een stip toont of er die dag inkomsten of uitgaven zijn.
@Component({
  selector: 'app-calendar',
  host: { class: 'kalender agenda' },
  template: `
    <div class="rooster metweek" [style.--rijen]="rows().length">
      <span class="wd">Wk</span>@for (day of dayNames; track $index) {<span class="wd">{{ day }}</span>}
      @for (row of rows(); track $index) {
        @if (row.week; as week) {
          <button type="button" class="weeknr" [attr.aria-label]="'Week ' + week + ', toon de uitgaven'" (click)="weekChosen.emit($index)">{{ week }}</button>
        } @else { <span></span> }
        @for (cell of row.cells; track $index) {
          @if (cell.date; as date) {
            <button type="button" class="dag-cel" [class.nu]="cell.isToday" [class.aan]="cell.isToday" [class.dezeweek]="cell.isThisWeek" [class.eerst]="cell.isFirst" [class.laatst]="cell.isLast"
              [attr.aria-label]="cell.label" (click)="dayChosen.emit(date)"><b>{{ cell.day }}</b><span class="stippen">@if (cell.income) {<i class="in"></i>}@if (cell.expense) {<i></i>}</span></button>
          } @else { <span class="dag-cel" [class.weg]="cell.isHidden"></span> }
        }
      }
    </div>
  `,
})
export class Calendar {
  private readonly ledger = inject(Ledger);
  private readonly clock = inject(Clock);
  readonly month = input.required<string>();
  readonly dayChosen = output<string>();
  readonly weekChosen = output<number>();
  protected readonly dayNames = DAYS;

  // Een maand heeft minstens 5 rijen, zo blijft een korte maand even groot
  protected readonly rows = computed(() => {
    const month = this.month();
    const today = this.clock.today();
    const before = weekday(month + '-01');
    const count = daysInMonth(month);
    const rowCount = Math.max(5, Math.ceil((before + count) / 7));
    const weeks = weeksOf(month);
    const list = this.ledger.occurrencesOf(month);
    return Array.from({ length: rowCount }, (_, row) => ({
      week: weeks[row] ? weekNumber(weeks[row].from) : null,
      cells: Array.from({ length: 7 }, (_, column) => {
        const day = row * 7 + column - before + 1;
        if (day < 1 || day > count) return { date: null, isHidden: row > 0 && !weeks[row] };
        const date = `${month}-${String(day).padStart(2, '0')}`;
        const ofDay = list.filter((o) => o.date === date);
        const income = total(ofDay, 'income');
        const expense = total(ofDay, 'expense');
        const isThisWeek = addDays(date, -column) === addDays(today, -weekday(today));
        return {
          date, day: dayOf(date), income, expense, isToday: date === today, isThisWeek, isHidden: false,
          isFirst: isThisWeek && (column === 0 || day === 1), isLast: isThisWeek && (column === 6 || day === count),
          label: dayName(date) + (income ? ', inkomsten ' + euro(income) : '') + (expense ? ', uitgaven ' + euro(expense) : ''),
        };
      }),
    }));
  });
}
