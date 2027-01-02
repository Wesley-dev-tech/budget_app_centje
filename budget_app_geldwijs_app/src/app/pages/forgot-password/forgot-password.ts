import { Component, inject, signal } from '@angular/core';
import { form, FormField, maxLength } from '@angular/forms/signals';
import { Field } from '../../components/field/field';
import { LoginFrame } from '../../components/login-frame/login-frame';
import { PasswordStrength } from '../../components/password-strength/password-strength';
import { DEMO_CODE } from '../../platform/platform';
import { Account } from '../../services/account';
import { messageOf } from '../../services/api';
import { emailAddress, filled, firstError, newPassword } from '../../services/form-errors';
import { Lock } from '../../services/lock';
import { LoginDraft } from '../../services/login-draft';

// Het wachtwoord vergeten: een nieuw kiezen met de herstelcode. Dit scherm opent vanuit Aanmelden en vanuit Instellingen.
@Component({
  selector: 'app-forgot-password',
  imports: [Field, FormField, LoginFrame, PasswordStrength],
  template: `
    <app-login-frame title="Wachtwoord vergeten" [text]="text" (submit)="save($event)">
      <div class="stapvelden">
        <label appField icon="envelope" label="E-mailadres" type="email" autocomplete="username" [formField]="forgotForm.email"></label>
        <label appField icon="life-ring" label="Je herstelcode" capitals="characters" [formField]="forgotForm.code"></label>
        <label appField icon="key" label="Nieuw wachtwoord" type="password" autocomplete="new-password" [formField]="forgotForm.password"></label>
      </div>
      <app-password-strength [password]="forgotModel().password" [known]="[forgotModel().email]" />
      <div class="slotknoppen">
        <button type="button" class="knop licht" (click)="back()">Terug</button>
        <button type="submit" class="knop framboos" [disabled]="sending()">Bewaren</button>
      </div>
    </app-login-frame>
  `
})
export class ForgotPassword {
  private account = inject(Account);
  private draft = inject(LoginDraft);
  private lock = inject(Lock);

  text = DEMO_CODE ? `In de demo is de code ${DEMO_CODE}` : 'Kies een nieuw met je herstelcode';

  forgotModel = signal({ email: this.draft.email(), code: '', password: '' });

  forgotForm = form(this.forgotModel, (field) => {
    emailAddress(field.email);
    maxLength(field.email, 80);
    filled(field.code, 'Vul je herstelcode in');
    maxLength(field.code, 20);
    newPassword(field.password);
    maxLength(field.password, 72);
  });

  sending = signal(false);   // true zolang we op de server wachten

  async save(event: Event) {
    event.preventDefault();

    if (this.forgotForm().invalid()) {
      this.lock.message.set(firstError(this.forgotForm));
      return;
    }

    const { email, code, password } = this.forgotModel();
    this.sending.set(true);
    this.lock.message.set('');

    try {
      const { recoveryCode } = await this.account.resetPassword(email.trim().toLowerCase(), code, password);
      await this.lock.showRecoveryCode(recoveryCode);
    } catch (error) {
      this.lock.message.set(messageOf(error));
    }

    this.sending.set(false);
  }

  // Vanuit Instellingen is de app al open: dan terug naar het venster Wachtwoord
  back() {
    this.lock.go(this.lock.unlocked() ? '/instellingen/wachtwoord' : '/login');
  }
}
