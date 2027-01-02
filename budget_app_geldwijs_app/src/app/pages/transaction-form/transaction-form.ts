import { Component, ElementRef, OnInit, afterNextRender, computed, inject, input, signal, viewChild } from '@angular/core';
import { NgTemplateOutlet } from '@angular/common';
import { Router } from '@angular/router';
import { FormField } from '@angular/forms/signals';
import { FaIconComponent } from '@fortawesome/angular-fontawesome';
import { faCheck, faChevronLeft, faMinus, faPen, faPlus, faRepeat, faTrashCan, faXmark } from '@fortawesome/free-solid-svg-icons';
import { TypeCode } from '../../models/category';
import { Change } from '../../models/change';
import { Transaction } from '../../models/transaction';
import { CategoryGrid } from '../../components/category-grid/category-grid';
import { CategoryStrip } from '../../components/category-strip/category-strip';
import { DescriptionDialog } from '../../components/description-dialog/description-dialog';
import { FormBackdrop } from '../../components/form-backdrop/form-backdrop';
import { MonthCalendar } from '../../components/month-calendar/month-calendar';
import { RHYTHM, RHYTHM_CHOICES, RhythmDialog } from '../../components/rhythm-dialog/rhythm-dialog';
import { ScopeDialog } from '../../components/scope-dialog/scope-dialog';
import { Modal } from '../../directives/modal';
import { Changes } from '../../services/changes';
import { capitalize, formatDate, monthOf } from '../../services/dates';
import { Draft, MAX_DESCRIPTION } from '../../services/draft';
import { iconOf } from '../../services/icons';
import { Ledger } from '../../services/ledger';
import { euro, parseAmount, plain } from '../../services/money';
import { NoticeText, Notices } from '../../services/notices';
import { Screen } from '../../services/screen';
import { Scope, changeSeries, newTransaction } from '../../services/series';
import { View } from '../../services/view';

type Values = Omit<Transaction, 'id' | 'createdAt'>;

// Inkomsten of uitgaven toevoegen of wijzigen: het bedrag, de categorie, de datum, en twee tegels met de details
@Component({
  selector: 'app-transaction-form',
  imports: [
    CategoryGrid, CategoryStrip, DescriptionDialog, FaIconComponent, FormBackdrop, FormField, Modal, MonthCalendar, NgTemplateOutlet, RhythmDialog, ScopeDialog
  ],
  host: { style: 'display:contents' },
  template: `
    @if (screen.isDesktop()) {
      <!-- Op een computer is het formulier een venster, met alles op 1 scherm -->
      <app-form-backdrop [url]="draft.returnTo()" />
      <dialog class="venster groot" aria-labelledby="form-title" [appModal]="true" [mustAnswer]="true" (keydown.escape)="back()">
        <div class="venster-kop">
          <span class="vak" [class.in]="type() === 'income'"><fa-icon [icon]="type() === 'income' ? faPlus : faMinus" /></span>
          <div class="tekst">
            <h2 id="form-title" tabindex="-1">{{ name() }} {{ draft.editing() ? 'wijzigen' : 'toevoegen' }}</h2>
            <small>{{ dayText() }}</small>
          </div>
          <button type="button" class="rond sluit" aria-label="Sluiten" (click)="back()"><fa-icon [icon]="faXmark" /></button>
        </div>
        <form class="grootvak" novalidate (submit)="save($event)">
          <div class="formkolom">
            <ng-container [ngTemplateOutlet]="amount" />
            <app-category-grid [categories]="categories()" [chosen]="draft.model().categoryId" [error]="categoryError()"
                               (picked)="chooseCategory($event)" (created)="newCategory()" />
            <h3 id="description-label">Omschrijving</h3>
            <div class="tekstvak">
              <textarea autocomplete="off" placeholder="Klik hier om te typen" aria-labelledby="description-label"
                        [formField]="draft.draftForm.description" (keydown.enter)="$event.preventDefault()"></textarea>
              <small aria-hidden="true">{{ draft.model().description.length }} / {{ MAX_DESCRIPTION }}</small>
            </div>
          </div>
          <div class="formkolom">
            <div class="kalenderkader" role="group" aria-label="Datum">
              <app-month-calendar [date]="draft.model().date" [marked]="repeated()" (picked)="draft.change({ date: $event })" />
            </div>
            <h3 id="rhythm-label">Herhalen</h3>
            <div class="keuzetegels" role="group" aria-labelledby="rhythm-label">
              @for (choice of RHYTHM_CHOICES; track choice.value) {
                <button type="button" class="tegel" [attr.aria-pressed]="choice.value === draft.model().rhythm" (click)="draft.change({ rhythm: choice.value })">
                  <fa-icon [icon]="iconOf(choice.icon)" />
                  <span>{{ choice.name }}</span>
                </button>
              }
            </div>
            <ng-container [ngTemplateOutlet]="buttons" />
          </div>
        </form>
      </dialog>
    } @else {
      <form class="scherm invoer" novalidate (submit)="save($event)">
        <div class="maandbalk glas">
          <button type="button" aria-label="Terug" (click)="back()">
            <span class="gezicht"><fa-icon [icon]="faChevronLeft" /></span>
          </button>
          <h1>{{ name() }} {{ draft.editing() ? 'wijzigen' : 'toevoegen' }}</h1>
        </div>
        <ng-container [ngTemplateOutlet]="amount" />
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
        <ng-container [ngTemplateOutlet]="buttons" />
      </form>
    }

    <ng-template #amount>
      <label class="donker bedragtegel">
        <small id="amount-error" aria-live="polite" [class.mis]="amountError()">{{ amountError() || 'Bedrag' }}</small>
        <span class="bedragveld">
          <span aria-hidden="true">€</span>
          <input #amountInput inputmode="decimal" enterkeyhint="done" autocomplete="off" placeholder="0,00" aria-label="Bedrag"
                 aria-describedby="amount-error" [formField]="draft.draftForm.amount" (input)="amountError.set('')" (blur)="tidyAmount()"
                 (keydown.enter)="finish($event)" />
          <button type="button" class="klaar" aria-label="Bedrag bevestigen"><fa-icon [icon]="faCheck" /></button>
        </span>
      </label>
    </ng-template>

    <ng-template #buttons>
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
    </ng-template>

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
  screen = inject(Screen);
  private amountInput = viewChild<ElementRef<HTMLInputElement>>('amountInput');

  faCheck = faCheck;
  faChevronLeft = faChevronLeft;
  faMinus = faMinus;
  faPen = faPen;
  faPlus = faPlus;
  faRepeat = faRepeat;
  faTrashCan = faTrashCan;
  faXmark = faXmark;
  iconOf = iconOf;

  MAX_DESCRIPTION = MAX_DESCRIPTION;
  RHYTHM_CHOICES = RHYTHM_CHOICES;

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

  // Enkel op een computer: de gekozen dag in de titel, en in de kalender de dagen waarop het bedrag terugkomt
  dayText = computed(() => capitalize(formatDate(this.draft.model().date, { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' })));
  repeated = computed(() => this.draft.datesOf(this.draft.model().rhythm));

  constructor() {
    // Op een computer kan je meteen het bedrag typen. Op de iPhone zou dan het toetsenbord vanzelf openen.
    afterNextRender(() => {
      if (this.screen.isDesktop() && !this.draft.editing()) {
        this.amountInput()?.nativeElement.focus();
      }
    });
  }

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
    this.draft.returnTo.set('/maand');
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
    this.router.navigateByUrl(this.draft.returnTo());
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
    this.ask({ categoryId: categoryId!, amountCents: parseAmount(amount)!, description: description.replace(/\s+/g, ' ').trim(), date: date, recurrence: this.draft.recurrence(rhythm) });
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
    if (next && this.draft.returnTo() === '/maand' && !(occurrence?.recurrence && scope === 'all')) {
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
