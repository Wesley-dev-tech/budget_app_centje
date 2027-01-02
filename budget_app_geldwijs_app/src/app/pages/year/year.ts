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
import { Screen } from '../../services/screen';
import { Sheets } from '../../services/sheets';
import { balanceName, breakdown, total } from '../../services/totals';
import { View } from '../../services/view';

// Jaar: het totaal van het jaar, met daaronder een tegel per maand, of een lijst per categorie. Op een computer staan ze naast elkaar.
@Component({
  selector: 'app-year',
  imports: [BarTiles, CategoryTable, ExampleBar, PeriodBar, Swipe],
  host: { class: 'scherm overzicht' },
  template: `
    <div class="jaarvak" (appSwipe)="move($event)">
      <app-period-bar [title]="year()" unit="jaar" (moved)="move($event)" />
      <div class="jaarsom" [class.donker]="!screen.isDesktop()" [style.--langste]="longest()">
        <button type="button" [class]="screen.isDesktop() ? 'cijfer glas' : ''" [attr.aria-label]="'Inkomsten ' + euro(income()) + ', toon alles'"
                (click)="sheets.openType('income', period())">
          <small>Inkomsten</small>
          <b>{{ euro(income()) }}</b>
        </button>
        <button type="button" [class]="screen.isDesktop() ? 'cijfer glas' : ''" [attr.aria-label]="'Uitgaven ' + euro(expense()) + ', toon alles'"
                (click)="sheets.openType('expense', period())">
          <small>Uitgaven</small>
          <b>{{ euro(expense()) }}</b>
        </button>
        <div [class]="screen.isDesktop() ? 'cijfer donker' : ''">
          <small>{{ leftName() }}</small>
          <b>{{ euro(left()) }}</b>
        </div>
      </div>
      @if (!screen.isDesktop()) {
        <div class="jaarkeuze">
          @if (!perCategory()) {
            <span class="stiplegende">
              <i class="in"></i>
              Inkomsten
              <i></i>
              Uitgaven
            </span>
          }
          <div class="wissel smal" role="group" aria-label="Indeling" [attr.data-stand]="perCategory() ? 1 : 0">
            <button type="button" [attr.aria-pressed]="!perCategory()" (click)="perCategory.set(false)">Maand</button>
            <button type="button" [attr.aria-pressed]="perCategory()" (click)="perCategory.set(true)">Categorie</button>
          </div>
        </div>
      }
      <div class="jaartegels" #panel [style.--langste]="longestTile()">
        @if (screen.isDesktop()) {
          <section class="kader glas" aria-label="Per maand">
            <div class="kopje">
              <h2>Per maand</h2>
              <span class="stiplegende">
                <i class="in"></i>
                Inkomsten
                <i></i>
                Uitgaven
              </span>
            </div>
            <app-bar-tiles [tiles]="months()" (chosen)="sheets.openMonth($event)" />
          </section>
          <app-category-table [rows]="categories()" (chosen)="sheets.openCategory($event, period())" />
        } @else if (perCategory()) {
          <app-category-table [rows]="categories()" (chosen)="sheets.openCategory($event, period())" />
        } @else {
          <app-bar-tiles [tiles]="months()" (chosen)="sheets.openMonth($event)" />
        }
      </div>
    </div>
    <app-example-bar />
  `,
})
export class Year {
  sheets = inject(Sheets);
  screen = inject(Screen);
  private view = inject(View);
  private ledger = inject(Ledger);
  private clock = inject(Clock);
  private panel = viewChild.required<ElementRef<HTMLElement>>('panel');
  euro = euro;

  year = computed(() => this.view.month().slice(0, 4));
  period = computed(() => ({ month: this.view.month(), wholeYear: true }));
  private list = computed(() => this.ledger.occurrencesOfYear(this.year()));
  income = computed(() => total(this.list(), 'income'));
  expense = computed(() => total(this.list(), 'expense'));
  left = computed(() => this.income() - this.expense());
  leftName = computed(() => balanceName(this.left(), this.year() < this.clock.today().slice(0, 4)));
  // De bedragen in de tegels zijn altijd even groot: het langste bepaalt de maat
  longest = computed(() => Math.max(...[this.income(), this.expense(), this.left()].map((cents) => euro(cents).length)));
  longestTile = computed(() => Math.max(...this.months().map((tile) => plain(tile.cents).length + (tile.cents < 0 ? 2 : 0)), 1));

  perCategory = signal(false);

  // Per maand: wat er over is, met een staaf voor inkomsten en een voor uitgaven. Alle maanden hebben dezelfde schaal.
  months = computed<BarTile[]>(() => {
    const totals = monthsOfYear(this.year()).map((key) => {
      const list = this.ledger.occurrencesOf(key);
      return { key: key, income: total(list, 'income'), expense: total(list, 'expense') };
    });
    const sizes = heights(totals.flatMap((month) => [month.income, month.expense]));
    return totals.map(({ key, income, expense }, i) => ({
      key: key, name: capitalize(monthName(key)), cents: income - expense, isNow: key === this.clock.month(),
      label: `${capitalize(monthAndYear(key))}: inkomsten ${euro(income)}, uitgaven ${euro(expense)}, ${income < expense ? 'tekort' : 'over'} ${euro(Math.abs(income - expense))}`,
      bars: [{ height: sizes[2 * i], isIncome: true }, { height: sizes[2 * i + 1], isIncome: false }],
    }));
  });

  // Per categorie: eerst wat het meeste kostte, daarna de categorieen waar dit jaar nog niets in staat
  categories = computed<CategoryRow[]>(() => {
    const shares = breakdown(this.list()).map(({ category, cents, percent }) => ({ category: category!, cents: cents, percent: percent }));
    const used = new Set(shares.map((share) => share.category));
    const unused = this.ledger.categoriesOf('expense').filter((category) => !used.has(category));
    return [...shares, ...unused.map((category) => ({ category: category, cents: 0, percent: '0 %' }))];
  });

  move(years: number) {
    this.view.move(years * 12);
    slideIn(this.panel().nativeElement, years);
  }
}
