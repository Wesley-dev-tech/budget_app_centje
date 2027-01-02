import { Component, inject, linkedSignal, signal } from '@angular/core';
import { FaIconComponent } from '@fortawesome/angular-fontawesome';
import { faCheck, faFaceSmile, faLock } from '@fortawesome/free-solid-svg-icons';
import { LoginFrame } from '../../components/login-frame/login-frame';
import { LoginHero } from '../../components/login-hero/login-hero';
import { Account } from '../../services/account';
import { APP_NAME } from '../../services/brand';
import { FaceId } from '../../services/face-id';
import { Lock, PIN_LENGTH } from '../../services/lock';

// Hoe wil je de app voortaan openen: met een pincode, met Face ID of met allebei?
@Component({
  selector: 'app-choose-lock',
  imports: [FaIconComponent, LoginFrame, LoginHero],
  template: `
    <app-login-frame [title]="'Dag ' + account.name()" [text]="'Hoe wil je ' + APP_NAME + ' openen?'">
      <app-login-hero icon="lock" title="Kies er een of allebei" [lines]="['Wijzigen kan altijd bij Instellingen']" />
      <button type="button" class="keuzerij" role="checkbox" [attr.aria-checked]="usePin()" (click)="usePin.set(!usePin())">
        <span class="vak"><fa-icon [icon]="faLock" /></span>
        <span>
          <b>Pincode</b>
          <small>{{ PIN_LENGTH }} cijfers</small>
        </span>
        <span class="vink"><fa-icon [icon]="faCheck" /></span>
      </button>
      <button type="button" class="keuzerij" role="checkbox" [attr.aria-checked]="useFaceId()" [disabled]="!faceId.available()"
              (click)="useFaceId.set(!useFaceId())">
        <span class="vak"><fa-icon [icon]="faFaceSmile" /></span>
        <span>
          <b>Face ID</b>
          <small>{{ faceId.available() ? 'Met je gezicht' : 'Kan niet in deze weergave' }}</small>
        </span>
        <span class="vink"><fa-icon [icon]="faCheck" /></span>
      </button>
      <div class="slotknoppen">
        <button type="button" class="knop framboos" [disabled]="sending() || (!usePin() && !useFaceId())" (click)="confirm()">
          Verder
        </button>
      </div>
    </app-login-frame>
  `
})
export class ChooseLock {
  private lock = inject(Lock);
  account = inject(Account);
  faceId = inject(FaceId);

  faCheck = faCheck;
  faFaceSmile = faFaceSmile;
  faLock = faLock;

  APP_NAME = APP_NAME;
  PIN_LENGTH = PIN_LENGTH;

  usePin = signal(true);
  useFaceId = linkedSignal(() => this.faceId.available());
  sending = signal(false);   // true zolang het venster van Face ID open staat

  async confirm() {
    if (this.useFaceId() && !this.account.current()?.faceId) {
      this.sending.set(true);
      try {
        this.account.update({ faceId: await this.faceId.register(this.account.name()) });
      } catch {
        this.lock.message.set('Face ID is niet ingesteld, probeer opnieuw');
        this.sending.set(false);
        return;
      }
      this.sending.set(false);
    }

    if (this.usePin()) {
      this.lock.go('/beveiligen/pincode');
    } else {
      this.lock.unlock();
    }
  }
}
