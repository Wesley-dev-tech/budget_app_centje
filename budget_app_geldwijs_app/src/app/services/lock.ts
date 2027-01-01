import { Service, computed, effect, inject, signal, untracked } from '@angular/core';
import { User } from '../models/user';
import { DEMO } from '../platform/platform';
import { Account } from './account';
import { ApiError, api } from './api';
import { Dialogs } from './dialogs';
import { readDevice, removeDevice, writeDevice } from './device';
import { FaceId } from './face-id';
import { Ledger } from './ledger';
import { Notices } from './notices';
import { Sheets } from './sheets';
import { Sync } from './sync';
import { View } from './view';

export const PIN_LENGTH = 6;
export const MAX_FAILURES = 3;          // daarna is het wachtwoord nodig
const AFTER_PASSWORD = 'Hierna kies je een nieuwe pincode';
const LOCK_AFTER = 60 * 1000;           // met automatisch vergrendelen: zo lang buiten de app, dan gaat ze op slot
const PENDING_TIME = 60 * 60 * 1000;    // zo lang werkt een code uit de mail

// Het scherm dat over de app ligt
export type LockScreen =
  | { kind: 'loading' }
  | { kind: 'welcome' }
  | { kind: 'register'; email: string; name: string }
  | { kind: 'code'; purpose: 'register' | 'reset' | 'email'; email: string; name: string; password: string }
  | { kind: 'login'; message: string }
  | { kind: 'forgot'; email: string }
  | { kind: 'choose' }
  | { kind: 'open' }
  | { kind: 'newPin'; first: string };

// Halverwege een account of een nieuw wachtwoord: de app kan afgesloten zijn terwijl je de code in je mail opzocht.
// Het wachtwoord staat hier nooit bij.
interface Pending {
  purpose: 'register' | 'reset';
  email: string;
  name: string;
  time: number;
}

// Het slot op de app: wie is er, en mag hij binnen?
@Service()
export class Lock {
  private readonly account = inject(Account);
  private readonly ledger = inject(Ledger);
  private readonly sync = inject(Sync);
  private readonly faceId = inject(FaceId);
  private readonly sheets = inject(Sheets);
  private readonly notices = inject(Notices);
  private readonly dialogs = inject(Dialogs);
  private readonly view = inject(View);

  readonly unlocked = signal(false);
  readonly screen = signal<LockScreen | null>({ kind: 'loading' });
  readonly message = signal('');
  readonly visible = computed(() => this.screen() !== null);
  readonly hasPin = computed(() => this.account.current()?.pin !== null && this.account.current()?.pin !== undefined);
  readonly hasFaceId = computed(() => !!this.account.current()?.faceId && this.faceId.available());
  // Mag de app nog open met de pincode of Face ID, of is eerst het wachtwoord nodig?
  readonly canOpen = computed(() => {
    const account = this.account.current();
    return !!account?.signedIn && account.failures < MAX_FAILURES && (this.hasPin() || this.hasFaceId());
  });
  private awaySince = 0;

  constructor() {
    // De aanmelding is verlopen: opnieuw aanmelden met het wachtwoord
    effect(() => {
      if (this.sync.sessionLost()) untracked(() => this.lock());
    });
    document.addEventListener('visibilitychange', () => {
      document.body.classList.toggle('weg', document.hidden && this.unlocked());
      if (document.hidden) this.awaySince = Date.now();
      else if (this.account.current()?.autoLock && this.unlocked() && this.awaySince && Date.now() - this.awaySince >= LOCK_AFTER) this.lock();
    });
  }

  show(screen: LockScreen, message = '') {
    this.message.set(message);
    this.screen.set(screen);
  }

  // Welk scherm hoort er nu te staan?
  showFirst() {
    if (this.unlocked()) return;
    const pending = readDevice<Pending | null>('pending', null);
    if (pending && Date.now() - pending.time < PENDING_TIME) return this.show({ kind: 'code', purpose: pending.purpose, email: pending.email, name: pending.name, password: '' });
    const account = this.account.current();
    if (!account) return this.show({ kind: 'welcome' });
    if (account.failures >= MAX_FAILURES) return this.show({ kind: 'login', message: `${MAX_FAILURES} foute pogingen\n${AFTER_PASSWORD}` });
    this.show(this.canOpen() ? { kind: 'open' } : { kind: 'login', message: '' });
  }

  // Terug uit een scherm dat vanuit Instellingen geopend is. Ging de app intussen op slot, dan eerst openen.
  leave() {
    if (!this.unlocked()) return this.showFirst();
    this.screen.set(null);
    this.message.set('');
  }

  lock() {
    if (!this.unlocked()) return this.showFirst();
    // Bezig met een code uit de mail: dat scherm blijft staan, want daarvoor moet je de app even verlaten
    const kind = this.screen()?.kind;
    if (kind === 'code' || kind === 'forgot') return this.unlocked.set(false);
    this.unlocked.set(false);
    (document.activeElement as HTMLElement | null)?.blur();
    this.sheets.close();
    this.notices.close();
    this.dialogs.close();
    this.showFirst();
  }

  // Pincode vergeten: eerst het wachtwoord, daarna een nieuwe pincode kiezen
  forgotPin() {
    this.account.update({ pinForgotten: true });
    this.show({ kind: 'login', message: AFTER_PASSWORD });
  }

  // Het wachtwoord klopt. Is er nog geen pincode of Face ID, of is de pincode vergeten, dan kies je die eerst.
  enter() {
    if (!this.hasPin() && !this.hasFaceId()) return this.show({ kind: 'choose' });
    if (this.hasPin() && this.account.current()?.pinForgotten) return this.show({ kind: 'newPin', first: '' });
    this.unlock();
  }

  unlock() {
    if (this.account.current()?.pinForgotten) this.account.update({ pinForgotten: false });
    this.unlocked.set(true);
    this.screen.set(null);
    this.message.set('');
    if (this.account.signedIn()) this.sync.soon();
  }

  remember(purpose: 'register' | 'reset', email: string, name: string) {
    writeDevice('pending', { purpose, email, name, time: Date.now() } satisfies Pending);
  }
  forgetPending() {
    removeDevice('pending');
  }

  // Net aangemeld: de gegevens van deze gebruiker ophalen en daarna de app openen
  async afterLogin() {
    this.forgetPending();
    const user = await api<User>('/me');
    // Iemand anders, of een nieuw toestel: niets van een vorige gebruiker laten staan, en zeker niets doorsturen
    if (readDevice('user', '') !== user.id) {
      this.ledger.clear();
      this.account.forget();
      writeDevice('user', user.id);
    }
    const wasOpen = this.unlocked();   // vanuit Instellingen was de app al open
    this.account.update({ email: user.email, name: user.name ?? user.email.split('@')[0], signedIn: true, failures: 0 });
    await this.sync.run().catch((error) => {
      if (!(error instanceof ApiError) || error.status !== 0) throw error;
    });
    this.enter();
    if (wasOpen) this.notices.success('Wachtwoord bewaard', { lines: ['Je nieuwe wachtwoord geldt vanaf nu.'] });
  }

  // Een foute pincode. Na te veel fouten vervalt de aanmelding ook op de server.
  countFailure(): number {
    const failures = (this.account.current()?.failures ?? 0) + 1;
    this.account.update({ failures });
    if (failures >= MAX_FAILURES) {
      this.account.update({ signedIn: false, pinForgotten: true });
      if (!DEMO) this.account.logout().catch(() => {});
      this.unlocked.set(false);
      this.dialogs.close();
      this.showFirst();
    }
    return MAX_FAILURES - failures;
  }

  // Afmelden: de gegevens verdwijnen van het toestel, online blijven ze bewaard
  async signOut() {
    await this.sync.run().catch(() => {});   // hieronder kijken we of alles online staat
    if (this.ledger.queue().length) {
      return this.notices.error('Afmelden kan nu niet', { lines: ['Niet alles staat al online.', 'Maak verbinding en probeer opnieuw.'] });
    }
    await this.account.logout().catch((error) => {
      if (!(error instanceof ApiError) || error.status !== 401) throw error;   // 401: de aanmelding was al vervallen
    });
    this.wipe();
  }

  async deleteAccount(password: string) {
    await this.account.deleteAccount(password);
    this.wipe();
  }

  private wipe() {
    this.ledger.clear();
    this.account.forget();
    removeDevice('user', 'synced');
    this.unlocked.set(false);
    this.view.go('home');
    this.showFirst();
  }
}
