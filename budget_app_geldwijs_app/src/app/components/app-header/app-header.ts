import { Component, computed, inject } from '@angular/core';
import { Account } from '../../services/account';
import { APP_NAME } from '../../services/brand';
import { Clock } from '../../services/clock';
import { formatDate } from '../../services/dates';
import { Dialogs } from '../../services/dialogs';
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
      <div class="merknaam"><strong>{{ APP_NAME }}</strong><small><span class="groetnaam">{{ greeting() }}</span><span class="groetdag">{{ day() }}</span><span class="groetdag kort">{{ shortDay() }}</span></small></div>
    </div>
    <div class="kopacties glas">
      <button type="button" aria-label="Bewaren als pdf" (click)="dialogs.open.set('pdf')"><span class="gezicht"><i class="fa-solid fa-file-arrow-down"></i></span></button>
      <button type="button" aria-label="Naar je instellingen" (click)="view.go('instellingen')"><app-face [photo]="account.avatar()" /></button>
    </div>
  `,
})
export class AppHeader {
  protected readonly APP_NAME = APP_NAME;
  protected readonly account = inject(Account);
  protected readonly dialogs = inject(Dialogs);
  protected readonly view = inject(View);
  private readonly clock = inject(Clock);
  protected readonly greeting = computed(() => (this.account.current() ? `Dag ${this.account.name()}` : 'Dag'));
  // Op een smalle iPhone staat de maand afgekort, zo blijft alles op 1 regel (styles.css)
  protected readonly day = computed(() => this.dayWith('long'));
  protected readonly shortDay = computed(() => this.dayWith('short'));

  private dayWith(month: 'long' | 'short') {
    return `, ${formatDate(this.clock.today(), { weekday: 'short', day: 'numeric', month, year: 'numeric' }).replaceAll('.', '')}`;
  }
}
