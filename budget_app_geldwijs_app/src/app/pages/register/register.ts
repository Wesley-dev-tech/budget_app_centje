import { Component, inject, signal } from '@angular/core';
import { form, FormField, maxLength } from '@angular/forms/signals';
import { Field } from '../../components/field/field';
import { LoginFrame } from '../../components/login-frame/login-frame';
import { PasswordStrength } from '../../components/password-strength/password-strength';
import { emailAddress, filled, firstError, newPassword } from '../../services/form-errors';
import { Lock } from '../../services/lock';
import { LoginDraft } from '../../services/login-draft';

// Een account maken, stap 1: naam, e-mailadres en wachtwoord. Daarna volgt de code van de beheerder.
@Component({
  selector: 'app-register',
  imports: [Field, FormField, LoginFrame, PasswordStrength],
  template: `
    <app-login-frame title="Account maken" text="Daarna vul je je code in" (submit)="next($event)">
      <div class="stapvelden">
        <label appField icon="user" label="Naam" autocomplete="given-name" [formField]="registerForm.name"></label>
        <label appField icon="envelope" label="E-mailadres" type="email" autocomplete="username" [formField]="registerForm.email"></label>
        <label appField icon="key" label="Wachtwoord" type="password" autocomplete="new-password" [formField]="registerForm.password"></label>
      </div>
      <app-password-strength [password]="registerModel().password" [known]="[registerModel().name, registerModel().email]" />
      <div class="slotknoppen">
        <button type="button" class="knop licht" (click)="lock.go('/welkom')">Terug</button>
        <button type="submit" class="knop framboos">Account maken</button>
      </div>
    </app-login-frame>
  `
})
export class Register {
  private draft = inject(LoginDraft);
  lock = inject(Lock);

  // Terug van de code: de naam en het adres staan er nog
  registerModel = signal({ name: this.draft.name(), email: this.draft.email(), password: '' });

  registerForm = form(this.registerModel, (field) => {
    filled(field.name, 'Vul je naam in');
    maxLength(field.name, 30);
    emailAddress(field.email);
    maxLength(field.email, 80);
    newPassword(field.password);
    maxLength(field.password, 72);
  });

  next(event: Event) {
    event.preventDefault();

    if (this.registerForm().invalid()) {
      this.lock.message.set(firstError(this.registerForm));
      return;
    }

    const { name, email, password } = this.registerModel();
    this.draft.save(name.trim(), email.trim().toLowerCase(), password);
    this.lock.go('/registreren/code');
  }
}
