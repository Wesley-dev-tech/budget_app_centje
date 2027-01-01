import { Component, computed, inject } from '@angular/core';
import { ExampleBar } from '../../components/example-bar/example-bar';
import { RingChart } from '../../components/ring-chart/ring-chart';
import { capitalize, monthAndYear, monthName, monthsOfYear } from '../../services/dates';
import { Ledger } from '../../services/ledger';
import { euro, plain } from '../../services/money';
import { Sheets } from '../../services/sheets';
import { Share, threeAndRest, total } from '../../services/totals';
import { View } from '../../services/view';

const SHADES = ['var(--wijn)', 'var(--framboos)', 'var(--roos)', 'var(--wit)'];
const result = (income: number, expense: number) => `${euro(Math.abs(income - expense))} ${income < expense ? 'tekort' : 'over'}`;

// Jaar: twee staven per maand en een cirkel met de verdeling van de uitgaven
@Component({
  selector: 'app-year',
  imports: [ExampleBar, RingChart],
  host: { class: 'scherm overzicht' },
  template: `
    <div class="jaarvak">
      <section class="kader glas" aria-label="Het jaar per maand">
        <div class="jaarkop"><div><h1 aria-live="polite">{{ year() }}</h1><small>{{ income() || expense() ? result(income(), expense()) : 'Nog niets ingevuld' }}</small></div>
          <button type="button" class="rond" aria-label="Vorig jaar" (click)="view.move(-12)"><i class="fa-solid fa-chevron-left"></i></button><button type="button" class="rond" aria-label="Volgend jaar" (click)="view.move(12)"><i class="fa-solid fa-chevron-right"></i></button></div>
        <div class="legende"><button type="button" (click)="sheets.openType('income', period())"><i class="in"></i><span>Inkomsten</span><b>{{ euro(income()) }}</b></button><button type="button" (click)="sheets.openType('expense', period())"><i></i><span>Uitgaven</span><b>{{ euro(expense()) }}</b></button></div>
        <div class="grafiek" role="group" aria-label="Kies een maand">
          @for (month of months(); track month.key) {
            <button type="button" [attr.aria-pressed]="month.key === view.month()" [attr.aria-label]="month.label" (click)="view.chosenMonth.set(month.key)"><span><i class="in" [style.height.%]="height(month.income)"></i><i [style.height.%]="height(month.expense)"></i></span><b>{{ month.letter }}</b></button>
          }
        </div>
        <button type="button" class="maandregel" [attr.aria-label]="'Open ' + monthAndYear(view.month())" (click)="view.go('maand')">
          <span><b>{{ chosen().name }}</b><small>{{ chosen().income || chosen().expense ? result(chosen().income, chosen().expense) : 'niets ingevuld' }}</small></span><span class="geld in">+ {{ plain(chosen().income) }}</span><span class="geld">- {{ plain(chosen().expense) }}</span><i class="fa-solid fa-chevron-right"></i></button>
      </section>
      <section class="kader glas cirkelvak" aria-label="Verdeling van de uitgaven">
        <app-ring-chart [shares]="shares()" [total]="expense()" [shades]="shades" />
        <div class="cirkellijst">
          @for (share of shares(); track $index) {
            <button type="button" (click)="open(share)"><i [style.background]="shades[$index]"></i><span>{{ share.name }}</span><b>{{ share.percent }}</b></button>
          } @empty { <p class="noot">Nog geen uitgaven in {{ year() }}. Kies een maand om iets toe te voegen.</p> }
        </div>
      </section>
    </div>
    <app-example-bar />
  `,
})
export class Year {
  protected readonly sheets = inject(Sheets);
  protected readonly view = inject(View);
  private readonly ledger = inject(Ledger);
  protected readonly euro = euro;
  protected readonly plain = plain;
  protected readonly monthAndYear = monthAndYear;
  protected readonly result = result;
  protected readonly shades = SHADES;

  protected readonly year = computed(() => this.view.month().slice(0, 4));
  protected readonly period = computed(() => ({ month: this.view.month(), wholeYear: true }));
  private readonly list = computed(() => this.ledger.occurrencesOfYear(this.year()));
  protected readonly income = computed(() => total(this.list(), 'income'));
  protected readonly expense = computed(() => total(this.list(), 'expense'));
  protected readonly shares = computed(() => threeAndRest(this.list()));

  protected readonly months = computed(() => monthsOfYear(this.year()).map((key) => {
    const list = this.ledger.occurrencesOf(key);
    const income = total(list, 'income');
    const expense = total(list, 'expense');
    return { key, income, expense, name: capitalize(monthName(key)), letter: monthName(key)[0].toUpperCase(), label: `${monthAndYear(key)}: inkomsten ${euro(income)}, uitgaven ${euro(expense)}` };
  }));
  protected readonly chosen = computed(() => this.months().find((month) => month.key === this.view.month())!);
  private readonly largest = computed(() => Math.max(1, ...this.months().flatMap((month) => [month.income, month.expense])));

  protected height(cents: number) {
    return cents ? Math.max(4, (cents / this.largest()) * 100) : 0;
  }

  protected open(share: Share) {
    if (share.category) this.sheets.openCategory(share.category, this.period()); else this.sheets.openType('expense', this.period());
  }
}
