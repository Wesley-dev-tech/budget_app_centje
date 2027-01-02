import { Component, inject, signal } from '@angular/core';
import { Router, RouterLink } from '@angular/router';
import { form, FormField, maxLength, validate } from '@angular/forms/signals';
import { Account } from '../../services/account';
import { emailAddress, firstError } from '../../services/form-errors';
import { ProfileDraft } from '../../services/profile-draft';
import { Field } from '../field/field';

// De stap E-mailadres. Voor een ander adres is het wachtwoord nodig.
@Component({
  selector: 'app-profile-email',
  imports: [Field, FormField, RouterLink],
  host: { style: 'display: contents' },
  template: `
    <form class="stapvorm" novalidate (submit)="confirm($event)" (input)="draft.errorMessage.set('')">
      <div class="stapvelden">
        <label appField icon="envelope" label="E-mailadres" type="email" autocomplete="email" [formField]="emailForm.email"></label>
        <label appField icon="key" label="Je wachtwoord" type="password" autocomplete="current-password"
               [formField]="emailForm.password"></label>
      </div>
      <div class="stapbeeld"><p>Na het bewaren meld je je aan met je nieuwe adres. Kijk dus goed na of het juist is.</p></div>
      <div class="row g-2 venster-voet">
        <div class="col">
          <button type="button" class="knop licht" routerLink="/instellingen/gegevens" (click)="draft.errorMessage.set('')">Terug</button>
        </div>
        <div class="col"><button type="submit" class="knop framboos">Oké</button></div>
      </div>
    </form>
  `
})
export class ProfileEmail {
  private router = inject(Router);
  private account = inject(Account);
  draft = inject(ProfileDraft);

  emailModel = signal({ email: this.draft.email(), password: this.draft.password() });

  emailForm = form(this.emailModel, (field) => {
    emailAddress(field.email);
    maxLength(field.email, 80);
    validate(field.password, ({ value, valueOf }) => {
      const isNew = this.clean(valueOf(field.email)) !== this.account.current()?.email;
      return isNew && value() === '' ? { kind: 'required', message: 'Vul je wachtwoord in' } : null;
    });
    maxLength(field.password, 72);
  });

  private clean(email: string) {
    return email.trim().toLowerCase();
  }

  // Terug naar het overzicht, met het nieuwe adres
  confirm(event: Event) {
    event.preventDefault();

    if (this.emailForm().invalid()) {
      this.draft.errorMessage.set(firstError(this.emailForm));
      return;
    }

    this.draft.email.set(this.clean(this.emailModel().email));
    this.draft.password.set(this.emailModel().password);
    this.router.navigate(['/instellingen/gegevens']);
  }
}
