import { Component, inject, signal } from '@angular/core';
import { Router } from '@angular/router';
import { form, FormField, maxLength, required } from '@angular/forms/signals';
import { Modal } from '../../directives/modal';
import { Account } from '../../services/account';
import { messageOf } from '../../services/api';
import { firstError, newPassword } from '../../services/form-errors';
import { Lock } from '../../services/lock';
import { LoginDraft } from '../../services/login-draft';
import { Notices } from '../../services/notices';
import { Field } from '../field/field';
import { PasswordStrength } from '../password-strength/password-strength';

// Het venster om het wachtwoord te wijzigen, met eronder hoe sterk het nieuwe is.
// Daarna moeten andere toestellen zich opnieuw aanmelden, en is er een nieuwe herstelcode.
@Component({
  selector: 'app-password-dialog',
  imports: [Field, FormField, Modal, PasswordStrength],
  template: `
    <dialog class="venster" aria-labelledby="password-title" [appModal]="notices.current() === null" (closed)="close()">
      <div class="venster-kop">
        <span class="vak"><i class="fa-solid fa-key"></i></span>
        <div class="tekst">
          <h2 id="password-title" tabindex="-1">Wachtwoord</h2>
          <small role="status" [class.mis]="errorMessage()">{{ errorMessage() || 'Kies een nieuw' }}</small>
        </div>
        <button type="button" class="rond sluit" aria-label="Sluiten" (click)="close()"><i class="fa-solid fa-xmark"></i></button>
      </div>
      <form class="stapvorm" novalidate (submit)="save($event)" (input)="errorMessage.set('')">
        <div class="stapvelden">
          <label appField icon="lock" label="Huidig wachtwoord" type="password" autocomplete="current-password" [formField]="passwordForm.currentPassword"></label>
          <label appField icon="key" label="Nieuw wachtwoord" type="password" autocomplete="new-password" [formField]="passwordForm.newPassword"></label>
        </div>
        <app-password-strength [password]="passwordModel().newPassword" [known]="[account.name(), account.current()?.email ?? '']" />
        <div class="row g-2 venster-voet">
          <div class="col"><button type="button" class="knop licht" (click)="forgot()">Vergeten?</button></div>
          <div class="col"><button type="submit" class="knop framboos" [disabled]="sending()"><i class="fa-solid fa-check"></i>Bewaren</button></div>
        </div>
      </form>
    </dialog>
  `
})
export class PasswordDialog {
  private router = inject(Router);
  private lock = inject(Lock);
  private draft = inject(LoginDraft);
  account = inject(Account);
  notices = inject(Notices);

  passwordModel = signal({ currentPassword: '', newPassword: '' });

  passwordForm = form(this.passwordModel, (field) => {
    required(field.currentPassword, { message: 'Vul je huidige wachtwoord in' });
    maxLength(field.currentPassword, 72);
    newPassword(field.newPassword);
    maxLength(field.newPassword, 72);
  });

  errorMessage = signal('');
  sending = signal(false);   // true zolang we op de server wachten

  close() {
    this.router.navigate(['/instellingen']);
  }

  // Het huidige wachtwoord vergeten: een nieuw kiezen met de herstelcode
  forgot() {
    this.draft.email.set(this.account.current()?.email ?? '');
    this.lock.go('/wachtwoord-vergeten');
  }

  async save(event: Event) {
    event.preventDefault();

    if (this.passwordForm().invalid()) {
      this.errorMessage.set(firstError(this.passwordForm));
      return;
    }

    const { currentPassword, newPassword } = this.passwordModel();
    this.sending.set(true);
    this.errorMessage.set('');

    try {
      const { recoveryCode } = await this.account.changePassword(currentPassword, newPassword);
      await this.lock.showRecoveryCode(recoveryCode);
    } catch (error) {
      this.errorMessage.set(messageOf(error));
    }

    this.sending.set(false);
  }
}
