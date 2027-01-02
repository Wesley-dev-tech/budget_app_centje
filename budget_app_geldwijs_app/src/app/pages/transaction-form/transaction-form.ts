import { Component, OnInit, computed, inject, input, signal } from '@angular/core';
import { Router } from '@angular/router';
import { FormField } from '@angular/forms/signals';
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
  imports: [CategoryStrip, ChoiceDialog, DescriptionDialog, FormField, MonthCalendar, YearMonths],
  host: { style: 'display:contents' },
  template: `
    <form class="scherm invoer" novalidate (submit)="save($event)">
      <div class="maandbalk glas">
        <button type="button" aria-label="Terug" (click)="back()"><span class="gezicht"><i class="fa-solid fa-chevron-left"></i></span></button>
        <h1>{{ name() }} {{ draft.editing() ? 'wijzigen' : 'toevoegen' }}</h1>
      </div>
      <label class="donker bedragtegel">
        <small id="amount-error" aria-live="polite" [class.mis]="amountError()">{{ amountError() || 'Bedrag' }}</small>
        <span class="bedragveld">
          <span aria-hidden="true">€</span>
          <input inputmode="decimal" enterkeyhint="done" autocomplete="off" placeholder="0,00" aria-label="Bedrag" aria-describedby="amount-error"
                 [formField]="draft.draftForm.amount" (input)="amountError.set('')" (blur)="tidyAmount()" (keydown.enter)="finish($event)" />
          <button type="button" class="klaar" aria-label="Bedrag bevestigen"><i class="fa-solid fa-check"></i></button>
        </span>
      </label>
      <app-category-strip [categories]="categories()" [chosen]="draft.model().categoryId" [error]="categoryError()" (picked)="chooseCategory($event)" (created)="newCategory()" />
      <section class="kader glas datumkader" role="group" aria-label="Datum">
        <app-month-calendar [date]="draft.model().date" (picked)="draft.change({ date: $event })" />
      </section>
      <div class="detailtegels">
        <button type="button" class="glas detailtegel" (click)="openRhythm()">
          <i class="fa-solid fa-repeat"></i><small>Herhalen</small><b>{{ rhythmText() }}</b>
        </button>
        <button type="button" class="glas detailtegel" (click)="dialog.set('description')">
          <i class="fa-solid fa-pen"></i><small>Omschrijving</small><b [class.leeg]="!draft.model().description">{{ draft.model().description || 'Geen' }}</b>
        </button>
      </div>
      <div class="knoppen">
        @if (draft.editing()) {
          <button type="button" class="knop licht" [disabled]="!ledger.isReady()" (click)="remove()"><i class="fa-solid fa-trash-can"></i>Verwijderen</button>
        }
        <button type="submit" class="knop framboos" [disabled]="!ledger.isReady()"><i class="fa-solid fa-check"></i>Bewaren</button>
      </div>
    </form>

    <app-description-dialog [open]="dialog() === 'description'" [text]="draft.model().description" (saved)="saveDescription($event)" (closed)="dialog.set(null)" />

    <!-- Hoe vaak komt het terug? De kalender toont meteen op welke dagen -->
    <app-choice-dialog icon="repeat" title="Herhalen" subtitle="Hoe vaak komt dit bedrag terug?" [open]="dialog() === 'rhythm'"
                       [choices]="rhythms" [(chosen)]="rhythm" (confirmed)="saveRhythm()" (closed)="dialog.set(null)">
      <app-month-calendar [date]="draft.model().date" [marked]="repeated()" [readOnly]="true" />
    </app-choice-dialog>

    <!-- Bij iets dat terugkomt: waarvoor geldt de wijziging? -->
    <app-choice-dialog [icon]="next() ? 'pen' : 'trash-can'" [title]="name() + (next() ? ' wijzigen' : ' verwijderen')" [subtitle]="scopeQuestion()"
                       [button]="next() ? 'Bewaren' : 'Verwijderen'" [buttonIcon]="next() ? 'check' : 'trash-can'" [open]="dialog() === 'scope'"
                       [choices]="scopes()" [(chosen)]="scope" (confirmed)="complete(next(), scope())" (closed)="dialog.set(null)">
      @if (draft.editing(); as occurrence) {
        @if (isWeekly()) {
          <app-month-calendar [date]="occurrence.date" [marked]="affected()" [readOnly]="true" />
        } @else {
          <app-year-months [date]="occurrence.date" [marked]="affected()" />
        }
      }
    </app-choice-dialog>
  `,
})
export class TransactionForm implements OnInit {
  readonly type = input.required<TypeCode>();   // uit de route: maand/inkomsten of maand/uitgaven
  readonly id = input<string>();                 // enkel bij wijzigen: het bedrag en de dag waarop je tikte
  readonly date = input<string>();
  private readonly router = inject(Router);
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

  protected readonly rhythmText = computed(() => RHYTHM[this.draft.model().rhythm ?? 'never']);

  // Dag 31 blijft dag 31, ook als je een keer wijzigt die op de 28ste viel
  private readonly dayOfMonth = computed(() => {
    const old = this.draft.editing();
    const date = this.draft.model().date;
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
    return (month: string) => datesIn(month, this.draft.model().date, rule);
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

  // Is het adres rechtstreeks geopend, bv. met de terugknop, dan is het formulier nog niet ingevuld.
  // Bestaat het bedrag uit het adres niet meer, dan terug naar Maand.
  ngOnInit() {
    const editing = this.draft.editing();
    if (this.draft.type() === this.type() && editing?.id === this.id() && editing?.date === this.date()) {
      return;
    }
    const occurrence = this.id() ? this.ledger.occurrencesOf(monthOf(this.date()!)).find((o) => o.id === this.id() && o.date === this.date()) : null;
    if (occurrence === undefined) {
      this.router.navigate(['/maand']);
      return;
    }
    this.draft.returnTo = '/maand';
    this.draft.fill(this.type(), occurrence);
  }

  protected tidyAmount() {
    const cents = parseAmount(this.draft.model().amount);
    if (cents) {
      this.draft.change({ amount: plain(cents) });
    }
  }

  protected chooseCategory(categoryId: string) {
    this.draft.change({ categoryId: categoryId });
    this.categoryError.set('');
  }

  protected saveDescription(description: string) {
    this.draft.change({ description: description });
    this.dialog.set(null);
  }

  protected saveRhythm() {
    this.draft.change({ rhythm: this.rhythm() });
    this.dialog.set(null);
  }

  // De toets Gereed sluit het toetsenbord en bewaart nog niet
  protected finish(event: Event) {
    event.preventDefault();
    (event.target as HTMLElement).blur();
  }

  protected openRhythm() {
    this.rhythm.set(this.draft.model().rhythm);
    this.dialog.set('rhythm');
  }

  protected newCategory() {
    this.draft.formUrl = this.router.url;
    this.router.navigate(['/maand', this.type() === 'income' ? 'inkomsten' : 'uitgaven', 'categorie']);
  }

  protected back() {
    this.router.navigateByUrl(this.draft.returnTo);
    this.draft.fill(this.type());
  }

  protected save(event: Event) {
    event.preventDefault();
    if (!this.ledger.isReady()) {
      return;
    }
    (document.activeElement as HTMLElement | null)?.blur();

    if (this.draft.draftForm().invalid()) {
      this.amountError.set(this.draft.draftForm.amount().errors()[0]?.message ?? '');
      this.categoryError.set(this.draft.draftForm.categoryId().errors()[0]?.message ?? '');
      return;
    }

    const { amount, categoryId, date, description, rhythm } = this.draft.model();
    this.ask({ categoryId: categoryId!, amountCents: parseAmount(amount)!, description: description, date: date, recurrence: this.recurrence(rhythm) });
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
    if (next && this.draft.returnTo === '/maand' && !(occurrence?.recurrence && scope === 'all')) this.view.chosenMonth.set(monthOf(next.date));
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
