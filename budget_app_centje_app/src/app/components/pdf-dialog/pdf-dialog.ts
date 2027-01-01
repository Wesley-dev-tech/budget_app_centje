import { Component, ElementRef, computed, effect, inject, linkedSignal, signal, untracked, viewChild } from '@angular/core';
import { Modal } from '../../directives/modal';
import { Swipe, slideIn } from '../../directives/swipe';
import { saveFile } from '../../platform/platform';
import { Clock } from '../../services/clock';
import { addMonths, capitalize, monthName, monthsOfYear } from '../../services/dates';
import { Dialogs } from '../../services/dialogs';
import { toPdf } from '../../services/drawing';
import { Ledger } from '../../services/ledger';
import { euro } from '../../services/money';
import { Notices } from '../../services/notices';
import { drawOverview } from '../../services/pdf';
import { total } from '../../services/totals';
import { View } from '../../services/view';
import { PdfPage } from '../pdf-page/pdf-page';

// Een maand of een jaar bewaren als pdf. Links staat het document zoals het bewaard wordt, rechts kies je de periode.
@Component({
  selector: 'app-pdf-dialog',
  imports: [Modal, PdfPage, Swipe],
  template: `
    <dialog class="venster" aria-labelledby="pdf-title" [appModal]="isOpen()" (closed)="dialogs.close()">
      <div class="venster-kop">
        <span class="vak"><i class="fa-solid fa-file-arrow-down"></i></span><div class="tekst"><h2 id="pdf-title" tabindex="-1">Bewaren als pdf</h2><small role="status" [class.mis]="error()">{{ error() || (list().length ? 'Zo ziet je document eruit' : 'Hier is nog niets ingevuld') }}</small></div>
        <button type="button" class="rond sluit" aria-label="Sluiten" (click)="dialogs.close()"><i class="fa-solid fa-xmark"></i></button>
      </div>
      <div class="pdfkeuze">
        <button type="button" class="pdfbeeld" aria-label="Volgende bladzijde" [disabled]="pages().length < 2" (click)="turn(1)" (appSwipe)="turn($event)">
          @if (pages()[page()]; as marks) { <app-pdf-page #sheet [marks]="marks" /> }
          <small>Bladzijde {{ page() + 1 }} van {{ pages().length }}</small>
        </button>
        <button type="button" class="detailtegel" [attr.aria-pressed]="!wholeYear()" (click)="choose(false)"><i class="fa-solid fa-calendar-day"></i><b>Maand</b></button>
        <button type="button" class="detailtegel" [attr.aria-pressed]="wholeYear()" (click)="choose(true)"><i class="fa-solid fa-calendar"></i><b>Jaar</b></button>
        <div class="donker periodetegel" (appSwipe)="move($event)">
          <button type="button" [attr.aria-label]="wholeYear() ? 'Vorig jaar' : 'Vorige maand'" (click)="move(-1)"><i class="fa-solid fa-chevron-left"></i></button>
          <span aria-live="polite"><b>{{ wholeYear() ? year() : monthText() }}</b><small>{{ wholeYear() ? 'Heel het jaar' : year() }}</small></span>
          <button type="button" [attr.aria-label]="wholeYear() ? 'Volgend jaar' : 'Volgende maand'" (click)="move(1)"><i class="fa-solid fa-chevron-right"></i></button>
        </div>
        <div class="detailtegel"><i class="fa-solid fa-wallet"></i><small>{{ balanceName() }}</small><b>{{ euro(income() - expense()) }}</b></div>
      </div>
      <div class="row g-2 venster-voet"><div class="col"><button type="button" class="knop framboos" [disabled]="!list().length" (click)="save()"><i class="fa-solid fa-file-arrow-down"></i>Pdf bewaren</button></div></div>
    </dialog>
  `,
})
export class PdfDialog {
  protected readonly dialogs = inject(Dialogs);
  private readonly view = inject(View);
  private readonly ledger = inject(Ledger);
  private readonly clock = inject(Clock);
  private readonly notices = inject(Notices);
  private readonly sheet = viewChild('sheet', { read: ElementRef });
  protected readonly euro = euro;

  protected readonly isOpen = computed(() => this.dialogs.open() === 'pdf');
  protected readonly wholeYear = signal(false);
  private readonly month = signal(this.view.month());
  protected readonly year = computed(() => this.month().slice(0, 4));
  protected readonly monthText = computed(() => capitalize(monthName(this.month())));
  private readonly period = computed(() => ({ month: this.month(), wholeYear: this.wholeYear() }));
  private readonly name = computed(() => this.view.nameOf(this.period()));
  protected readonly list = computed(() => this.view.occurrences(this.period()));
  protected readonly income = computed(() => total(this.list(), 'income'));
  protected readonly expense = computed(() => total(this.list(), 'expense'));
  protected readonly balanceName = computed(() => (this.income() < this.expense() ? 'Tekort' : 'Nog over'));
  protected readonly error = signal('');

  // Het document wordt enkel getekend als de pop-up open staat
  protected readonly pages = computed(() => {
    if (!this.isOpen()) return [];
    const months = this.wholeYear() ? monthsOfYear(this.year()).map((key) => ({ key, list: this.ledger.occurrencesOf(key) })) : [];
    return drawOverview({ title: this.name(), list: this.list(), months, today: this.clock.today() });
  });
  protected readonly page = linkedSignal({ source: this.pages, computation: () => 0 });   // welke bladzijde je ziet

  constructor() {
    // Begint altijd bij de maand die je bekijkt
    effect(() => {
      if (!this.isOpen()) return;
      this.month.set(untracked(this.view.month));
      this.choose(false);
    });
  }

  protected choose(wholeYear: boolean) {
    this.wholeYear.set(wholeYear);
    this.error.set('');
  }

  protected move(count: number) {
    this.month.update((month) => addMonths(month, this.wholeYear() ? count * 12 : count));
    this.error.set('');
  }

  // Na de laatste bladzijde begint het opnieuw
  protected turn(count: number) {
    const pages = this.pages().length;
    if (pages < 2) return;
    this.page.update((page) => (page + count + pages) % pages);
    slideIn(this.sheet()?.nativeElement, count);
  }

  protected async save() {
    const name = this.name();
    try {
      const result = await saveFile(toPdf(this.pages(), 'Centje ' + name), `Centje ${name}.pdf`);
      if (result === 'cancelled') return;
      const count = this.pages().length;
      const tiles = [
        { icon: 'plus', label: 'Inkomsten', value: euro(this.income()) },
        { icon: 'minus', label: 'Uitgaven', value: euro(this.expense()) },
        { icon: 'wallet', label: this.balanceName(), value: euro(this.income() - this.expense()) },
        { icon: 'file-lines', label: 'Document', value: `${count} ${count === 1 ? 'bladzijde' : 'bladzijden'}` },
      ];
      this.dialogs.close();
      if (result === 'saved') this.notices.success('De pdf is klaar', { icon: 'file-pdf', label: 'Overzicht', name, tiles });
    } catch {
      this.error.set('De pdf kon niet bewaard worden');
    }
  }
}
