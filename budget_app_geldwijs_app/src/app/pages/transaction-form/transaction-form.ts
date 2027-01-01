import { Component, computed, inject, input, signal } from '@angular/core';
import { TypeCode } from '../../models/category';
import { Change } from '../../models/change';
import { FrequencyCode, Recurrence, Transaction } from '../../models/transaction';
import { CategoryStrip } from '../../components/category-strip/category-strip';
import { Choice, ChoiceDialog } from '../../components/choice-dialog/choice-dialog';
import { DescriptionDialog } from '../../components/description-dialog/description-dialog';
import { MonthCalendar } from '../../components/month-calendar/month-calendar';
import { YearMonths } from '../../components/year-months/year-months';
import { Changes } from '../../services/changes';
import { dayOf, formatDate, monthName, monthOf, shortDate } from '../../services/dates';
import { Draft } from '../../services/draft';
import { Ledger } from '../../services/ledger';
import { euro, parseAmount, plain } from '../../services/money';
import { NoticeText, Notices } from '../../services/notices';
import { Scope, changeSeries, datesIn, newTransaction } from '../../services/series';
import { View } from '../../services/view';

type Values = Omit<Transaction, 'id' | 'createdAt'>;

const RHYTHM = { never: 'Nooit', week: 'Elke week', month: 'Elke maand' };

// Inkomsten of uitgaven toevoegen of wijzigen: het bedrag, de categorie, de datum, en twee tegels met de details
@Component({
  selector: 'app-transaction-form',
  imports: [CategoryStrip, ChoiceDialog, DescriptionDialog, MonthCalendar, YearMonths],
  host: { style: 'display:contents' },
  template: `
    <form class="scherm invoer" novalidate (submit)="save($event)">
      <div class="maandbalk glas"><button type="button" aria-label="Terug" (click)="back()"><span class="gezicht"><i class="fa-solid fa-chevron-left"></i></span></button><h1>{{ name() }} {{ draft.editing() ? 'wijzigen' : 'toevoegen' }}</h1></div>
      <label class="donker bedragtegel"><small id="amount-error" aria-live="polite" [class.mis]="amountError()">{{ amountError() || 'Bedrag' }}</small>
        <span class="bedragveld"><span aria-hidden="true">€</span><input inputmode="decimal" enterkeyhint="done" autocomplete="off" placeholder="0,00" aria-label="Bedrag" aria-describedby="amount-error" [value]="draft.amount()" (input)="draft.amount.set($any($event.target).value); amountError.set('')" (blur)="tidyAmount()" (keydown.enter)="finish($event)"><button type="button" class="klaar" aria-label="Bedrag bevestigen"><i class="fa-solid fa-check"></i></button></span>
      </label>
      <app-category-strip [categories]="categories()" [chosen]="draft.categoryId()" [error]="categoryError()" (picked)="draft.categoryId.set($event); categoryError.set('')" (created)="newCategory()" />
      <section class="kader glas datumkader" role="group" aria-label="Datum"><app-month-calendar [date]="draft.date()" (picked)="draft.date.set($event)" /></section>
      <div class="detailtegels">
        <button type="button" class="glas detailtegel" (click)="openRhythm()"><i class="fa-solid fa-repeat"></i><small>Herhalen</small><b>{{ rhythmText() }}</b></button>
        <button type="button" class="glas detailtegel" (click)="dialog.set('description')"><i class="fa-solid fa-pen"></i><small>Omschrijving</small><b [class.leeg]="!draft.description()">{{ draft.description() || 'Geen' }}</b></button>
      </div>
      <div class="knoppen">
        @if (draft.editing()) { <button type="button" class="knop licht" [disabled]="!ledger.isReady()" (click)="remove()"><i class="fa-solid fa-trash-can"></i>Verwijderen</button> }
        <button type="submit" class="knop framboos" [disabled]="!ledger.isReady()"><i class="fa-solid fa-check"></i>Bewaren</button>
      </div>
    </form>
    <app-description-dialog [open]="dialog() === 'description'" [text]="draft.description()" (saved)="draft.description.set($event); dialog.set(null)" (closed)="dialog.set(null)" />
    <app-choice-dialog icon="repeat" title="Herhalen" subtitle="Hoe vaak komt dit bedrag terug?" [open]="dialog() === 'rhythm'" [choices]="rhythms" [(chosen)]="rhythm" (confirmed)="draft.rhythm.set(rhythm()); dialog.set(null)" (closed)="dialog.set(null)">
      <app-month-calendar [date]="draft.date()" [marked]="repeated()" [readOnly]="true" />
    </app-choice-dialog>
    <app-choice-dialog [icon]="next() ? 'pen' : 'trash-can'" [title]="name() + (next() ? ' wijzigen' : ' verwijderen')" [subtitle]="scopeQuestion()" [button]="next() ? 'Bewaren' : 'Verwijderen'" [buttonIcon]="next() ? 'check' : 'trash-can'" [open]="dialog() === 'scope'" [choices]="scopes()" [(chosen)]="scope" (confirmed)="complete(next(), scope())" (closed)="dialog.set(null)">
      @if (draft.editing(); as occurrence) {
        @if (isWeekly()) { <app-month-calendar [date]="occurrence.date" [marked]="affected()" [readOnly]="true" /> } @else { <app-year-months [date]="occurrence.date" [marked]="affected()" /> }
      }
    </app-choice-dialog>
  `,
})
export class TransactionForm {
  readonly type = input.required<TypeCode>();   // uit de route: /inkomsten of /uitgaven
  protected readonly ledger = inject(Ledger);
  protected readonly draft = inject(Draft);
  private readonly changes = inject(Changes);
  private readonly notices = inject(Notices);
  private readonly view = inject(View);

  protected readonly dialog = signal<'description' | 'rhythm' | 'scope' | null>(null);
  protected readonly next = signal<Values | null>(null);   // wat er bewaard wordt, null = verwijderen
  protected readonly amountError = signal('');
  protected readonly categoryError = signal('');
  protected readonly name = computed(() => (this.draft.type() === 'income' ? 'Inkomsten' : 'Uitgaven'));

  // Een verwijderde categorie blijft kiesbaar bij wat er al mee bewaard is
  protected readonly categories = computed(() => {
    const list = this.ledger.categoriesOf(this.draft.type());
    const used = this.draft.editing()?.category;
    return used?.id && !list.some((c) => c.id === used.id) ? [...list, used] : list;
  });

  protected readonly rhythmText = computed(() => RHYTHM[this.draft.rhythm() ?? 'never']);

  // Dag 31 blijft dag 31, ook als je een keer wijzigt die op de 28ste viel
  private readonly dayOfMonth = computed(() => {
    const old = this.draft.editing();
    const date = this.draft.date();
    return old?.recurrence?.dayOfMonth && old.date === date ? old.recurrence.dayOfMonth : dayOf(date);
  });

  protected readonly rhythms: Choice<FrequencyCode | null>[] = [
    { value: null, icon: 'calendar-day', name: RHYTHM.never },
    { value: 'week', icon: 'calendar-week', name: RHYTHM.week },
    { value: 'month', icon: 'calendar', name: RHYTHM.month },
  ];

  // De keuze in de pop-up, met de dagen waarop het bedrag dan terugkomt
  protected readonly rhythm = signal<FrequencyCode | null>(null);
  protected readonly repeated = computed(() => {
    const rule = this.recurrence(this.rhythm());
    return (month: string) => datesIn(month, this.draft.date(), rule);
  });

  // Waarvoor geldt de wijziging? Enkel bij iets dat terugkomt.
  protected readonly scope = signal<Scope>('one');
  protected readonly isWeekly = computed(() => this.draft.editing()?.recurrence?.frequencyCode === 'week');
  protected readonly scopeQuestion = computed(() => {
    const periods = this.isWeekly() ? 'weken' : 'maanden';
    return this.next() ? `Voor welke ${periods} geldt dit?` : `Welke ${periods} wil je verwijderen?`;
  });
  protected readonly scopes = computed<Choice<Scope>[]>(() => {
    const occurrence = this.draft.editing();
    if (!occurrence?.recurrence) return [];
    const when = this.isWeekly() ? shortDate(occurrence.date, { day: 'numeric', month: 'short' }) : monthName(occurrence.date);
    const one = { value: 'one' as const, icon: 'calendar-day', name: 'Alleen ' + when };
    const later = { icon: 'forward', name: 'Vanaf ' + when };
    if (!this.draft.isLater()) return [one, { ...later, value: 'all' }];
    return [one, { ...later, value: 'from' }, { value: 'all', icon: 'layer-group', name: this.isWeekly() ? 'Alle weken' : 'Alle maanden' }];
  });
  protected readonly affected = computed(() => {
    const occurrence = this.draft.editing()!;
    const scope = this.scope();
    return (month: string) => datesIn(month, occurrence.start, occurrence.recurrence)
      .filter((date) => scope === 'all' || (scope === 'from' ? date >= occurrence.date : date === occurrence.date));
  });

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

  protected openRhythm() {
    this.rhythm.set(this.draft.rhythm());
    this.dialog.set('rhythm');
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
    this.ask({ categoryId, amountCents, description: this.draft.description(), date: this.draft.date(), recurrence: this.recurrence(this.draft.rhythm()) });
  }

  protected remove() {
    this.ask(null);
  }

  // Komt dit terug, dan vraagt een pop-up eerst waarvoor het geldt
  private ask(next: Values | null) {
    this.next.set(next);
    if (!this.draft.editing()?.recurrence) return this.complete(next, 'all');
    this.scope.set('one');
    this.dialog.set('scope');
  }

  private recurrence(frequencyCode: FrequencyCode | null): Recurrence | null {
    return frequencyCode && { frequencyCode, dayOfMonth: frequencyCode === 'month' ? this.dayOfMonth() : null, endDate: null };
  }

  protected complete(next: Values | null, scope: Scope) {
    const occurrence = this.draft.editing();
    const old = occurrence && this.ledger.transaction(occurrence.id);
    const title = !next ? `${this.name()} verwijderd` : occurrence ? 'Wijziging bewaard' : `${this.name()} toegevoegd`;
    // Vanuit Maand: daarna staat de maand van dit bedrag er
    if (next && this.draft.returnTo === 'maand' && !(occurrence?.recurrence && scope === 'all')) this.view.chosenMonth.set(monthOf(next.date));
    this.back();
    if (occurrence && !old) return this.notices.error('Niet gevonden', { lines: ['Dit bedrag bestaat niet meer.'] });
    let changes: Change[];
    if (!occurrence || !old) {
      const created = newTransaction(next!);
      changes = [{ kind: 'transaction', id: created.id, from: null, to: created }];
    } else if (old.recurrence) {
      changes = changeSeries(occurrence, old, next, scope);
    } else {
      changes = [{ kind: 'transaction', id: old.id, from: old, to: next && { ...next, id: old.id, createdAt: old.createdAt } }];
    }
    const text = this.summary(next ?? occurrence!, scope);
    this.changes.perform(changes, title, () => text);
  }

  // Wat er in de melding staat: het bedrag, met eronder de categorie, de omschrijving en de datum
  private summary({ amountCents, categoryId, description, date, recurrence }: Values, scope: Scope): NoticeText {
    const category = this.ledger.category(categoryId)?.name ?? 'Andere';
    const repeats = recurrence && scope !== 'one' ? `, ${RHYTHM[recurrence.frequencyCode].toLowerCase()}` : '';
    const day = formatDate(date, { day: 'numeric', month: 'long', year: 'numeric' });
    return { amount: euro(amountCents), lines: [category + repeats, description, day].filter(Boolean) };
  }
}
