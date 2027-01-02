import { Service, computed, effect, inject, signal, untracked } from '@angular/core';
import { Router } from '@angular/router';
import { User } from '../models/user';
import { DEMO } from '../platform/platform';
import { Account } from './account';
import { ApiError, api } from './api';
import { readDevice, removeDevice, writeDevice } from './device';
import { FaceId } from './face-id';
import { Ledger } from './ledger';
import { LoginDraft } from './login-draft';
import { Notices } from './notices';
import { PdfWindow } from './pdf-window';
import { Sheets } from './sheets';
import { Sync } from './sync';
import { View } from './view';

export const PIN_LENGTH = 6;
export const MAX_FAILURES = 3;          // daarna is het wachtwoord nodig
export const AFTER_PASSWORD = 'Hierna kies je een nieuwe pincode';
const LOCK_AFTER = 60 * 1000;           // met automatisch vergrendelen: zo lang buiten de app, dan gaat ze op slot

// Het slot op de app: wie is er, en mag hij binnen? De guards vragen het hier na, de aanmeldschermen zijn gewone pagina's.
@Service()
export class Lock {
  private account = inject(Account);
  private ledger = inject(Ledger);
  private sync = inject(Sync);
  private faceId = inject(FaceId);
  private draft = inject(LoginDraft);
  private sheets = inject(Sheets);
  private notices = inject(Notices);
  private pdfWindow = inject(PdfWindow);
  private view = inject(View);
  private router = inject(Router);

  unlocked = signal(false);
  message = signal('');             // de foutmelding bovenaan een aanmeldscherm
  reason = signal('');              // waarom het wachtwoord nodig is, in de donkere tegel van Aanmelden
  passwordChecked = signal(false);  // het wachtwoord klopte net: enkel dan kies je hoe je de app opent
  recoveryCode = signal('');        // de herstelcode die nu 1 keer te zien is
  returnTo = '/home';               // waar de app verder gaat als ze open is

  hasPin = computed(() => !!this.account.current()?.pin);
  hasFaceId = computed(() => !!this.account.current()?.faceId && this.faceId.available());
  // Mag de app nog open met de pincode of Face ID, of is eerst het wachtwoord nodig?
  canOpen = computed(() => {
    const account = this.account.current();
    return !!account?.signedIn && account.failures < MAX_FAILURES && (this.hasPin() || this.hasFaceId());
  });
  private awaySince = 0;

  constructor() {
    // De aanmelding is verlopen: opnieuw aanmelden met het wachtwoord
    effect(() => {
      if (this.sync.sessionLost()) {
        untracked(() => this.lock());
      }
    });
    document.addEventListener('visibilitychange', () => {
      document.body.classList.toggle('weg', document.hidden && this.unlocked());
      if (document.hidden) {
        this.awaySince = Date.now();
      } else if (this.account.current()?.autoLock && this.unlocked() && this.awaySince && Date.now() - this.awaySince >= LOCK_AFTER) {
        this.lock();
      }
    });
  }

  // Op welke pagina begint wie nog niet binnen is?
  firstPage(): string {
    this.message.set('');
    this.reason.set('');
    if (this.draft.resume()) {
      return '/registreren/code';
    }
    const account = this.account.current();
    if (account === null) {
      return '/welkom';
    }
    if (account.failures >= MAX_FAILURES) {
      this.reason.set(`${MAX_FAILURES} foute pogingen\n${AFTER_PASSWORD}`);
    }
    return this.canOpen() ? '/openen' : '/login';
  }

  // Naar een ander aanmeldscherm, zonder de melding van het vorige
  go(page: string) {
    this.message.set('');
    this.reason.set('');
    return this.router.navigate([page]);
  }

  lock() {
    if (!this.unlocked()) {
      this.goToFirst();
      return;
    }
    this.unlocked.set(false);
    // Bezig met de herstelcode: dat scherm blijft staan, want om ze op te zoeken of te bewaren moet je de app even verlaten
    if (['wachtwoord-vergeten', 'herstelcode'].includes(this.view.page())) {
      this.returnTo = '/instellingen';
      return;
    }
    (document.activeElement as HTMLElement | null)?.blur();
    this.sheets.close();
    this.notices.close();
    this.pdfWindow.close();
    this.returnTo = this.view.withoutWindow();
    this.goToFirst();
  }

  private goToFirst() {
    this.router.navigate([this.firstPage()], { replaceUrl: true });
  }

  // Pincode vergeten: eerst het wachtwoord, daarna een nieuwe pincode kiezen
  forgotPin() {
    this.account.update({ pinForgotten: true });
    this.go('/login');
    this.reason.set(AFTER_PASSWORD);
  }

  // Het wachtwoord klopt. Is er nog geen pincode of Face ID, of is de pincode vergeten, dan kies je die eerst.
  async enter() {
    this.passwordChecked.set(true);
    if (!this.hasPin() && !this.hasFaceId()) {
      await this.go('/beveiligen');
    } else if (this.hasPin() && this.account.current()?.pinForgotten) {
      await this.go('/beveiligen/pincode');
    } else {
      this.unlock();
    }
  }

  unlock() {
    if (this.account.current()?.pinForgotten) {
      this.account.update({ pinForgotten: false });
    }
    this.unlocked.set(true);
    this.passwordChecked.set(false);
    this.recoveryCode.set('');
    this.message.set('');
    this.router.navigateByUrl(this.returnTo, { replaceUrl: true });
    this.returnTo = '/home';
    if (this.account.signedIn()) {
      this.sync.soon();
    }
  }

  // Een nieuwe herstelcode tonen
  async showRecoveryCode(code: string) {
    this.recoveryCode.set(code);
    await this.go('/herstelcode');
  }

  // Net aangemeld: de gegevens van deze gebruiker ophalen en daarna de app openen
  async afterLogin() {
    this.draft.forgetPending();
    const user = await api<User>('/me');
    // Iemand anders, of een nieuw toestel: niets van een vorige gebruiker laten staan, en zeker niets doorsturen
    if (readDevice('user', '') !== user.id) {
      this.ledger.clear();
      this.account.forget();
      writeDevice('user', user.id);
    }
    const wasOpen = this.unlocked();   // vanuit Instellingen was de app al open
    if (wasOpen) {
      this.returnTo = '/instellingen';
    }
    this.account.update({ email: user.email, name: user.name ?? user.email.split('@')[0], signedIn: true, failures: 0 });
    await this.sync.run().catch((error) => {
      if (!(error instanceof ApiError) || error.status !== 0) {
        throw error;
      }
    });
    await this.enter();
    if (wasOpen) {
      this.notices.success('Wachtwoord bewaard', { lines: ['Je nieuwe wachtwoord geldt vanaf nu.'] });
    }
  }

  // Een foute pincode. Na te veel fouten vervalt de aanmelding ook op de server.
  countFailure(): number {
    const failures = (this.account.current()?.failures ?? 0) + 1;
    this.account.update({ failures: failures });
    if (failures >= MAX_FAILURES) {
      this.account.update({ signedIn: false, pinForgotten: true });
      if (!DEMO) {
        this.account.logout().catch(() => {});
      }
      if (this.unlocked()) {
        this.returnTo = this.view.withoutWindow();
        this.unlocked.set(false);
      }
      this.goToFirst();
    }
    return MAX_FAILURES - failures;
  }

  // Afmelden: de gegevens verdwijnen van het toestel, online blijven ze bewaard
  async signOut() {
    await this.sync.run().catch(() => {});   // hieronder kijken we of alles online staat
    if (this.ledger.queue().length) {
      this.notices.error('Afmelden kan nu niet', { lines: ['Niet alles staat al online.', 'Maak verbinding en probeer opnieuw.'] });
      return;
    }
    await this.account.logout().catch((error) => {
      if (!(error instanceof ApiError) || error.status !== 401) {
        throw error;   // 401: de aanmelding was al vervallen
      }
    });
    this.wipe();
  }

  async deleteAccount(confirmKey: string) {
    await this.account.deleteAccount(confirmKey);
    this.wipe();
  }

  private wipe() {
    this.ledger.clear();
    this.account.forget();
    this.draft.clear();
    removeDevice('user', 'synced');
    this.unlocked.set(false);
    this.returnTo = '/home';
    this.goToFirst();
  }
}
