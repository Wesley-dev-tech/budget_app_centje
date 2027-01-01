import { Component, computed, effect, inject, linkedSignal, signal, viewChild } from '@angular/core';
import { DEMO, DEMO_CODE } from '../../platform/platform';
import { Account } from '../../services/account';
import { messageOf } from '../../services/api';
import { APP_NAME } from '../../services/brand';
import { Dialogs } from '../../services/dialogs';
import { FaceId } from '../../services/face-id';
import { Lock, LockScreen, PIN_LENGTH } from '../../services/lock';
import { Notices } from '../../services/notices';
import { PASSWORD_RULE, isEmail, passwordProblem } from '../../services/rules';
import { makeSecret, matches } from '../../services/secret';
import { Face } from '../face/face';
import { Field } from '../field/field';
import { Logo } from '../logo/logo';
import { PasswordStrength } from '../password-strength/password-strength';
import { PinPad } from '../pin-pad/pin-pad';

interface Head {
  title: string;
  text: string;
  photo?: boolean;
  link?: string;   // de knop onderaan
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
    @if (head(); as head) {
      <div class="slotkop">
        @if (head.photo) { <app-face [photo]="account.avatar()" /> } @else { <div class="slotlogo"><app-logo /></div> }
        <h1>{{ head.title }}</h1><p>{{ head.text }}</p>
      </div>
      <div class="slotvak">
        @if (fields().length) {
          <form class="kader glas slotform" novalidate (submit)="submit($event)" (input)="lock.message.set('')">
            <div class="lijstkader">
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
            <button type="submit" class="knop framboos" [disabled]="busy()">{{ submitLabel() }}</button>
            @if (kind() === 'code') { <button type="button" class="knop licht" [disabled]="busy()" (click)="sendAgain()">Stuur een nieuwe code</button> }
            @if (kind() === 'login' && !account.signedIn()) { <button type="button" class="knop licht" (click)="lock.show({ kind: 'register', email: email().trim(), name: '' })">Account maken</button> }
            @if (kind() === 'login' && demo && account.current()) { <button type="button" class="knop licht" (click)="lock.hasPin() || lock.hasFaceId() ? lock.unlock() : lock.show({ kind: 'choose' })">Verder zonder wachtwoord</button> }
          </form>
        }
        @switch (kind()) {
          @case ('welcome') {
            <div class="kader glas slotform"><button type="button" class="knop framboos" (click)="lock.show({ kind: 'register', email: '', name: '' })">Account maken</button><button type="button" class="knop licht" (click)="lock.show({ kind: 'login', message: '' })">Ik heb al een account</button></div>
          }
          @case ('choose') {
            <div class="kader glas slotform">
              <button type="button" class="keuzekaart" role="checkbox" [attr.aria-checked]="usePin()" (click)="usePin.set(!usePin())"><span class="vak"><i class="fa-solid fa-hashtag"></i></span><span><b>Pincode</b><small>{{ pinLength }} cijfers</small></span><span class="vink"><i class="fa-solid fa-check"></i></span></button>
              <button type="button" class="keuzekaart" role="checkbox" [attr.aria-checked]="useFaceId()" [disabled]="!faceId.available()" (click)="useFaceId.set(!useFaceId())"><span class="vak"><i class="fa-solid fa-face-smile"></i></span><span><b>Face ID</b><small>{{ faceId.available() ? 'Met je gezicht' : 'Kan niet in deze weergave' }}</small></span><span class="vink"><i class="fa-solid fa-check"></i></span></button>
              <button type="button" class="knop framboos" [disabled]="busy() || (!usePin() && !useFaceId())" (click)="confirmChoice()">Verder</button>
            </div>
          }
          @case ('open') {
            @if (lock.hasPin()) {
              <app-pin-pad [check]="checkPin" [left]="lock.hasFaceId() ? 'face' : 'none'" (leftChosen)="openWithFace()" (typed)="lock.message.set('')" />
            } @else { <button type="button" class="knop framboos" (click)="openWithFace()"><i class="fa-solid fa-face-smile"></i>Openen met Face ID</button> }
          }
          @case ('currentPin') { <app-pin-pad [check]="checkPin" left="cancel" (leftChosen)="lock.leave()" (typed)="lock.message.set('')" /> }
          @case ('newPin') { <app-pin-pad [check]="setPin" [left]="lock.unlocked() ? 'cancel' : 'none'" (leftChosen)="lock.leave()" (typed)="lock.message.set('')" /> }
        }
      </div>
      <p class="fout slotfout" role="alert">{{ lock.message() }}</p>
      @if (head.link) { <button type="button" class="slotlink" (click)="follow()">{{ head.link }}</button> }
      <p class="voet">&copy; {{ year }} {{ APP_NAME }} &middot; Designed by Wesley Bogaerts</p>
    }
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

  protected readonly head = computed<Head | null>(() => {
    const screen = this.screen();
    const hello = `Dag ${this.account.name()}`;
    switch (screen?.kind) {
      case undefined: return null;
      case 'loading': return { title: APP_NAME, text: 'Je gegevens worden geladen' };
      case 'welcome': return { title: `Welkom bij ${APP_NAME}`, text: this.inBrowser ? `Zet ${APP_NAME} eerst op je beginscherm via de deelknop van Safari en open de app daar.` : 'Je inkomsten en uitgaven, altijd bij de hand.' };
      case 'register': return { title: 'Account maken', text: PASSWORD_RULE, link: 'Ik heb al een account' };
      case 'login': return { title: this.account.current() ? hello : 'Aanmelden', text: screen.message || 'Met je e-mailadres en wachtwoord', photo: this.account.current() !== null, link: 'Wachtwoord vergeten?' };
      case 'forgot': return { title: 'Nieuw wachtwoord', text: 'We sturen een code naar je e-mailadres. Daarmee kies je een nieuw wachtwoord. Je gegevens blijven bewaard.', link: 'Terug' };
      case 'code': return {
        title: screen.purpose === 'reset' ? 'Nieuw wachtwoord' : 'Bevestig je e-mailadres', link: 'Terug',
        text: (DEMO ? `Hier in de testversie vertrekt er geen mail. De code is ${DEMO_CODE}.` : `We stuurden een code naar ${screen.email}. Kijk ook bij je ongewenste mail.`)
          + (this.fields().includes('newPassword') ? ` ${PASSWORD_RULE}` : ''),
      };
      case 'choose': return { title: hello, text: `Hoe wil je ${APP_NAME} openen? Kies er een of allebei.` };
      case 'open': return { title: hello, photo: true, link: 'Aanmelden met wachtwoord', text: !this.lock.hasPin() ? 'Gebruik Face ID om te openen' : this.lock.hasFaceId() ? 'Geef je pincode in of gebruik Face ID' : 'Geef je pincode in' };
      case 'currentPin': return { title: 'Huidige pincode', text: 'Geef eerst je huidige pincode in' };
      case 'newPin': return screen.first ? { title: 'Nog een keer', text: 'Geef dezelfde pincode in' } : { title: 'Nieuwe pincode', text: `Kies ${PIN_LENGTH} cijfers` };
    }
  });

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
  protected readonly submitLabel = computed(() => ({ register: 'Account maken', login: 'Aanmelden', forgot: 'Stuur een code', code: 'Bevestigen' } as Record<string, string>)[this.kind() ?? ''] ?? '');
  private readonly inBrowser = !DEMO && !matchMedia('(display-mode:standalone)').matches;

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

  // De knop onderaan
  protected follow() {
    const screen = this.screen();
    switch (screen?.kind) {
      case 'register': return this.lock.show({ kind: 'login', message: '' });
      case 'login': return this.lock.show({ kind: 'forgot', email: this.email().trim() });
      case 'open': return this.lock.show({ kind: 'login', message: '' });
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
        return this.lock.message.set('Face ID is niet ingesteld. Probeer opnieuw of kies enkel de pincode.');
      } finally {
        this.busy.set(false);
      }
    }
    if (this.usePin()) this.lock.show({ kind: 'newPin', first: '', message: '' }); else this.lock.unlock();
  }

  protected readonly checkPin = async (pin: string) => {
    if (await matches(pin, this.account.current()?.pin ?? null)) {
      if (this.account.current()?.failures) this.account.update({ failures: 0 });
      if (this.kind() === 'currentPin') this.lock.show({ kind: 'newPin', first: '', message: '' }); else this.lock.unlock();
      return;
    }
    const left = this.lock.countFailure();
    if (left > 0) this.refuse(`Verkeerde pincode, nog ${left} ${left === 1 ? 'poging' : 'pogingen'}`);
  };

  // Twee keer hetzelfde ingeven, daarna is de pincode bewaard
  protected readonly setPin = async (pin: string) => {
    const screen = this.screen();
    if (screen?.kind !== 'newPin') return;
    if (!screen.first) return this.lock.show({ kind: 'newPin', first: pin, message: '' });
    if (pin !== screen.first) {
      this.lock.show({ kind: 'newPin', first: '', message: '' });
      return this.refuse('De pincodes zijn niet gelijk. Begin opnieuw.');
    }
    this.account.update({ pin: await makeSecret(pin), failures: 0 });
    const fromSettings = this.lock.unlocked();
    this.lock.unlock();
    if (fromSettings) this.notices.success('Pincode bewaard', { lines: ['Gebruik voortaan je nieuwe pincode.'] });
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
      if (!silent) this.lock.message.set(this.lock.hasPin() ? 'Face ID is niet gelukt. Gebruik je pincode.' : 'Face ID is niet gelukt. Probeer opnieuw.');
    }
  }
}
