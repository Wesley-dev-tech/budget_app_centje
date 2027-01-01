import { Component, computed, inject } from '@angular/core';
import { READY } from '../../ready';
import { Account } from '../../services/account';
import { Clock } from '../../services/clock';
import { formatDate } from '../../services/dates';
import { Dialogs } from '../../services/dialogs';
import { Notices } from '../../services/notices';
import { View } from '../../services/view';
import { Face } from '../face/face';
import { Logo } from '../logo/logo';

// De header, altijd vast bovenaan: logo, naam en begroeting, met rechts de pdf en het profiel
@Component({
  selector: 'header[appHeader]',
  imports: [Face, Logo],
  host: { class: 'kop' },
  template: `
    <div class="merk"><app-logo />
      <div class="merknaam"><strong>Centje</strong><small><span class="groetnaam">{{ greeting() }}</span><span class="groetdag">{{ day() }}</span></small></div>
    </div>
    <div class="kopacties glas">
      <button type="button" aria-label="Bewaren als pdf" (click)="openPdf()"><span class="gezicht"><i class="fa-solid fa-file-arrow-down"></i></span></button>
      <button type="button" aria-label="Naar je instellingen" (click)="view.go('instellingen')"><app-face [photo]="account.avatar()" /></button>
    </div>
  `,
})
export class AppHeader {
  protected readonly account = inject(Account);
  private readonly dialogs = inject(Dialogs);
  protected readonly view = inject(View);
  private readonly notices = inject(Notices);
  private readonly clock = inject(Clock);
  protected readonly greeting = computed(() => (this.account.current() ? `Dag ${this.account.name()}` : 'Dag'));
  protected readonly day = computed(() => `, ${formatDate(this.clock.today(), { weekday: 'short', day: 'numeric', month: 'long' }).replace('.', '')}`);

  protected openPdf() {
    if (READY.pdf) this.dialogs.open.set('pdf'); else this.notices.soon('Bewaren als pdf');
  }
}
