import { Component, computed, effect, inject, signal } from '@angular/core';
import { Modal } from '../../directives/modal';
import { Account } from '../../services/account';
import { messageOf } from '../../services/api';
import { Dialogs } from '../../services/dialogs';
import { Lock } from '../../services/lock';
import { Notices } from '../../services/notices';
import { passwordProblem } from '../../services/rules';
import { Field } from '../field/field';
import { PasswordStrength } from '../password-strength/password-strength';

// Het wachtwoord wijzigen, met eronder hoe sterk het nieuwe is.
// Daarna moeten andere toestellen zich opnieuw aanmelden.
@Component({
  selector: 'app-password-dialog',
  imports: [Field, Modal, PasswordStrength],
  template: `
    <dialog class="venster" aria-labelledby="password-title" [appModal]="isOpen()" (closed)="dialogs.close()">
      <div class="venster-kop"><span class="vak"><i class="fa-solid fa-key"></i></span><div class="tekst"><h2 id="password-title" tabindex="-1">Wachtwoord</h2><small role="status" [class.mis]="error()">{{ error() || 'Kies een nieuw' }}</small></div><button type="button" class="rond sluit" aria-label="Sluiten" (click)="dialogs.close()"><i class="fa-solid fa-xmark"></i></button></div>
      <form class="stapvorm" novalidate (submit)="save($event)" (input)="error.set('')">
        <div class="stapvelden">
          <label appField icon="lock" label="Huidig wachtwoord" type="password" autocomplete="current-password" [max]="72" [(value)]="current"></label>
          <label appField icon="key" label="Nieuw wachtwoord" type="password" autocomplete="new-password" [max]="72" [(value)]="next"></label>
        </div>
        <app-password-strength [password]="next()" [known]="[account.name(), account.current()?.email ?? '']" />
        <div class="row g-2 venster-voet"><div class="col"><button type="button" class="knop licht" (click)="forgot()">Vergeten?</button></div><div class="col"><button type="submit" class="knop framboos" [disabled]="busy()"><i class="fa-solid fa-check"></i>Bewaren</button></div></div>
      </form>
    </dialog>
  `,
})
export class PasswordDialog {
  protected readonly dialogs = inject(Dialogs);
  protected readonly account = inject(Account);
  private readonly lock = inject(Lock);
  private readonly notices = inject(Notices);

  protected readonly isOpen = computed(() => this.dialogs.open() === 'password');
  protected readonly current = signal('');
  protected readonly next = signal('');
  protected readonly error = signal('');
  protected readonly busy = signal(false);

  constructor() {
    // Ook bij het sluiten: een ingetypt wachtwoord blijft nooit staan
    effect(() => {
      this.isOpen();
      this.current.set('');
      this.next.set('');
      this.error.set('');
    });
  }

  protected forgot() {
    this.dialogs.close();
    this.lock.show({ kind: 'forgot', email: this.account.current()?.email ?? '' });
  }

  protected async save(event: Event) {
    event.preventDefault();
    (document.activeElement as HTMLElement | null)?.blur();
    this.error.set(!this.current() ? 'Vul je huidige wachtwoord in' : passwordProblem(this.next()));
    if (this.error() || this.busy()) return;
    this.busy.set(true);
    try {
      await this.account.changePassword(this.current(), this.next());
      this.dialogs.close();
      this.notices.success('Wachtwoord gewijzigd', { lines: ['Je nieuwe wachtwoord geldt vanaf nu.'] });
    } catch (error) {
      this.error.set(messageOf(error));
    } finally {
      this.busy.set(false);
    }
  }
}
