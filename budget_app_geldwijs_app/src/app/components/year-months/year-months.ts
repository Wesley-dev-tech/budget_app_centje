import { Component, ElementRef, computed, input, linkedSignal, viewChild } from '@angular/core';
import { CalendarBar } from '../calendar-bar/calendar-bar';
import { Swipe, slideIn } from '../../directives/swipe';
import { monthsOfYear, shortDate } from '../../services/dates';

// De 12 maanden van een jaar. De maanden waarin iets voorkomt, zijn gekleurd.
@Component({
  selector: 'app-year-months',
  imports: [CalendarBar, Swipe],
  host: { class: 'maandkalender' },
  template: `
    <app-calendar-bar unit="jaar" [title]="'' + year()" (moved)="move($event)" />
    <ul class="maandtegels" #grid (appSwipe)="move($event)">
      @for (month of months(); track month.key) { <li class="tegel" [class.aan]="month.marked">{{ month.name }}<span class="visually-hidden">{{ month.marked ? ', wel' : ', niet' }}</span></li> }
    </ul>
  `,
})
export class YearMonths {
  readonly date = input.required<string>();                         // het jaar van deze datum staat er eerst
  readonly marked = input.required<(month: string) => string[]>();  // op welke dagen van een maand komt het voor?
  private readonly grid = viewChild.required<ElementRef<HTMLElement>>('grid');
  protected readonly year = linkedSignal(() => Number(this.date().slice(0, 4)));
  protected readonly months = computed(() => monthsOfYear(String(this.year())).map((key) => ({
    key, name: shortDate(key, { month: 'short' }), marked: this.marked()(key).length > 0,
  })));

  protected move(count: number) {
    this.year.update((year) => year + count);
    slideIn(this.grid().nativeElement, count);
  }
}
