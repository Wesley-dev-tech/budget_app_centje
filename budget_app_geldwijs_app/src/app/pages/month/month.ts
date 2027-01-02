import { Component, ElementRef, computed, inject, signal, viewChild } from '@angular/core';
import { FaIconComponent } from '@fortawesome/angular-fontawesome';
import { faChevronLeft, faChevronRight } from '@fortawesome/free-solid-svg-icons';
import { Calendar } from '../../components/calendar/calendar';
import { Bar, CategoryBars } from '../../components/category-bars/category-bars';
import { ExampleBar } from '../../components/example-bar/example-bar';
import { PeriodBar } from '../../components/period-bar/period-bar';
import { ScrollHint } from '../../directives/scroll-hint';
import { Swipe, slideIn } from '../../directives/swipe';
import { Clock } from '../../services/clock';
import { capitalize, dayOf, formatDate, monthAndYear, weeksOf } from '../../services/dates';
import { Ledger } from '../../services/ledger';
import { euro } from '../../services/money';
import { Sheets } from '../../services/sheets';
import { balanceName, breakdown, total } from '../../services/totals';
import { View } from '../../services/view';

// Maand: inkomsten, uitgaven en wat er over is, de kalender, en de uitgaven per week of per categorie
@Component({
  selector: 'app-month',
  imports: [Calendar, CategoryBars, ExampleBar, FaIconComponent, PeriodBar, ScrollHint, Swipe],
  host: { class: 'scherm overzicht' },
  template: `
    <div class="maandvak" [style.--langste]="longest()" (appSwipe)="move($event)">
      <app-period-bar [title]="title()" unit="maand" (moved)="move($event)" />
      <div class="cijfers">
        <button type="button" class="cijfer glas" [attr.aria-label]="'Inkomsten ' + euro(income()) + ', toon alles'"
                (click)="sheets.openType('income', period())">
          <small>Inkomsten</small>
          <b>{{ euro(income()) }}</b>
        </button>
        <button type="button" class="cijfer glas" [attr.aria-label]="'Uitgaven ' + euro(expense()) + ', toon alles'"
                (click)="sheets.openType('expense', period())">
          <small>Uitgaven</small>
          <b>{{ euro(expense()) }}</b>
        </button>
        <div class="cijfer donker">
          <small>{{ leftName() }}</small>
          <b>{{ euro(left()) }}</b>
        </div>
      </div>
      <section class="kader glas kalvak" aria-label="Kalender">
        <div class="kopje">
          <h2>Kalender</h2>
          <span class="stiplegende">
            <i class="in"></i>
            Inkomsten
            <i></i>
            Uitgaven
          </span>
          <span class="bladeren">
            <button type="button" class="blader" aria-label="Vorige maand" (click)="move(-1)"><fa-icon [icon]="faChevronLeft" /></button>
            <button type="button" class="blader" aria-label="Volgende maand" (click)="move(1)"><fa-icon [icon]="faChevronRight" /></button>
          </span>
        </div>
        <div class="raster" #grid>
          <app-calendar [month]="month()" (dayChosen)="sheets.openDay($event)" (weekChosen)="sheets.openWeek(month(), $event)" />
        </div>
      </section>
      <section class="kader glas weekvak" aria-label="Uitgaven van de maand">
        <div class="kopje">
          <h2>Uitgaven per</h2>
          <div class="wissel smal" role="group" aria-label="Indeling" [attr.data-stand]="perCategory() ? 1 : 0">
            <button type="button" [attr.aria-pressed]="!perCategory()" (click)="choose(false)">Week</button>
            <button type="button" [attr.aria-pressed]="perCategory()" (click)="choose(true)">Categorie</button>
          </div>
        </div>
        <div class="rol balken" appScrollHint #panel>
          <app-category-bars [bars]="bars()" (chosen)="openBar($event)" />
          @if (!bars().length) {
            <p class="noot">{{ ledger.isReady() ? 'Nog geen uitgaven in ' + name() + '.' : 'Laden' }}</p>
          }
        </div>
      </section>
    </div>
    <app-example-bar />
  `,
})
export class Month {
  ledger = inject(Ledger);
  sheets = inject(Sheets);
  private clock = inject(Clock);
  private view = inject(View);
  private grid = viewChild.required<ElementRef<HTMLElement>>('grid');
  private panel = viewChild.required<ElementRef<HTMLElement>>('panel');

  faChevronLeft = faChevronLeft;
  faChevronRight = faChevronRight;

  euro = euro;

  month = this.view.month;
  period = computed(() => ({ month: this.month(), wholeYear: false }));
  name = computed(() => monthAndYear(this.month()));
  title = computed(() => capitalize(this.name()));
  private list = computed(() => this.ledger.occurrencesOf(this.month()));
  income = computed(() => total(this.list(), 'income'));
  expense = computed(() => total(this.list(), 'expense'));
  left = computed(() => this.income() - this.expense());
  leftName = computed(() => balanceName(this.left(), this.month() < this.clock.month()));
  // De 3 bedragen zijn altijd even groot: het langste bepaalt de maat
  longest = computed(() => Math.max(...[this.income(), this.expense(), this.left()].map((cents) => euro(cents).length)));

  // De uitgaven als balken, per week of per categorie
  perCategory = signal(false);
  private shares = computed(() => breakdown(this.list()));
  bars = computed<Bar[]>(() => {
    if (!this.ledger.isReady()) {
      return [];
    }
    if (this.perCategory()) {
      return this.shares().map((share) => ({ name: share.name, cents: share.cents, isNow: false }));
    }
    const today = this.clock.today();
    const short = formatDate(this.month() + '-01', { month: 'short' }).replace('.', '');
    return weeksOf(this.month()).map(({ from, to }) => ({
      name: `${from === to ? '' : dayOf(from) + ' tot '}${dayOf(to)} ${short}`, cents: total(this.sheets.weekExpenses(from, to), 'expense'), isNow: today >= from && today <= to,
    }));
  });

  choose(perCategory: boolean) {
    this.perCategory.set(perCategory);
    this.panel().nativeElement.scrollTop = 0;
  }

  move(count: number) {
    this.view.move(count);
    this.panel().nativeElement.scrollTop = 0;
    slideIn(this.grid().nativeElement, count);
    slideIn(this.panel().nativeElement, count);
  }

  openBar(index: number) {
    if (this.perCategory()) {
      this.sheets.openCategory(this.shares()[index].category!, this.period());
    } else {
      this.sheets.openWeek(this.month(), index);
    }
  }
}
