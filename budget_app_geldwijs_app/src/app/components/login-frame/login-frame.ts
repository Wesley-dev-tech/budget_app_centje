import { Component, inject, input, output } from '@angular/core';
import { Account } from '../../services/account';
import { APP_NAME } from '../../services/brand';
import { Lock } from '../../services/lock';
import { Face } from '../face/face';
import { Logo } from '../logo/logo';

// Het venster van elk aanmeldscherm: bovenaan het logo met de titel en de melding, daaronder de inhoud van de pagina.
// Het is 1 formulier: een knop van het type submit verstuurt het naar de pagina.
@Component({
  selector: 'app-login-frame',
  imports: [Face, Logo],
  host: { class: 'slot' },
  template: `
    <form class="slotvenster glas" novalidate (input)="lock.message.set('')">
      @if (title()) {
        <div class="venster-kop">
          @if (showFace()) { <app-face [photo]="account.avatar()" /> } @else { <app-logo /> }
          <div class="tekst">
            <h1>{{ title() }}</h1>
            <small class="slotfout" role="status" [class.mis]="lock.message()">{{ lock.message() || text() }}</small>
          </div>
          @if (canGoBack()) {
            <button type="button" class="rond" aria-label="Terug" (click)="back.emit()"><i class="fa-solid fa-arrow-left"></i></button>
          }
        </div>
      }
      <ng-content />
    </form>
    <ng-content select="[below]" />
    <p class="voet">&copy; {{ year }} {{ APP_NAME }} &middot; Designed by Wesley Bogaerts</p>
  `
})
export class LoginFrame {
  title = input('');
  text = input('');
  showFace = input(false);     // de foto van de gebruiker in plaats van het logo
  canGoBack = input(false);    // een pijl rechts bovenaan, als er onderaan geen knop Terug staat
  back = output<void>();

  account = inject(Account);
  lock = inject(Lock);

  APP_NAME = APP_NAME;
  year = new Date().getFullYear();
}
