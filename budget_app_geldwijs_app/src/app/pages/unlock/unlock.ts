import { Component, OnDestroy, OnInit, inject, viewChild } from '@angular/core';
import { FaIconComponent } from '@fortawesome/angular-fontawesome';
import { faFaceSmile } from '@fortawesome/free-solid-svg-icons';
import { LoginFrame } from '../../components/login-frame/login-frame';
import { LoginHero } from '../../components/login-hero/login-hero';
import { PinPad } from '../../components/pin-pad/pin-pad';
import { Account } from '../../services/account';
import { FaceId } from '../../services/face-id';
import { Lock } from '../../services/lock';
import { matches } from '../../services/secret';

const LOGO_TIME = 2600;   // zo lang beweegt het logo bij het openen

// De app openen met de pincode of Face ID
@Component({
  selector: 'app-unlock',
  imports: [FaIconComponent, LoginFrame, LoginHero, PinPad],
  template: `
    <app-login-frame [title]="'Dag ' + account.name()" [text]="lock.hasPin() ? 'Geef je pincode in' : 'Gebruik Face ID om te openen'"
                     [showFace]="lock.hasPin()">
      @if (lock.hasPin()) {
        <app-pin-pad [check]="check" [hasFace]="lock.hasFaceId()" (face)="openWithFace()" (typed)="lock.message.set('')" />
        <div class="slotknoppen">
          <button type="button" class="knop licht" (click)="lock.forgotPin()">Pincode vergeten?</button>
        </div>
      } @else {
        <app-login-hero icon="face-smile" title="Face ID" [lines]="['Kijk naar je toestel']" />
        <div class="slotknoppen">
          <button type="button" class="knop licht" (click)="lock.go('/login')">Met wachtwoord</button>
          <button type="button" class="knop framboos" aria-label="Openen met Face ID" (click)="openWithFace()">
            <fa-icon [icon]="faFaceSmile" />
            Face ID
          </button>
        </div>
      }
    </app-login-frame>
  `
})
export class Unlock implements OnInit, OnDestroy {
  private faceId = inject(FaceId);
  account = inject(Account);
  lock = inject(Lock);
  private pad = viewChild(PinPad);

  faFaceSmile = faFaceSmile;

  private timer: ReturnType<typeof setTimeout> | undefined;
  private destroyed = false;   // true: de pagina is weg, een late Face ID opent de app dan niet meer

  // Met Face ID: meteen proberen, na het bewegende logo
  ngOnInit() {
    if (!this.lock.hasFaceId()) {
      return;
    }
    this.timer = setTimeout(() => {
      if (!document.hidden) {
        this.openWithFace(true);
      }
    }, performance.now() < LOGO_TIME ? LOGO_TIME : 300);
  }

  ngOnDestroy() {
    this.destroyed = true;
    clearTimeout(this.timer);
  }

  // Een pijlfunctie als veld: het cijferklavier roept ze op na het laatste cijfer
  check = async (pin: string) => {
    if (await matches(pin, this.account.current()?.pin ?? null)) {
      if (this.account.current()?.failures) {
        this.account.update({ failures: 0 });
      }
      await this.account.keepKey(pin);
      this.lock.unlock();
      return;
    }
    const left = this.lock.countFailure();
    if (left > 0) {
      this.lock.message.set(`Verkeerd, nog ${left} ${left === 1 ? 'poging' : 'pogingen'}`);
      this.pad()?.shake();
    }
  };

  // silent: de app probeerde het zelf, dan komt er geen foutmelding
  async openWithFace(silent = false) {
    const id = this.account.current()?.faceId;
    if (!id) {
      return;
    }
    try {
      await this.faceId.verify(id);
      if (!this.destroyed) {
        this.lock.unlock();
      }
    } catch {
      if (!silent) {
        this.lock.message.set(this.lock.hasPin() ? 'Niet gelukt, gebruik je pincode' : 'Niet gelukt, probeer opnieuw');
      }
    }
  }
}
