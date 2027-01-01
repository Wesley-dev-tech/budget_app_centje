import { Component, ElementRef, computed, inject, signal, viewChild } from '@angular/core';
import { BarTile, BarTiles } from '../../components/bar-tiles/bar-tiles';
import { CategoryRow, CategoryTable } from '../../components/category-table/category-table';
import { heights } from '../../components/column-chart/column-chart';
import { ExampleBar } from '../../components/example-bar/example-bar';
import { PeriodBar } from '../../components/period-bar/period-bar';
import { Swipe, slideIn } from '../../directives/swipe';
import { Clock } from '../../services/clock';
import { capitalize, monthAndYear, monthName, monthsOfYear } from '../../services/dates';
import { Ledger } from '../../services/ledger';
import { euro, plain } from '../../services/money';
import { Sheets } from '../../services/sheets';
import { breakdown, total } from '../../services/totals';
import { View } from '../../services/view';

// Jaar: het totaal van het jaar, met daaronder een tegel per maand, of een lijst per categorie
@Component({
  selector: 'app-year',
  imports: [BarTiles, CategoryTable, ExampleBar, PeriodBar, Swipe],
  host: { class: 'scherm overzicht' },
  template: `
    <div class="jaarvak" (appSwipe)="move($event)">
      <app-period-bar [title]="year()" unit="jaar" (moved)="move($event)" />
      <div class="donker jaarsom" [style.--langste]="longest()">
        <button type="button" [attr.aria-label]="'Inkomsten ' + euro(income()) + ', toon alles'" (click)="sheets.openType('income', period())"><small>Inkomsten</small><b>{{ euro(income()) }}</b></button>
        <button type="button" [attr.aria-label]="'Uitgaven ' + euro(expense()) + ', toon alles'" (click)="sheets.openType('expense', period())"><small>Uitgaven</small><b>{{ euro(expense()) }}</b></button>
        <div><small>{{ left() < 0 ? 'Tekort' : year() < thisYear() ? 'Over' : 'Nog over' }}</small><b>{{ euro(left()) }}</b></div>
      </div>
      <div class="jaarkeuze">@if (!perCategory()) { <span class="stiplegende"><i class="in"></i>Inkomsten<i></i>Uitgaven</span> }<div class="wissel smal" role="group" aria-label="Indeling" [attr.data-stand]="perCategory() ? 1 : 0"><button type="button" [attr.aria-pressed]="!perCategory()" (click)="perCategory.set(false)">Maand</button><button type="button" [attr.aria-pressed]="perCategory()" (click)="perCategory.set(true)">Categorie</button></div></div>
      <div class="jaartegels" #panel [style.--langste]="longestTile()">
        @if (perCategory()) { <app-category-table [rows]="categories()" (chosen)="sheets.openCategory($event, period())" /> } @else { <app-bar-tiles [tiles]="months()" (chosen)="sheets.openMonth($event)" /> }
      </div>
    </div>
    <app-example-bar />
  `,
})
export class Year {
  protected readonly sheets = inject(Sheets);
  private readonly view = inject(View);
  private readonly ledger = inject(Ledger);
  private readonly clock = inject(Clock);
  private readonly panel = viewChild.required<ElementRef<HTMLElement>>('panel');
  protected readonly euro = euro;

  protected readonly year = computed(() => this.view.month().slice(0, 4));
  protected readonly thisYear = computed(() => this.clock.today().slice(0, 4));
  protected readonly period = computed(() => ({ month: this.view.month(), wholeYear: true }));
  private readonly list = computed(() => this.ledger.occurrencesOfYear(this.year()));
  protected readonly income = computed(() => total(this.list(), 'income'));
  protected readonly expense = computed(() => total(this.list(), 'expense'));
  protected readonly left = computed(() => this.income() - this.expense());
  // De bedragen in de tegels zijn altijd even groot: het langste bepaalt de maat
  protected readonly longest = computed(() => Math.max(...[this.income(), this.expense(), this.left()].map((cents) => euro(cents).length)));
  protected readonly longestTile = computed(() => Math.max(...this.months().map((tile) => plain(tile.cents).length + (tile.cents < 0 ? 2 : 0)), 1));

  protected readonly perCategory = signal(false);

  // Per maand: wat er over is, met een staaf voor inkomsten en een voor uitgaven. Alle maanden hebben dezelfde schaal.
  protected readonly months = computed<BarTile[]>(() => {
    const totals = monthsOfYear(this.year()).map((key) => {
      const list = this.ledger.occurrencesOf(key);
      return { key, income: total(list, 'income'), expense: total(list, 'expense') };
    });
    const sizes = heights(totals.flatMap((month) => [month.income, month.expense]));
    return totals.map(({ key, income, expense }, i) => ({
      key, name: capitalize(monthName(key)), cents: income - expense, isNow: key === this.clock.month(),
      label: `${capitalize(monthAndYear(key))}: inkomsten ${euro(income)}, uitgaven ${euro(expense)}, ${income < expense ? 'tekort' : 'over'} ${euro(Math.abs(income - expense))}`,
      bars: [{ height: sizes[2 * i], isIncome: true }, { height: sizes[2 * i + 1], isIncome: false }],
    }));
  });

  // Per categorie: eerst wat het meeste kostte, daarna de categorieen waar dit jaar nog niets in staat
  protected readonly categories = computed<CategoryRow[]>(() => {
    const shares = breakdown(this.list()).map(({ category, cents, percent }) => ({ category: category!, cents, percent }));
    const used = new Set(shares.map((share) => share.category));
    const unused = this.ledger.categoriesOf('expense').filter((category) => !used.has(category));
    return [...shares, ...unused.map((category) => ({ category, cents: 0, percent: '0 %' }))];
  });

  protected move(years: number) {
    this.view.move(years * 12);
    slideIn(this.panel().nativeElement, years);
  }
}
