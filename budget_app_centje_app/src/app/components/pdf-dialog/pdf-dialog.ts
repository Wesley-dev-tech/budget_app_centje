import { Component, computed, effect, inject, signal, untracked } from '@angular/core';
import { Modal } from '../../directives/modal';
import { saveFile } from '../../platform/platform';
import { Clock } from '../../services/clock';
import { addMonths, monthsOfYear } from '../../services/dates';
import { Dialogs } from '../../services/dialogs';
import { Ledger } from '../../services/ledger';
import { euro } from '../../services/money';
import { Notices } from '../../services/notices';
import { makePdf } from '../../services/pdf';
import { total } from '../../services/totals';
import { View } from '../../services/view';

// Een maand of een jaar bewaren als pdf
@Component({
  selector: 'app-pdf-dialog',
  imports: [Modal],
  template: `
    <dialog class="venster" aria-labelledby="pdf-title" [appModal]="isOpen()" (closed)="dialogs.close()">
      <div class="venster-kop">
        <span class="vak"><i class="fa-solid fa-file-arrow-down"></i></span><div class="tekst"><h2 id="pdf-title" tabindex="-1">Bewaren als pdf</h2><small>Kies een maand of een jaar</small></div>
        <button type="button" class="rond sluit" aria-label="Sluiten" (click)="dialogs.close()"><i class="fa-solid fa-xmark"></i></button>
      </div>
      <div class="pdf-keuze">
        <div class="wissel" role="group" aria-label="Periode" [attr.data-stand]="wholeYear() ? 1 : 0"><button type="button" [attr.aria-pressed]="!wholeYear()" (click)="choose(false)">Maand</button><button type="button" [attr.aria-pressed]="wholeYear()" (click)="choose(true)">Jaar</button></div>
        <div class="maand"><button type="button" class="pijl" [attr.aria-label]="wholeYear() ? 'Vorig jaar' : 'Vorige maand'" (click)="move(-1)"><i class="fa-solid fa-chevron-left"></i></button><strong aria-live="polite">{{ name() }}</strong><button type="button" class="pijl" [attr.aria-label]="wholeYear() ? 'Volgend jaar' : 'Volgende maand'" (click)="move(1)"><i class="fa-solid fa-chevron-right"></i></button></div>
        <dl class="gegevens"><div><dt>Inkomsten</dt><dd>{{ euro(income()) }}</dd></div><div><dt>Uitgaven</dt><dd>{{ euro(expense()) }}</dd></div><div><dt>{{ income() < expense() ? 'Tekort' : 'Nog over' }}</dt><dd>{{ euro(income() - expense()) }}</dd></div></dl>
        <p class="pdf-uitleg" role="status" [class.mis]="error()">{{ error() || explanation() }}</p>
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
  protected readonly euro = euro;

  protected readonly isOpen = computed(() => this.dialogs.open() === 'pdf');
  protected readonly wholeYear = signal(false);
  private readonly month = signal(this.view.month());
  private readonly period = computed(() => ({ month: this.month(), wholeYear: this.wholeYear() }));
  protected readonly name = computed(() => this.view.nameOf(this.period()));
  protected readonly list = computed(() => this.view.occurrences(this.period()));
  protected readonly income = computed(() => total(this.list(), 'income'));
  protected readonly expense = computed(() => total(this.list(), 'expense'));
  protected readonly explanation = computed(() => {
    const count = this.list().length;
    return count ? `${count} ${count === 1 ? 'verrichting' : 'verrichtingen'} in het document` : 'Hier is nog niets ingevuld';
  });
  protected readonly error = signal('');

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

  protected async save() {
    const list = this.list();
    const name = this.name();
    const file = `Centje ${name}.pdf`;
    const months = this.wholeYear() ? monthsOfYear(this.month().slice(0, 4)).map((key) => ({ key, list: this.ledger.occurrencesOf(key) })) : [];
    try {
      const result = await saveFile(makePdf({ title: name, list, months, today: this.clock.today() }), file);
      if (result === 'cancelled') return;
      this.dialogs.close();
      if (result === 'saved') this.notices.success('De pdf is klaar', [['Document', file], ['Periode', name], ['Verrichtingen', String(list.length)]]);
    } catch {
      this.error.set('De pdf kon niet bewaard worden.');
    }
  }
}
