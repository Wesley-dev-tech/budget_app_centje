import { Component, computed, inject, signal } from '@angular/core';
import { form, FormField, maxLength, required } from '@angular/forms/signals';
import { Field } from '../../components/field/field';
import { LoginFrame } from '../../components/login-frame/login-frame';
import { LoginHero } from '../../components/login-hero/login-hero';
import { DEMO } from '../../platform/platform';
import { Account } from '../../services/account';
import { messageOf } from '../../services/api';
import { APP_NAME } from '../../services/brand';
import { emailAddress, firstError } from '../../services/form-errors';
import { Lock } from '../../services/lock';
import { LoginDraft } from '../../services/login-draft';

// Aanmelden met het e-mailadres en het wachtwoord
@Component({
  selector: 'app-login',
  imports: [Field, FormField, LoginFrame, LoginHero],
  template: `
    <app-login-frame title="Aanmelden" text="Met je e-mailadres en wachtwoord" [canGoBack]="true" (back)="back()" (submit)="login($event)">
      <app-login-hero [title]="account.current() ? 'Dag ' + account.name() : APP_NAME" [lines]="lines()"
                      [photo]="account.current() ? account.avatar() : null" />
      <div class="stapvelden">
        <label appField icon="envelope" label="E-mailadres" type="email" autocomplete="username" [formField]="loginForm.email"></label>
        <label appField icon="key" label="Wachtwoord" type="password" autocomplete="current-password"
               [formField]="loginForm.password"></label>
      </div>
      <div class="slotknoppen">
        <button type="button" class="knop licht" (click)="forgot()">Vergeten?</button>
        <button type="submit" class="knop framboos" [disabled]="sending()">Aanmelden</button>
      </div>
      @if (DEMO && account.current()) {
        <button below type="button" class="slotlink" (click)="lock.enter()">Testversie: verder zonder wachtwoord</button>
      }
    </app-login-frame>
  `
})
export class Login {
  private draft = inject(LoginDraft);
  account = inject(Account);
  lock = inject(Lock);

  APP_NAME = APP_NAME;
  DEMO = DEMO;

  // Waarom het wachtwoord nodig is, bv. na 3 foute pogingen
  lines = computed(() => (this.lock.reason() ? this.lock.reason().split('\n') : ['Welkom terug']));

  loginModel = signal({ email: this.account.current()?.email ?? '', password: '' });

  loginForm = form(this.loginModel, (field) => {
    emailAddress(field.email);
    maxLength(field.email, 80);
    required(field.password, { message: 'Vul je wachtwoord in' });
    maxLength(field.password, 72);
  });

  sending = signal(false);   // true zolang we op de server wachten

  async login(event: Event) {
    event.preventDefault();

    if (this.loginForm().invalid()) {
      this.lock.message.set(firstError(this.loginForm));
      return;
    }

    const { email, password } = this.loginModel();
    this.sending.set(true);
    this.lock.message.set('');

    try {
      await this.account.login(email.trim().toLowerCase(), password);
      await this.lock.afterLogin();
    } catch (error) {
      this.lock.message.set(messageOf(error));
    }

    this.sending.set(false);
  }

  // Het adres dat je al intypte, staat op het volgende scherm ook ingevuld
  forgot() {
    this.draft.email.set(this.loginModel().email.trim());
    this.lock.go('/wachtwoord-vergeten');
  }

  back() {
    this.lock.go(this.lock.canOpen() ? '/openen' : '/welkom');
  }
}
