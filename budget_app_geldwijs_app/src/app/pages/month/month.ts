import { Component, ElementRef, computed, inject, signal, viewChild, viewChildren } from '@angular/core';
import { FaIconComponent } from '@fortawesome/angular-fontawesome';
import { faChevronLeft, faChevronRight } from '@fortawesome/free-solid-svg-icons';
import { Calendar } from '../../components/calendar/calendar';
import { Bar, CategoryBars } from '../../components/category-bars/category-bars';
import { ExampleBar } from '../../components/example-bar/example-bar';
import { PeriodBar } from '../../components/period-bar/period-bar';
import { TransactionGroups } from '../../components/transaction-groups/transaction-groups';
import { ScrollHint } from '../../directives/scroll-hint';
import { Swipe, slideIn } from '../../directives/swipe';
import { Clock } from '../../services/clock';
import { capitalize, dayOf, formatDate, monthAndYear, weeksOf } from '../../services/dates';
import { Draft } from '../../services/draft';
import { byDay } from '../../services/groups';
import { Ledger } from '../../services/ledger';
import { euro } from '../../services/money';
import { Screen } from '../../services/screen';
import { Sheets } from '../../services/sheets';
import { balanceName, breakdown, newestFirst, total } from '../../services/totals';
import { View } from '../../services/view';

// Maand: inkomsten, uitgaven en wat er over is, de kalender, en de uitgaven per week of per categorie
@Component({
  selector: 'app-month',
  imports: [Calendar, CategoryBars, ExampleBar, FaIconComponent, PeriodBar, ScrollHint, Swipe, TransactionGroups],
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
      @if (screen.isDesktop()) {
        <section class="kader glas weekvak" aria-label="Uitgaven per week">
          <div class="kopje"><h2>Uitgaven per week</h2></div>
          <div class="rol balken" appScrollHint #panel>
            <app-category-bars [bars]="weekBars()" (chosen)="openWeek($event)" />
          </div>
        </section>
        <section class="kader glas categorievak" aria-label="Uitgaven per categorie">
          <div class="kopje"><h2>Uitgaven per categorie</h2></div>
          <div class="rol balken" appScrollHint #panel>
            <app-category-bars [bars]="categoryBars()" (chosen)="openCategory($event)" />
            @if (!shares().length) {
              <p class="noot">{{ ledger.isReady() ? 'Nog geen uitgaven in ' + name() + '.' : 'Laden' }}</p>
            }
          </div>
        </section>
        <section class="kader glas lijstvak" aria-label="Verrichtingen">
          <div class="kopje"><h2>Verrichtingen</h2></div>
          <div class="rol" appScrollHint #panel>
            <app-transaction-groups [groups]="groups()" (chosen)="draft.open($event.category.typeCode, $event)" />
            @if (!list().length) {
              <p class="noot">{{ ledger.isReady() ? 'Nog niets in ' + name() + '.' : 'Laden' }}</p>
            }
          </div>
        </section>
      } @else {
        <section class="kader glas weekvak" aria-label="Uitgaven van de maand">
          <div class="kopje">
            <h2>Uitgaven per</h2>
            <div class="wissel smal" role="group" aria-label="Indeling" [attr.data-stand]="perCategory() ? 1 : 0">
              <button type="button" [attr.aria-pressed]="!perCategory()" (click)="choose(false)">Week</button>
              <button type="button" [attr.aria-pressed]="perCategory()" (click)="choose(true)">Categorie</button>
            </div>
          </div>
          <div class="rol balken" appScrollHint #panel>
            <app-category-bars [bars]="perCategory() ? categoryBars() : weekBars()" (chosen)="perCategory() ? openCategory($event) : openWeek($event)" />
            @if (!shares().length) {
              <p class="noot">{{ ledger.isReady() ? 'Nog geen uitgaven in ' + name() + '.' : 'Laden' }}</p>
            }
          </div>
        </section>
      }
    </div>
    <app-example-bar />
  `,
})
export class Month {
  ledger = inject(Ledger);
  sheets = inject(Sheets);
  draft = inject(Draft);
  screen = inject(Screen);
  private clock = inject(Clock);
  private view = inject(View);
  private grid = viewChild.required<ElementRef<HTMLElement>>('grid');
  private panels = viewChildren<ElementRef<HTMLElement>>('panel');

  faChevronLeft = faChevronLeft;
  faChevronRight = faChevronRight;

  euro = euro;

  month = this.view.month;
  period = computed(() => ({ month: this.month(), wholeYear: false }));
  name = computed(() => monthAndYear(this.month()));
  title = computed(() => capitalize(this.name()));
  list = computed(() => this.ledger.occurrencesOf(this.month()));
  income = computed(() => total(this.list(), 'income'));
  expense = computed(() => total(this.list(), 'expense'));
  left = computed(() => this.income() - this.expense());
  leftName = computed(() => balanceName(this.left(), this.month() < this.clock.month()));
  // De 3 bedragen zijn altijd even groot: het langste bepaalt de maat
  longest = computed(() => Math.max(...[this.income(), this.expense(), this.left()].map((cents) => euro(cents).length)));

  // De uitgaven als balken, per week of per categorie
  perCategory = signal(false);
  shares = computed(() => breakdown(this.list()));
  categoryBars = computed<Bar[]>(() => this.shares().map((share) => ({ name: share.name, cents: share.cents, isNow: false })));
  weekBars = computed<Bar[]>(() => {
    if (!this.ledger.isReady()) {
      return [];
    }
    const today = this.clock.today();
    const short = formatDate(this.month() + '-01', { month: 'short' }).replace('.', '');
    return weeksOf(this.month()).map(({ from, to }) => ({
      name: `${from === to ? '' : dayOf(from) + ' tot '}${dayOf(to)} ${short}`, cents: total(this.sheets.weekExpenses(from, to), 'expense'), isNow: today >= from && today <= to,
    }));
  });
  // Op een computer is er ook plaats voor alle verrichtingen van de maand
  groups = computed(() => byDay(newestFirst(this.list()), this.clock.today(), { category: true, rhythm: true }));

  choose(perCategory: boolean) {
    this.perCategory.set(perCategory);
    this.toTop();
  }

  move(count: number) {
    this.view.move(count);
    this.toTop();
    slideIn(this.grid().nativeElement, count);
    this.panels().forEach((panel) => slideIn(panel.nativeElement, count));
  }

  private toTop() {
    this.panels().forEach((panel) => (panel.nativeElement.scrollTop = 0));
  }

  openCategory(index: number) {
    this.sheets.openCategory(this.shares()[index].category!, this.period());
  }

  openWeek(index: number) {
    this.sheets.openWeek(this.month(), index);
  }
}
