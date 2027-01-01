import { Component, computed, effect, inject, linkedSignal, signal, viewChild } from '@angular/core';
import { DEMO, DEMO_CODE } from '../../platform/platform';
import { Account } from '../../services/account';
import { messageOf } from '../../services/api';
import { APP_NAME } from '../../services/brand';
import { Dialogs } from '../../services/dialogs';
import { FaceId } from '../../services/face-id';
import { Lock, LockScreen, PIN_LENGTH } from '../../services/lock';
import { Notices } from '../../services/notices';
import { isEmail, passwordProblem } from '../../services/rules';
import { makeSecret, matches } from '../../services/secret';
import { Face } from '../face/face';
import { Field } from '../field/field';
import { Logo } from '../logo/logo';
import { PasswordStrength } from '../password-strength/password-strength';
import { PinPad } from '../pin-pad/pin-pad';

// De tekst bovenaan het venster. Met back staat er rechts een knop om terug te gaan.
interface Head {
  title: string;
  text: string;
  back?: boolean;
}
// De donkere tegel: het logo, de foto of een icoon, met een tekst eronder
interface Hero {
  icon?: string;
  title: string;
  lines: string[];
}
const LOGO_TIME = 2600;   // zo lang beweegt het logo bij het openen
type FieldName = 'name' | 'email' | 'password' | 'newPassword' | 'code';

// Het scherm over de hele app, tot de gebruiker binnen is: account maken, aanmelden, pincode en Face ID.
// Welk scherm er staat, bepaalt services/lock.ts.
@Component({
  selector: 'app-lock-screen',
  imports: [Face, Field, Logo, PasswordStrength, PinPad],
  host: { class: 'slot', '[hidden]': '!lock.visible()' },
  template: `
    @if (kind() === 'loading') {
      <div class="slotlaad"><app-logo /><h1>{{ APP_NAME }}</h1><p>Je gegevens worden geladen</p></div>
    } @else if (head(); as head) {
      <form class="slotvenster glas" novalidate (submit)="submit($event)" (input)="lock.message.set('')">
        @if (kind() !== 'welcome') {
          <div class="venster-kop">
            @if (kind() === 'open' && lock.hasPin()) { <app-face [photo]="account.avatar()" /> } @else { <app-logo /> }
            <div class="tekst"><h1>{{ head.title }}</h1><small class="slotfout" role="status" [class.mis]="lock.message()">{{ lock.message() || head.text }}</small></div>
            @if (head.back) { <button type="button" class="rond" aria-label="Terug" (click)="back()"><i class="fa-solid fa-arrow-left"></i></button> }
          </div>
        }
        @if (hero(); as hero) {
          <div class="donker held">
            @if (hero.icon) { <span class="berichtlogo"><i class="fa-solid" [class]="'fa-' + hero.icon"></i></span> } @else if (kind() !== 'welcome' && account.current()) { <app-face [photo]="account.avatar()" /> } @else { <app-logo /> }
            <b>{{ hero.title }}</b>@for (line of hero.lines; track line) { <small [style.--lengte]="line.length">{{ line }}</small> }
          </div>
        }
        @if (fields().length) {
          <div class="stapvelden">
            @for (field of fields(); track field) {
              @switch (field) {
                @case ('name') { <label appField icon="user" label="Naam" autocomplete="given-name" [max]="30" [(value)]="name"></label> }
                @case ('email') { <label appField icon="envelope" label="E-mailadres" type="email" autocomplete="username" [(value)]="email"></label> }
                @case ('code') { <label appField icon="envelope-open-text" label="Code uit de mail" autocomplete="one-time-code" [max]="8" [numeric]="true" [(value)]="code"></label> }
                @case ('password') { <label appField icon="key" label="Wachtwoord" type="password" autocomplete="current-password" [max]="72" [(value)]="password"></label> }
                @case ('newPassword') { <label appField icon="key" [label]="kind() === 'code' ? 'Nieuw wachtwoord' : 'Wachtwoord'" type="password" autocomplete="new-password" [max]="72" [(value)]="password"></label> }
              }
            }
          </div>
          @if (fields().includes('newPassword')) { <app-password-strength [password]="password()" [known]="[name(), email()]" /> }
        }
        @switch (kind()) {
          @case ('welcome') {
            @for (tile of tiles; track tile.title) { <div class="keuzerij"><span class="vak"><i class="fa-solid" [class]="'fa-' + tile.icon"></i></span><span><b>{{ tile.title }}</b><small>{{ tile.text }}</small></span></div> }
            <div class="slotknoppen"><button type="button" class="knop licht" (click)="lock.show({ kind: 'login', message: '' })">Aanmelden</button><button type="button" class="knop framboos" (click)="lock.show({ kind: 'register', email: '', name: '' })">Account maken</button></div>
          }
          @case ('register') { <div class="slotknoppen"><button type="button" class="knop licht" (click)="back()">Terug</button><button type="submit" class="knop framboos" [disabled]="busy()">Account maken</button></div> }
          @case ('login') { <div class="slotknoppen"><button type="button" class="knop licht" (click)="lock.show({ kind: 'forgot', email: email().trim() })">Vergeten?</button><button type="submit" class="knop framboos" [disabled]="busy()">Aanmelden</button></div> }
          @case ('forgot') { <div class="slotknoppen"><button type="button" class="knop licht" (click)="back()">Terug</button><button type="submit" class="knop framboos" [disabled]="busy()">Stuur een code</button></div> }
          @case ('code') { <div class="slotknoppen"><button type="button" class="knop licht" [disabled]="busy()" (click)="sendAgain()">Nieuwe code</button><button type="submit" class="knop framboos" [disabled]="busy()">Bevestigen</button></div> }
          @case ('choose') {
            <button type="button" class="keuzerij" role="checkbox" [attr.aria-checked]="usePin()" (click)="usePin.set(!usePin())"><span class="vak"><i class="fa-solid fa-lock"></i></span><span><b>Pincode</b><small>{{ pinLength }} cijfers</small></span><span class="vink"><i class="fa-solid fa-check"></i></span></button>
            <button type="button" class="keuzerij" role="checkbox" [attr.aria-checked]="useFaceId()" [disabled]="!faceId.available()" (click)="useFaceId.set(!useFaceId())"><span class="vak"><i class="fa-solid fa-face-smile"></i></span><span><b>Face ID</b><small>{{ faceId.available() ? 'Met je gezicht' : 'Kan niet in deze weergave' }}</small></span><span class="vink"><i class="fa-solid fa-check"></i></span></button>
            <div class="slotknoppen"><button type="button" class="knop framboos" [disabled]="busy() || (!usePin() && !useFaceId())" (click)="confirmChoice()">Verder</button></div>
          }
          @case ('open') {
            @if (lock.hasPin()) {
              <app-pin-pad [check]="checkPin" [hasFace]="lock.hasFaceId()" (face)="openWithFace()" (typed)="lock.message.set('')" />
              <div class="slotknoppen"><button type="button" class="knop licht" (click)="lock.forgotPin()">Pincode vergeten?</button></div>
            } @else {
              <div class="slotknoppen"><button type="button" class="knop licht" (click)="lock.show({ kind: 'login', message: '' })">Met wachtwoord</button><button type="button" class="knop framboos" aria-label="Openen met Face ID" (click)="openWithFace()"><i class="fa-solid fa-face-smile"></i>Face ID</button></div>
            }
          }
          @case ('newPin') {
            <app-pin-pad [check]="setPin" (typed)="lock.message.set('')" />
            <div class="slotknoppen" [style.visibility]="canGoBack() ? null : 'hidden'"><button type="button" class="knop licht" (click)="back()">Terug</button></div>
          }
        }
      </form>
      @if (demo && kind() === 'login' && account.current()) { <button type="button" class="slotlink" (click)="lock.enter()">Testversie: verder zonder wachtwoord</button> }
    }
    <p class="voet">&copy; {{ year }} {{ APP_NAME }} &middot; Designed by Wesley Bogaerts</p>
  `,
})
export class LockScreenView {
  protected readonly lock = inject(Lock);
  protected readonly account = inject(Account);
  protected readonly faceId = inject(FaceId);
  private readonly dialogs = inject(Dialogs);
  private readonly notices = inject(Notices);
  private readonly pad = viewChild(PinPad);
  protected readonly APP_NAME = APP_NAME;
  protected readonly demo = DEMO;
  protected readonly pinLength = PIN_LENGTH;
  protected readonly year = new Date().getFullYear();
  protected readonly busy = signal(false);

  // Een wijziging in de melding mag de velden niet leegmaken: dit volgt enkel het scherm zelf
  private readonly screen = this.lock.screen;
  protected readonly kind = computed(() => this.screen()?.kind);
  private readonly given = <K extends string>(key: K) => {
    const screen = this.screen() as Record<string, string> | null;
    return screen?.[key] ?? '';
  };
  protected readonly name = linkedSignal(() => this.given('name'));
  protected readonly email = linkedSignal(() => this.given('email') || (this.kind() === 'login' ? this.account.current()?.email ?? '' : ''));
  protected readonly password = linkedSignal(() => this.given('password'));
  protected readonly code = linkedSignal(() => (this.screen(), ''));
  protected readonly usePin = signal(true);
  protected readonly useFaceId = linkedSignal(() => this.faceId.available());

  protected readonly isAgain = computed(() => !!this.given('first'));

  protected readonly head = computed<Head | null>(() => {
    const screen = this.screen();
    const hello = `Dag ${this.account.name()}`;
    switch (screen?.kind) {
      case 'welcome': return { title: APP_NAME, text: '' };
      case 'register': return { title: 'Account maken', text: 'Je krijgt een code per mail' };
      case 'login': return { title: 'Aanmelden', text: 'Met je e-mailadres en wachtwoord', back: true };
      case 'forgot': return { title: 'Wachtwoord vergeten', text: 'Kies een nieuw met een code' };
      case 'code': return { title: screen.purpose === 'reset' ? 'Nieuw wachtwoord' : 'Code uit de mail', text: this.hero() ? 'Bevestig je e-mailadres' : DEMO ? `Testversie: de code is ${DEMO_CODE}` : `Verstuurd naar ${screen.email}`, back: true };
      case 'choose': return { title: hello, text: `Hoe wil je ${APP_NAME} openen?` };
      case 'open': return { title: hello, text: this.lock.hasPin() ? 'Geef je pincode in' : 'Gebruik Face ID om te openen' };
      case 'newPin': return this.isAgain() ? { title: 'Nog een keer', text: 'Stap 2 van 2' } : { title: 'Nieuwe pincode', text: 'Stap 1 van 2' };
      default: return null;
    }
  });

  // Bij een vergeten pincode is er geen scherm om naar terug te gaan: er moet een nieuwe komen
  protected readonly canGoBack = computed(() => this.isAgain() || !this.lock.hasPin());

  // De donkere tegel vult de plaats die overblijft. Staat er een nieuw wachtwoord of een pincode, dan is ze niet nodig.
  protected readonly hero = computed<Hero | null>(() => {
    const screen = this.screen();
    switch (screen?.kind) {
      case 'welcome': return { title: APP_NAME, lines: ['Welkom'] };
      case 'login': return { title: this.account.current() ? `Dag ${this.account.name()}` : APP_NAME, lines: screen.message ? screen.message.split('\n') : ['Welkom terug'] };
      case 'forgot': return { icon: 'envelope', title: 'Je krijgt een code per mail', lines: ['Je gegevens blijven bewaard'] };
      case 'code': return this.fields().length > 1 ? null : { icon: 'envelope-open-text', title: 'Kijk in je mail', lines: DEMO ? ['In de testversie vertrekt er geen mail', `De code is ${DEMO_CODE}`] : [screen.email, 'Kijk ook bij je ongewenste mail'] };
      case 'choose': return { icon: 'lock', title: 'Kies er een of allebei', lines: ['Wijzigen kan altijd bij Instellingen'] };
      case 'open': return this.lock.hasPin() ? null : { icon: 'face-smile', title: 'Face ID', lines: ['Kijk naar je toestel'] };
      default: return null;
    }
  });

  // In de browser van een iPhone hoort de app eerst op het beginscherm
  protected readonly tiles = [
    { icon: 'arrow-right-arrow-left', title: 'Inkomsten en uitgaven', text: 'Per maand en per jaar' },
    { icon: 'repeat', title: 'Vaste bedragen', text: 'Komen vanzelf terug' },
    !DEMO && /iPhone|iPad/.test(navigator.userAgent) && !matchMedia('(display-mode:standalone)').matches
      ? { icon: 'arrow-up-from-bracket', title: 'Zet de app op je beginscherm', text: 'Via de deelknop van Safari' }
      : { icon: 'lock', title: 'Alleen voor jou', text: 'Open met pincode of Face ID' },
  ];

  // Welke velden er op dit scherm staan. Na het afsluiten van de app is het wachtwoord weg: dan vragen we het bij de code.
  protected readonly fields = computed<FieldName[]>(() => {
    const screen = this.screen();
    switch (screen?.kind) {
      case 'register': return ['name', 'email', 'newPassword'];
      case 'login': return ['email', 'password'];
      case 'forgot': return ['email'];
      case 'code': return ['code', ...(screen.purpose === 'register' && !screen.name ? ['name' as const] : []), ...(screen.purpose !== 'email' && !screen.password ? ['newPassword' as const] : [])];
      default: return [];
    }
  });

  constructor() {
    // Met Face ID: meteen proberen, na het bewegende logo
    effect((onCleanup) => {
      if (this.kind() !== 'open' || !this.lock.hasFaceId()) return;
      const timer = setTimeout(() => {
        if (!document.hidden) this.openWithFace(true);
      }, performance.now() < LOGO_TIME ? LOGO_TIME : 300);
      onCleanup(() => clearTimeout(timer));
    });
  }

  // ---------- formulieren ----------
  protected submit(event: Event) {
    event.preventDefault();
    (document.activeElement as HTMLElement | null)?.blur();
    const problem = this.problem();
    if (problem) return this.lock.message.set(problem);
    this.run(() => this.send(this.screen()!));
  }

  private problem(): string {
    for (const field of this.fields()) {
      if (field === 'name' && !this.name().trim()) return 'Vul je naam in';
      if (field === 'email' && !isEmail(this.email().trim())) return 'Vul een geldig e-mailadres in';
      if (field === 'code' && this.code().replace(/\D/g, '').length < 6) return 'Vul de code uit de mail in';
      if (field === 'password' && !this.password()) return 'Vul je wachtwoord in';
      if (field === 'newPassword' && passwordProblem(this.password())) return passwordProblem(this.password());
    }
    return '';
  }

  private async send(screen: LockScreen) {
    const email = this.email().trim().toLowerCase();
    const name = this.name().trim();
    const password = this.password();
    const code = this.code().replace(/\D/g, '');
    switch (screen.kind) {
      case 'register':
        await this.account.requestRegistration(email);
        this.lock.remember('register', email, name);
        return this.lock.show({ kind: 'code', purpose: 'register', email, name, password });
      case 'forgot':
        await this.account.requestReset(email);
        this.lock.remember('reset', email, '');
        return this.lock.show({ kind: 'code', purpose: 'reset', email, name: '', password: '' });
      case 'login':
        await this.account.login(email, password);
        return this.lock.afterLogin();
      case 'code':
        if (screen.purpose === 'email') {
          await this.account.confirmEmail(screen.email, code);
          this.lock.leave();
          return this.notices.success('Gegevens bewaard', { lines: ['Meld je voortaan aan met', screen.email] });
        }
        try {
          if (screen.purpose === 'register') await this.account.confirmRegistration(screen.email, code, name, password);
          else await this.account.confirmReset(screen.email, code, password);
        } catch (error) {
          // Het wachtwoord is geweigerd: dan komt het veld erbij om een ander te kiezen
          if (/wachtwoord/i.test(messageOf(error)) && screen.password) {
            this.lock.show({ ...screen, name, password: '' });
            this.code.set(code);
          }
          throw error;
        }
        return this.lock.afterLogin();
    }
  }

  protected sendAgain() {
    const screen = this.screen();
    if (screen?.kind !== 'code') return;
    this.run(async () => {
      if (screen.purpose === 'register') await this.account.requestRegistration(screen.email);
      else if (screen.purpose === 'reset') await this.account.requestReset(screen.email);
      else await this.account.requestEmail(screen.email, screen.password);
      this.lock.message.set('Er is een nieuwe code onderweg');
    });
  }

  private async run(action: () => Promise<unknown>) {
    if (this.busy()) return;
    this.busy.set(true);
    this.lock.message.set('');
    try {
      await action();
    } catch (error) {
      this.lock.message.set(messageOf(error));
    } finally {
      this.busy.set(false);
    }
  }

  // Een scherm terug
  protected back() {
    const screen = this.screen();
    switch (screen?.kind) {
      case 'register': return this.lock.show({ kind: 'welcome' });
      case 'login': return this.lock.canOpen() ? this.lock.show({ kind: 'open' }) : this.lock.show({ kind: 'welcome' });
      case 'newPin': return this.lock.show(screen.first ? { kind: 'newPin', first: '' } : { kind: 'choose' });
      case 'forgot':
        if (!this.lock.unlocked()) return this.lock.show({ kind: 'login', message: '' });
        this.lock.leave();
        return this.dialogs.open.set('password');
      case 'code':
        if (screen.purpose === 'email') {
          if (this.lock.unlocked()) this.dialogs.open.set('profile');
          return this.lock.leave();
        }
        this.lock.forgetPending();
        return screen.purpose === 'register'
          ? this.lock.show({ kind: 'register', email: screen.email, name: screen.name })
          : this.lock.show({ kind: 'forgot', email: screen.email });
    }
  }

  // ---------- pincode en Face ID ----------
  protected async confirmChoice() {
    if (this.useFaceId() && !this.account.current()?.faceId) {
      this.busy.set(true);
      try {
        this.account.update({ faceId: await this.faceId.register(this.account.name()) });
      } catch {
        return this.lock.message.set('Face ID is niet ingesteld, probeer opnieuw');
      } finally {
        this.busy.set(false);
      }
    }
    if (this.usePin()) this.lock.show({ kind: 'newPin', first: '' }); else this.lock.unlock();
  }

  protected readonly checkPin = async (pin: string) => {
    if (await matches(pin, this.account.current()?.pin ?? null)) {
      if (this.account.current()?.failures) this.account.update({ failures: 0 });
      return this.lock.unlock();
    }
    const left = this.lock.countFailure();
    if (left > 0) this.refuse(`Verkeerd, nog ${left} ${left === 1 ? 'poging' : 'pogingen'}`);
  };

  // Twee keer hetzelfde ingeven, daarna is de pincode bewaard
  protected readonly setPin = async (pin: string) => {
    const screen = this.screen();
    if (screen?.kind !== 'newPin') return;
    // Na een vergeten pincode moet het een andere worden
    if (!screen.first && await matches(pin, this.account.current()?.pin ?? null)) return this.refuse('Kies een andere dan je vorige');
    if (!screen.first) return this.lock.show({ kind: 'newPin', first: pin });
    if (pin !== screen.first) {
      this.lock.show({ kind: 'newPin', first: '' });
      return this.refuse('Niet gelijk, kies opnieuw');
    }
    this.account.update({ pin: await makeSecret(pin), failures: 0 });
    this.lock.unlock();
  };

  private refuse(message: string) {
    this.lock.message.set(message);
    this.pad()?.shake();
  }

  protected async openWithFace(silent = false) {
    const id = this.account.current()?.faceId;
    if (!id) return;
    try {
      await this.faceId.verify(id);
      if (this.kind() === 'open') this.lock.unlock();
    } catch {
      if (!silent) this.lock.message.set(this.lock.hasPin() ? 'Niet gelukt, gebruik je pincode' : 'Niet gelukt, probeer opnieuw');
    }
  }
}
