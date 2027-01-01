import { Component, computed, inject } from '@angular/core';
import { Modal } from '../../directives/modal';
import { ScrollHint } from '../../directives/scroll-hint';
import { TypeCode } from '../../models/category';
import { Occurrence } from '../../models/transaction';
import { Dialogs } from '../../services/dialogs';
import { Draft } from '../../services/draft';
import { Fixed } from '../../services/fixed';
import { Ledger } from '../../services/ledger';
import { euro } from '../../services/money';

// Hoe het heet bij geen of meer, en bij 1
const NAMES: Record<TypeCode, { many: string; one: string }> = {
  income: { many: 'vaste inkomsten', one: 'vast inkomen' },
  expense: { many: 'vaste uitgaven', one: 'vaste uitgave' },
};

// De vaste bedragen: alles wat elke week of elke maand terugkomt, met wat het deze maand samen is
@Component({
  selector: 'app-fixed-dialog',
  imports: [Modal, ScrollHint],
  template: `
    <dialog class="venster blad" aria-labelledby="fixed-title" [appModal]="isOpen()" (closed)="dialogs.close()">
      <div class="venster-kop"><span class="vak"><i class="fa-solid fa-repeat"></i></span><div class="tekst"><h2 id="fixed-title" tabindex="-1">Vaste bedragen</h2><small>{{ fixed.list().length ? 'Tik op een bedrag om te wijzigen' : 'Komen elke week of elke maand terug' }}</small></div><button type="button" class="rond sluit" aria-label="Sluiten" (click)="dialogs.close()"><i class="fa-solid fa-xmark"></i></button></div>
      <div class="vastkop">
        <div class="wissel" role="group" aria-label="Soort" [attr.data-stand]="isExpense() ? 1 : 0"><button type="button" [attr.aria-pressed]="!isExpense()" (click)="fixed.type.set('income')">Inkomsten</button><button type="button" [attr.aria-pressed]="isExpense()" (click)="fixed.type.set('expense')">Uitgaven</button></div>
        <div class="donker vastsom" role="status"><span><b>Samen in {{ fixed.monthName() }}</b><small>{{ count() }}</small></span><strong>{{ total() }}</strong></div>
      </div>
      <div class="blad-lijst vastlijst" appScrollHint>
        @for (item of fixed.list(); track item.key) {
          <button type="button" class="regel" (click)="enter(item.next)">
            <span class="vak" [class.in]="!isExpense()"><i class="fa-solid" [class]="'fa-' + item.next.category.icon"></i></span>
            <span><b>{{ item.title }}</b><small>{{ item.rhythm }}</small></span>
            <span class="geld" [class.in]="!isExpense()">{{ item.amount }}@if (item.note) { <small>{{ item.note }}</small> }</span>
          </button>
        } @empty { <p>Nog geen {{ names().many }}.</p> }
      </div>
      <div class="row g-2 venster-voet"><div class="col"><button type="button" class="knop" [class]="isExpense() ? 'wijn' : 'framboos'" [disabled]="!ledger.isReady()" (click)="enter(null)"><i class="fa-solid fa-plus"></i>{{ isExpense() ? 'Vaste uitgave' : 'Vaste inkomsten' }} toevoegen</button></div></div>
    </dialog>
  `,
})
export class FixedDialog {
  protected readonly dialogs = inject(Dialogs);
  protected readonly fixed = inject(Fixed);
  protected readonly ledger = inject(Ledger);
  private readonly draft = inject(Draft);

  protected readonly isOpen = computed(() => this.dialogs.open() === 'fixed');
  protected readonly isExpense = computed(() => this.fixed.type() === 'expense');
  protected readonly names = computed(() => NAMES[this.fixed.type()]);
  protected readonly total = computed(() => euro(this.fixed.total()));
  protected readonly count = computed(() => {
    const count = this.fixed.list().length;
    return `${count} ${count === 1 ? this.names().one : this.names().many}`;
  });

  // Het formulier openen. Daarna komt deze pop-up terug.
  protected enter(occurrence: Occurrence | null) {
    this.dialogs.park();
    this.draft.open(this.fixed.type(), occurrence, { rhythm: 'month' });
  }
}
