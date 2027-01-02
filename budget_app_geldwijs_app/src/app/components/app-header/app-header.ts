import { Component, computed, inject } from '@angular/core';
import { RouterLink } from '@angular/router';
import { FaIconComponent } from '@fortawesome/angular-fontawesome';
import { faFileArrowDown } from '@fortawesome/free-solid-svg-icons';
import { Account } from '../../services/account';
import { APP_NAME } from '../../services/brand';
import { Clock } from '../../services/clock';
import { formatDate } from '../../services/dates';
import { PdfWindow } from '../../services/pdf-window';
import { Face } from '../face/face';
import { Logo } from '../logo/logo';

// De header, altijd vast bovenaan: logo, naam en begroeting, met rechts de pdf en het profiel
@Component({
  selector: 'header[appHeader]',
  imports: [FaIconComponent, Face, Logo, RouterLink],
  host: { class: 'kop' },
  template: `
    <div class="merk">
      <app-logo />
      <div class="merknaam">
        <strong>{{ APP_NAME }}</strong>
        <small>
          <span class="groetnaam">{{ greeting() }}</span>
          <span class="groetdag">{{ day() }}</span>
          <span class="groetdag kort">{{ shortDay() }}</span>
        </small>
      </div>
    </div>
    <div class="kopacties glas">
      <button type="button" aria-label="Bewaren als pdf" (click)="pdfWindow.open()">
        <span class="gezicht"><fa-icon [icon]="faFileArrowDown" /></span>
      </button>
      <button type="button" aria-label="Naar je instellingen" routerLink="/instellingen"><app-face [photo]="account.avatar()" /></button>
    </div>
  `,
})
export class AppHeader {
  APP_NAME = APP_NAME;
  account = inject(Account);
  pdfWindow = inject(PdfWindow);
  private clock = inject(Clock);

  faFileArrowDown = faFileArrowDown;

  greeting = computed(() => (this.account.current() ? `Dag ${this.account.name()}` : 'Dag'));
  // Op een smalle iPhone staat de maand afgekort, zo blijft alles op 1 regel (styles.css)
  day = computed(() => this.dayWith('long'));
  shortDay = computed(() => this.dayWith('short'));

  private dayWith(month: 'long' | 'short') {
    return `, ${formatDate(this.clock.today(), { weekday: 'short', day: 'numeric', month: month, year: 'numeric' }).replaceAll('.', '')}`;
  }
}
