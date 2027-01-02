import { Component, computed, inject, input, output } from '@angular/core';
import { Clock } from '../../services/clock';
import { dayName, dayOf, daysInMonth, weekNumber, weekday, weeksOf } from '../../services/dates';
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
      <span class="wd">Wk</span>
      @for (day of dayNames; track $index) {
        <span class="wd">{{ day }}</span>
      }
      @for (row of rows(); track $index) {
        @if (row.week; as week) {
          <button type="button" class="weeknr" [attr.aria-label]="'Week ' + week + ', toon de uitgaven'" (click)="weekChosen.emit($index)">
            {{ week }}
          </button>
        } @else {
          <span></span>
        }
        @for (cell of row.cells; track $index) {
          @if (cell.date; as date) {
            <button type="button" class="dag-cel" [class.nu]="cell.isToday" [class.aan]="cell.isToday" [attr.aria-label]="cell.label"
                    (click)="dayChosen.emit(date)">
              <b>{{ cell.day }}</b>
              <span class="stippen">
                @if (cell.income) {
                  <i class="in"></i>
                }
                @if (cell.expense) {
                  <i></i>
                }
              </span>
            </button>
          } @else {
            <span class="dag-cel" [class.weg]="cell.isHidden"></span>
          }
        }
      }
    </div>
  `,
})
export class Calendar {
  private ledger = inject(Ledger);
  private clock = inject(Clock);
  month = input.required<string>();
  dayChosen = output<string>();
  weekChosen = output<number>();
  dayNames = DAYS;

  // Een maand heeft minstens 5 rijen, zo blijft een korte maand even groot
  rows = computed(() => {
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
        if (day < 1 || day > count) {
          return { date: null, isHidden: row > 0 && !weeks[row] };
        }
        const date = `${month}-${String(day).padStart(2, '0')}`;
        const ofDay = list.filter((o) => o.date === date);
        const income = total(ofDay, 'income');
        const expense = total(ofDay, 'expense');
                return {
          date: date, day: dayOf(date), income: income, expense: expense, isToday: date === today, isHidden: false,
          label: dayName(date) + (income ? ', inkomsten ' + euro(income) : '') + (expense ? ', uitgaven ' + euro(expense) : ''),
        };
      }),
    }));
  });
}
