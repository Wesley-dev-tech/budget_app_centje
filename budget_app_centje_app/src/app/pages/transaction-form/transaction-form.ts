import { Component, ElementRef, afterNextRender, computed, inject, input, signal, viewChild } from '@angular/core';
import { ScrollHint, scrollToChosen } from '../../directives/scroll-hint';
import { TypeCode } from '../../models/category';
import { Change } from '../../models/change';
import { FrequencyCode, Recurrence, Transaction } from '../../models/transaction';
import { DatePicker } from '../../components/date-picker/date-picker';
import { Changes } from '../../services/changes';
import { capitalize, dayOf, formatDate, monthName, monthOf } from '../../services/dates';
import { Draft } from '../../services/draft';
import { Ledger } from '../../services/ledger';
import { euro, parseAmount, plain } from '../../services/money';
import { Notices } from '../../services/notices';
import { Scope, changeSeries, newTransaction } from '../../services/series';
import { View } from '../../services/view';

type Values = Omit<Transaction, 'id' | 'createdAt'>;

// Inkomsten of uitgaven toevoegen of wijzigen: het bedrag, de categorie, en daaronder de details
@Component({
  selector: 'app-transaction-form',
  imports: [DatePicker, ScrollHint],
  host: { style: 'display:contents' },
  template: `
    <form class="scherm drieluik" novalidate (submit)="save($event)">
      <section class="kader glas">
        <div class="titelrij"><button type="button" class="pijl" aria-label="Terug" (click)="back()"><i class="fa-solid fa-chevron-left"></i></button><h1>{{ name() }} {{ draft.editing() ? 'wijzigen' : 'toevoegen' }}</h1></div>
        <div class="bedrag"><span aria-hidden="true">€</span><input inputmode="decimal" enterkeyhint="done" autocomplete="off" placeholder="0,00" aria-label="Bedrag" aria-describedby="amount-error" [value]="draft.amount()" (input)="draft.amount.set($any($event.target).value); amountError.set('')" (blur)="tidyAmount()" (keydown.enter)="finish($event)"><button type="button" class="klaar" aria-label="Bedrag bevestigen"><i class="fa-solid fa-check"></i></button></div>
        <div class="fout" id="amount-error" role="alert">{{ amountError() }}</div>
      </section>
      <section class="kader glas smal">
        <fieldset class="keuzevak" aria-label="Categorie" [attr.data-rijen]="rows()"><div class="keuzes" appScrollHint #choices>
          @for (category of categories(); track category.id) {
            <input type="radio" class="btn-check" name="category" [id]="'category-' + category.id" [checked]="category.id === draft.categoryId()" (change)="draft.categoryId.set(category.id); categoryError.set('')"><label class="tegel" [attr.for]="'category-' + category.id"><i class="fa-solid" [class]="'fa-' + category.icon"></i><span>{{ category.name }}</span></label>
          }
          <button type="button" class="tegel nieuw" (click)="newCategory()"><i class="fa-solid fa-plus"></i><span>Nieuwe</span></button>
          @for (empty of fillers(); track $index) { <span class="tegel leeg"></span> }
        </div></fieldset>
        <div class="fout" role="alert">{{ categoryError() }}</div>
      </section>
      <section class="kader glas velden">
        <label class="veldrij"><i class="fa-solid fa-pen"></i><input maxlength="60" autocomplete="off" enterkeyhint="done" placeholder="Omschrijving" aria-label="Omschrijving" [value]="draft.description()" (input)="draft.description.set($any($event.target).value)" (keydown.enter)="finish($event)"></label>
        <app-date-picker [(date)]="draft.date" />
        <div class="veldrij" role="group" aria-label="Herhalen"><i class="fa-solid fa-repeat"></i><span>Herhalen</span><div class="ritme">
          @for (option of rhythms; track option.label) {
            <input type="radio" class="btn-check" name="rhythm" [id]="'rhythm-' + option.label" [checked]="option.value === draft.rhythm()" (change)="draft.rhythm.set(option.value)"><label [attr.for]="'rhythm-' + option.label">{{ option.label }}</label>
          }
        </div></div>
        @if (scopes().length) {
          <fieldset aria-label="Wijzigen of verwijderen voor"><div class="bereik">
            @for (option of scopes(); track option.value) {
              <input type="radio" class="btn-check" name="scope" [id]="'scope-' + option.value" [checked]="option.value === draft.scope()" (change)="draft.scope.set(option.value)"><label class="tegel" [attr.for]="'scope-' + option.value">{{ option.label }}</label>
            }
          </div></fieldset>
        }
        <div class="row g-2">
          @if (draft.editing()) { <div class="col-6"><button type="button" class="knop licht" [disabled]="!ledger.isReady()" (click)="remove()"><i class="fa-solid fa-trash-can"></i>Verwijderen</button></div> }
          <div class="col"><button type="submit" class="knop framboos" [disabled]="!ledger.isReady()"><i class="fa-solid fa-check"></i>Bewaren</button></div>
        </div>
      </section>
    </form>
  `,
})
export class TransactionForm {
  readonly type = input.required<TypeCode>();   // uit de route: /inkomsten of /uitgaven
  protected readonly ledger = inject(Ledger);
  protected readonly draft = inject(Draft);
  private readonly changes = inject(Changes);
  private readonly notices = inject(Notices);
  private readonly view = inject(View);
  private readonly choices = viewChild.required<ElementRef<HTMLElement>>('choices');

  protected readonly amountError = signal('');
  protected readonly categoryError = signal('');
  protected readonly name = computed(() => (this.draft.type() === 'income' ? 'Inkomsten' : 'Uitgaven'));
  protected readonly rhythms: { value: FrequencyCode | null; label: string }[] = [{ value: null, label: 'Nooit' }, { value: 'week', label: 'Week' }, { value: 'month', label: 'Maand' }];

  // Een verwijderde categorie blijft kiesbaar bij wat er al mee bewaard is
  protected readonly categories = computed(() => {
    const list = this.ledger.categoriesOf(this.draft.type());
    const used = this.draft.editing()?.category;
    return used?.id && !list.some((c) => c.id === used.id) ? [...list, used] : list;
  });
  // Zo hoog blijft het kader, de rest scrolt. De lege vakjes vullen de laatste rij aan.
  protected readonly rows = computed(() => (this.draft.editing()?.recurrence ? 2 : 3));
  protected readonly fillers = computed(() => {
    const count = this.categories().length + 1;
    return Array(Math.max(this.rows() * 3, Math.ceil(count / 3) * 3) - count).fill(0);
  });

  // Waarvoor geldt de wijziging? Enkel bij iets dat terugkomt.
  protected readonly scopes = computed<{ value: Scope; label: string }[]>(() => {
    const occurrence = this.draft.editing();
    if (!occurrence?.recurrence) return [];
    const weekly = occurrence.recurrence.frequencyCode === 'week';
    const when = weekly ? formatDate(occurrence.date, { day: 'numeric', month: 'short' }).replace('.', '') : monthName(occurrence.date);
    const one = { value: 'one' as const, label: 'Alleen ' + when };
    if (!this.draft.isLater()) return [one, { value: 'all', label: 'Vanaf ' + when }];
    return [one, { value: 'from', label: 'Vanaf ' + when }, { value: 'all', label: 'Alles' }];
  });

  constructor() {
    afterNextRender(() => scrollToChosen(this.choices().nativeElement));
  }

  // Rechtstreeks op deze pagina beland, bv. met de terugknop: dan begint er een leeg formulier
  ngOnInit() {
    if (this.draft.type() !== this.type()) this.draft.fill(this.type());
  }

  protected tidyAmount() {
    const cents = parseAmount(this.draft.amount());
    if (cents) this.draft.amount.set(plain(cents));
  }

  // De toets Gereed sluit het toetsenbord en bewaart nog niet
  protected finish(event: Event) {
    event.preventDefault();
    (event.target as HTMLElement).blur();
  }

  protected newCategory() {
    this.draft.categoryFrom = 'form';
    this.view.go('categorie');
  }

  protected back() {
    this.view.go(this.draft.returnTo);
    this.draft.fill(this.type());
  }

  protected save(event: Event) {
    event.preventDefault();
    if (!this.ledger.isReady()) return;
    (document.activeElement as HTMLElement | null)?.blur();
    const amountCents = parseAmount(this.draft.amount());
    const categoryId = this.draft.categoryId();
    this.amountError.set(amountCents ? '' : 'Vul een bedrag in, bijvoorbeeld 12,50');
    this.categoryError.set(categoryId ? '' : 'Kies een categorie');
    if (!amountCents || !categoryId) return;
    const date = this.draft.date();
    const values: Values = { categoryId, amountCents, description: this.draft.description().trim(), date, recurrence: this.recurrence() };
    const series = !!this.draft.editing()?.recurrence;
    const title = this.draft.editing() ? 'Wijziging bewaard' : `${this.name()} toegevoegd`;
    // Vanuit Maand: daarna staat de maand van dit bedrag er
    if (this.draft.returnTo === 'maand' && !(series && this.draft.scope() === 'all')) this.view.chosenMonth.set(monthOf(date));
    this.complete(values, title, values);
  }

  protected remove() {
    this.complete(null, `${this.name()} verwijderd`, this.draft.editing()!);
  }

  // Dag 31 blijft dag 31, ook als je een keer wijzigt die op de 28ste viel
  private recurrence(): Recurrence | null {
    const frequencyCode = this.draft.rhythm();
    if (!frequencyCode) return null;
    const old = this.draft.editing();
    const date = this.draft.date();
    const dayOfMonth = old?.recurrence?.dayOfMonth && old.date === date ? old.recurrence.dayOfMonth : dayOf(date);
    return { frequencyCode, dayOfMonth: frequencyCode === 'month' ? dayOfMonth : null, endDate: null };
  }

  private complete(next: Values | null, title: string, shown: Values) {
    const occurrence = this.draft.editing();
    const old = occurrence && this.ledger.transaction(occurrence.id);
    const scope = this.draft.scope();
    this.back();
    if (occurrence && !old) return this.notices.error('Niet gevonden', 'Dit bedrag bestaat niet meer.');
    let changes: Change[];
    if (!occurrence || !old) {
      const created = newTransaction(next!);
      changes = [{ kind: 'transaction', id: created.id, from: null, to: created }];
    } else if (old.recurrence) {
      changes = changeSeries(occurrence, old, next, scope);
    } else {
      changes = [{ kind: 'transaction', id: old.id, from: old, to: next && { ...next, id: old.id, createdAt: old.createdAt } }];
    }
    this.changes.perform(changes, title, this.summary(shown));
  }

  private summary({ amountCents, categoryId, date, recurrence }: Values): [string, string][] {
    return [
      ['Bedrag', euro(amountCents)],
      ['Categorie', this.ledger.category(categoryId)?.name ?? 'Andere'],
      ['Datum', capitalize(formatDate(date, { weekday: 'short', day: 'numeric', month: 'short', year: 'numeric' }).replaceAll('.', ''))],
      ['Herhalen', !recurrence ? 'Nooit' : recurrence.frequencyCode === 'week' ? 'Elke week' : 'Elke maand'],
    ];
  }
}
