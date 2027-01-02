import { Component, OnInit, computed, inject, input, signal } from '@angular/core';
import { Router } from '@angular/router';
import { FormField } from '@angular/forms/signals';
import { FaIconComponent } from '@fortawesome/angular-fontawesome';
import { faCheck, faChevronLeft, faPen, faRepeat, faTrashCan } from '@fortawesome/free-solid-svg-icons';
import { TypeCode } from '../../models/category';
import { Change } from '../../models/change';
import { Transaction } from '../../models/transaction';
import { CategoryStrip } from '../../components/category-strip/category-strip';
import { DescriptionDialog } from '../../components/description-dialog/description-dialog';
import { MonthCalendar } from '../../components/month-calendar/month-calendar';
import { RHYTHM, RhythmDialog } from '../../components/rhythm-dialog/rhythm-dialog';
import { ScopeDialog } from '../../components/scope-dialog/scope-dialog';
import { Changes } from '../../services/changes';
import { formatDate, monthOf } from '../../services/dates';
import { Draft } from '../../services/draft';
import { Ledger } from '../../services/ledger';
import { euro, parseAmount, plain } from '../../services/money';
import { NoticeText, Notices } from '../../services/notices';
import { Scope, changeSeries, newTransaction } from '../../services/series';
import { View } from '../../services/view';

type Values = Omit<Transaction, 'id' | 'createdAt'>;

// Inkomsten of uitgaven toevoegen of wijzigen: het bedrag, de categorie, de datum, en twee tegels met de details
@Component({
  selector: 'app-transaction-form',
  imports: [CategoryStrip, DescriptionDialog, FaIconComponent, FormField, MonthCalendar, RhythmDialog, ScopeDialog],
  host: { style: 'display:contents' },
  template: `
    <form class="scherm invoer" novalidate (submit)="save($event)">
      <div class="maandbalk glas">
        <button type="button" aria-label="Terug" (click)="back()">
          <span class="gezicht"><fa-icon [icon]="faChevronLeft" /></span>
        </button>
        <h1>{{ name() }} {{ draft.editing() ? 'wijzigen' : 'toevoegen' }}</h1>
      </div>
      <label class="donker bedragtegel">
        <small id="amount-error" aria-live="polite" [class.mis]="amountError()">{{ amountError() || 'Bedrag' }}</small>
        <span class="bedragveld">
          <span aria-hidden="true">€</span>
          <input inputmode="decimal" enterkeyhint="done" autocomplete="off" placeholder="0,00" aria-label="Bedrag"
                 aria-describedby="amount-error" [formField]="draft.draftForm.amount" (input)="amountError.set('')" (blur)="tidyAmount()"
                 (keydown.enter)="finish($event)" />
          <button type="button" class="klaar" aria-label="Bedrag bevestigen"><fa-icon [icon]="faCheck" /></button>
        </span>
      </label>
      <app-category-strip [categories]="categories()" [chosen]="draft.model().categoryId" [error]="categoryError()"
                          (picked)="chooseCategory($event)" (created)="newCategory()" />
      <section class="kader glas datumkader" role="group" aria-label="Datum">
        <app-month-calendar [date]="draft.model().date" (picked)="draft.change({ date: $event })" />
      </section>
      <div class="detailtegels">
        <button type="button" class="glas detailtegel" (click)="dialog.set('rhythm')">
          <fa-icon [icon]="faRepeat" />
          <small>Herhalen</small>
          <b>{{ rhythmText() }}</b>
        </button>
        <button type="button" class="glas detailtegel" (click)="dialog.set('description')">
          <fa-icon [icon]="faPen" />
          <small>Omschrijving</small>
          <b [class.leeg]="!draft.model().description">{{ draft.model().description || 'Geen' }}</b>
        </button>
      </div>
      <div class="knoppen">
        @if (draft.editing()) {
          <button type="button" class="knop licht" [disabled]="!ledger.isReady()" (click)="remove()">
            <fa-icon [icon]="faTrashCan" />
            Verwijderen
          </button>
        }
        <button type="submit" class="knop framboos" [disabled]="!ledger.isReady()">
          <fa-icon [icon]="faCheck" />
          Bewaren
        </button>
      </div>
    </form>

    <app-description-dialog [open]="dialog() === 'description'" [text]="draft.model().description" (saved)="saveDescription($event)"
                            (closed)="dialog.set(null)" />
    <app-rhythm-dialog [open]="dialog() === 'rhythm'" (closed)="dialog.set(null)" />
    <!-- Bij iets dat terugkomt: waarvoor geldt de wijziging? -->
    <app-scope-dialog [open]="dialog() === 'scope'" [name]="name()" [isDelete]="next() === null" (confirmed)="complete(next(), $event)"
                      (closed)="dialog.set(null)" />
  `,
})
export class TransactionForm implements OnInit {
  type = input.required<TypeCode>();   // uit de route: maand/inkomsten of maand/uitgaven
  id = input<string>();                 // enkel bij wijzigen: het bedrag en de dag waarop je tikte
  date = input<string>();
  private router = inject(Router);
  ledger = inject(Ledger);
  draft = inject(Draft);
  private changes = inject(Changes);
  private notices = inject(Notices);
  private view = inject(View);

  faCheck = faCheck;
  faChevronLeft = faChevronLeft;
  faPen = faPen;
  faRepeat = faRepeat;
  faTrashCan = faTrashCan;

  dialog = signal<'description' | 'rhythm' | 'scope' | null>(null);
  next = signal<Values | null>(null);   // wat er bewaard wordt, null = verwijderen
  amountError = signal('');
  categoryError = signal('');
  name = computed(() => (this.draft.type() === 'income' ? 'Inkomsten' : 'Uitgaven'));

  // Een verwijderde categorie blijft kiesbaar bij wat er al mee bewaard is
  categories = computed(() => {
    const list = this.ledger.categoriesOf(this.draft.type());
    const used = this.draft.editing()?.category;
    return used?.id && !list.some((c) => c.id === used.id) ? [...list, used] : list;
  });

  rhythmText = computed(() => RHYTHM[this.draft.model().rhythm ?? 'never']);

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

  tidyAmount() {
    const cents = parseAmount(this.draft.model().amount);
    if (cents) {
      this.draft.change({ amount: plain(cents) });
    }
  }

  chooseCategory(categoryId: string) {
    this.draft.change({ categoryId: categoryId });
    this.categoryError.set('');
  }

  saveDescription(description: string) {
    this.draft.change({ description: description });
    this.dialog.set(null);
  }

  // De toets Gereed sluit het toetsenbord en bewaart nog niet
  finish(event: Event) {
    event.preventDefault();
    (event.target as HTMLElement).blur();
  }

  newCategory() {
    this.draft.formUrl = this.router.url;
    this.router.navigate(['/maand', this.type() === 'income' ? 'inkomsten' : 'uitgaven', 'categorie']);
  }

  back() {
    this.router.navigateByUrl(this.draft.returnTo);
    this.draft.fill(this.type());
  }

  save(event: Event) {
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
    this.ask({ categoryId: categoryId!, amountCents: parseAmount(amount)!, description: description, date: date, recurrence: this.draft.recurrence(rhythm) });
  }

  remove() {
    this.ask(null);
  }

  // Komt dit terug, dan vraagt een pop-up eerst waarvoor het geldt
  private ask(next: Values | null) {
    this.next.set(next);
    if (!this.draft.editing()?.recurrence) {
      this.complete(next, 'all');
      return;
    }
    this.dialog.set('scope');
  }

  complete(next: Values | null, scope: Scope) {
    const occurrence = this.draft.editing();
    const old = occurrence && this.ledger.transaction(occurrence.id);
    const title = !next ? `${this.name()} verwijderd` : occurrence ? 'Wijziging bewaard' : `${this.name()} toegevoegd`;
    // Vanuit Maand: daarna staat de maand van dit bedrag er
    if (next && this.draft.returnTo === '/maand' && !(occurrence?.recurrence && scope === 'all')) {
      this.view.chosenMonth.set(monthOf(next.date));
    }
    this.back();
    if (occurrence && !old) {
      this.notices.error('Niet gevonden', { lines: ['Dit bedrag bestaat niet meer.'] });
      return;
    }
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
