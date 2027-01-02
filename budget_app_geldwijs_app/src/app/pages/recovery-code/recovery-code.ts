import { Component, inject, signal } from '@angular/core';
import { LoginFrame } from '../../components/login-frame/login-frame';
import { LoginHero } from '../../components/login-hero/login-hero';
import { messageOf } from '../../services/api';
import { Lock } from '../../services/lock';
import { copyText } from '../../services/share';

// De persoonlijke herstelcode, na een nieuw account of een nieuw wachtwoord. Ze staat hier maar 1 keer.
@Component({
  selector: 'app-recovery-code',
  imports: [LoginFrame, LoginHero],
  template: `
    <app-login-frame title="Je herstelcode" text="Bewaar ze goed">
      <app-login-hero icon="life-ring" [title]="lock.recoveryCode()" [isCode]="true" [lines]="['Hiermee kies je een nieuw wachtwoord,', 'als je het ooit vergeet']" />
      @for (tile of tiles; track tile.title) {
        <div class="keuzerij laag">
          <span class="vak"><i class="fa-solid" [class]="'fa-' + tile.icon"></i></span>
          <span><b>{{ tile.title }}</b><small>{{ tile.text }}</small></span>
        </div>
      }
      <div class="slotknoppen">
        <button type="button" class="knop licht" (click)="copy()">Kopieer</button>
        <button type="button" class="knop framboos" [disabled]="sending()" (click)="saved()">Ik bewaarde ze</button>
      </div>
    </app-login-frame>
  `
})
export class RecoveryCode {
  lock = inject(Lock);

  tiles = [
    { icon: 'eye', title: 'Je ziet ze maar 1 keer', text: 'Bewaar ze bij je wachtwoorden' },
    { icon: 'rotate', title: 'Kwijt?', text: 'Wijzig je wachtwoord voor een nieuwe' }
  ];

  sending = signal(false);   // true zolang we op de server wachten

  async copy() {
    const copied = await copyText(this.lock.recoveryCode());
    this.lock.message.set(copied ? 'Gekopieerd' : 'Kopieren lukt niet, schrijf ze over');
  }

  async saved() {
    this.sending.set(true);
    this.lock.message.set('');

    try {
      await this.lock.afterLogin();
    } catch (error) {
      this.lock.message.set(messageOf(error));
    }

    this.sending.set(false);
  }
}
