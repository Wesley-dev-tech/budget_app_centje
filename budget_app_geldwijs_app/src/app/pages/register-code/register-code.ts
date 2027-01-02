import { Component, inject, signal } from '@angular/core';
import { applyWhen, form, FormField, maxLength, validate } from '@angular/forms/signals';
import { Field } from '../../components/field/field';
import { LoginFrame } from '../../components/login-frame/login-frame';
import { LoginHero } from '../../components/login-hero/login-hero';
import { PasswordStrength } from '../../components/password-strength/password-strength';
import { DEMO_CODE } from '../../platform/platform';
import { Account } from '../../services/account';
import { messageOf } from '../../services/api';
import { firstError, newPassword } from '../../services/form-errors';
import { Lock } from '../../services/lock';
import { LoginDraft } from '../../services/login-draft';

// Een account maken, stap 2: de code die je van de beheerder kreeg.
// Was de app intussen afgesloten, dan is het wachtwoord weg en vragen we het hier opnieuw.
@Component({
  selector: 'app-register-code',
  imports: [Field, FormField, LoginFrame, LoginHero, PasswordStrength],
  template: `
    <app-login-frame title="Je code" text="Die kreeg je van de beheerder" (submit)="register($event)">
      @if (!asksPassword) {
        <app-login-hero icon="ticket" title="Vul je code in" [lines]="lines" />
      }
      <div class="stapvelden">
        <label appField icon="ticket" label="Je code" [numeric]="true" [formField]="codeForm.code"></label>
        @if (asksPassword) {
          <label appField icon="key" label="Wachtwoord" type="password" autocomplete="new-password" [formField]="codeForm.password"></label>
        }
      </div>
      @if (asksPassword) {
        <app-password-strength [password]="codeModel().password" [known]="[draft.name(), draft.email()]" />
      }
      <div class="slotknoppen">
        <button type="button" class="knop licht" [disabled]="sending()" (click)="back()">Terug</button>
        <button type="submit" class="knop framboos" [disabled]="sending()">Bevestigen</button>
      </div>
    </app-login-frame>
  `
})
export class RegisterCode {
  private account = inject(Account);
  private lock = inject(Lock);
  draft = inject(LoginDraft);

  asksPassword = this.draft.password() === '';
  lines = DEMO_CODE ? [`In de demo is dat ${DEMO_CODE}`] : ['Nog geen code gekregen?', 'Vraag ze aan de beheerder'];

  codeModel = signal({ code: '', password: '' });

  codeForm = form(this.codeModel, (field) => {
    validate(field.code, ({ value }) => (this.digits(value()).length < 6 ? { kind: 'code', message: 'Vul je code in' } : null));
    maxLength(field.code, 9);
    applyWhen(field, () => this.asksPassword, (field) => newPassword(field.password));
    maxLength(field.password, 72);
  });

  sending = signal(false);   // true zolang we op de server wachten

  // De code mag ook met een spatie of een streepje ingevuld worden
  private digits(text: string) {
    return text.replace(/\D/g, '');
  }

  async register(event: Event) {
    event.preventDefault();

    if (this.codeForm().invalid()) {
      this.lock.message.set(firstError(this.codeForm));
      return;
    }

    const { code, password } = this.codeModel();
    this.sending.set(true);
    this.lock.message.set('');

    try {
      const { recoveryCode } = await this.account.register(this.draft.email(), this.digits(code), this.draft.name(), password || this.draft.password());
      this.draft.forgetPending();
      await this.lock.showRecoveryCode(recoveryCode);
    } catch (error) {
      // Het wachtwoord is geweigerd: terug naar het scherm waar je een ander kiest
      if (/wachtwoord/i.test(messageOf(error))) {
        await this.lock.go('/registreren');
      }
      this.lock.message.set(messageOf(error));
    }

    this.sending.set(false);
  }

  back() {
    this.draft.forgetPending();
    this.lock.go('/registreren');
  }
}
