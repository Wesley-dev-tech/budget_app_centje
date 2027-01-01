import { Component, ElementRef, computed, effect, inject, linkedSignal, signal, untracked, viewChild } from '@angular/core';
import { Modal } from '../../directives/modal';
import { Swipe, slideIn } from '../../directives/swipe';
import { saveFile } from '../../platform/platform';
import { Account } from '../../services/account';
import { Clock } from '../../services/clock';
import { addMonths, capitalize, monthName } from '../../services/dates';
import { Dialogs } from '../../services/dialogs';
import { euro } from '../../services/money';
import { Notices } from '../../services/notices';
import { balanceName, total } from '../../services/totals';
import { View } from '../../services/view';
import type { toPdf } from '../../pdf/file';
import type { drawOverview } from '../../pdf/overview';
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
          <small>Bladzijde {{ page() + 1 }} van {{ pages().length || 1 }}</small>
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
      <div class="row g-2 venster-voet"><div class="col"><button type="button" class="knop framboos" [disabled]="!list().length || !pages().length" (click)="save()"><i class="fa-solid fa-file-arrow-down"></i>Pdf bewaren</button></div></div>
    </dialog>
  `,
})
export class PdfDialog {
  protected readonly dialogs = inject(Dialogs);
  private readonly view = inject(View);
  private readonly account = inject(Account);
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
  private readonly chosen = computed(() => (this.wholeYear() ? this.year() : this.month()));
  private readonly name = computed(() => this.view.nameOf(this.period()));
  protected readonly list = computed(() => this.view.occurrences(this.period()));
  protected readonly income = computed(() => total(this.list(), 'income'));
  protected readonly expense = computed(() => total(this.list(), 'expense'));
  protected readonly balanceName = computed(() => balanceName(this.income() - this.expense(), this.chosen() < this.clock.today().slice(0, this.chosen().length)));
  protected readonly error = signal('');

  // Het document wordt enkel getekend als de pop-up open staat. De code en de lettertypes worden dan pas opgehaald.
  private readonly pdf = signal<{ drawOverview: typeof drawOverview; toPdf: typeof toPdf } | null>(null);
  protected readonly pages = computed(() => {
    const pdf = this.pdf();
    if (!this.isOpen() || !pdf) return [];
    return pdf.drawOverview({ period: this.chosen(), name: this.account.name(), list: this.list(), today: this.clock.today() });
  });
  protected readonly page = linkedSignal({ source: this.pages, computation: () => 0 });   // welke bladzijde je ziet

  constructor() {
    // Begint altijd bij de maand die je bekijkt
    effect(() => {
      if (!this.isOpen()) return;
      this.month.set(untracked(this.view.month));
      this.choose(false);
      this.load();
    });
  }

  private async load() {
    if (untracked(this.pdf)) return;
    try {
      const [overview, file] = await Promise.all([import('../../pdf/overview'), import('../../pdf/file')]);
      this.pdf.set({ drawOverview: overview.drawOverview, toPdf: file.toPdf });
    } catch {
      this.error.set('De pdf kon niet geladen worden');
    }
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
    const pdf = this.pdf();
    const pages = this.pages();
    if (!pdf || !pages.length) return;
    try {
      const result = await saveFile(pdf.toPdf(pages, 'Centje ' + name), `Centje ${name}.pdf`);
      if (result === 'cancelled') return;
      const count = pages.length;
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
