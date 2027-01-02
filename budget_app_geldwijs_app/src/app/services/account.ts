import { Service, computed, signal } from '@angular/core';
import { RoleCode, ThemeCode, User } from '../models/user';
import { DEMO_KEY, request } from '../platform/platform';
import { api, sendJson } from './api';
import { readDevice, removeDevice, writeDevice } from './device';
import { blobToDataUrl, dataUrlToBlob } from './photo';
import { Sealed, Secret, makeSecret, matches, seal, unseal } from './secret';

// Wat het toestel over de gebruiker onthoudt, zodat het slotscherm ook zonder internet werkt.
// Van de pincode staat hier enkel een hash. De pincode en Face ID gaan nooit naar de server.
export interface DeviceAccount {
  name: string;
  email: string;
  avatar: string;                 // de foto als data-URL, '' = geen foto
  avatarVersion: string | null;
  pin: Secret | null;
  pinKey: Sealed | null;          // de sleutel om een account te verwijderen, enkel leesbaar met de pincode
  faceId: string | null;          // het id van de passkey op dit toestel
  failures: number;               // foute pincodes na elkaar
  pinForgotten: boolean;          // na het wachtwoord meteen een nieuwe pincode kiezen
  signedIn: boolean;
  role: RoleCode;
  theme: ThemeCode;
  isDark: boolean;
  autoLock: boolean;              // op slot na een tijdje buiten de app, standaard uit
}

interface Confirmed { confirmKey: string }
interface NewCode { recoveryCode: string }
type Look = Pick<DeviceAccount, 'theme' | 'isDark'>;
const NEW_ACCOUNT: DeviceAccount = { name: '', email: '', avatar: '', avatarVersion: null, pin: null, pinKey: null, faceId: null, failures: 0, pinForgotten: false, signedIn: false, role: 'user', theme: 'pink', isDark: false, autoLock: false };

// De gebruiker: aanmelden, afmelden en het profiel
@Service()
export class Account {
  private state = signal<DeviceAccount | null>(readDevice('account', null));
  current = this.state.asReadonly();
  // Het thema blijft op het toestel na het afmelden: zo houden ook de aanmeldschermen de gekozen kleuren
  private kept = signal<Look | null>(readDevice('theme', null));
  look = computed<Look>(() => this.state() ?? this.kept() ?? { theme: 'pink', isDark: false });
  name = computed(() => this.state()?.name ?? '');
  avatar = computed(() => this.state()?.avatar ?? '');
  signedIn = computed(() => this.state()?.signedIn ?? false);
  // Enkel om het beheer te tonen. Of iemand echt mag, kijkt de API telkens zelf na.
  isSuperadmin = computed(() => this.hasRole('superadmin'));

  // Heeft de gebruiker een van deze rollen?
  hasRole(...roles: RoleCode[]) {
    const account = this.state();
    return account !== null && roles.includes(account.role);
  }

  update(change: Partial<DeviceAccount>) {
    const account = { ...NEW_ACCOUNT, ...this.look(), ...this.state(), ...change };
    writeDevice('account', account);
    this.state.set(account);
  }

  forget() {
    const { theme, isDark } = this.look();
    writeDevice('theme', { theme: theme, isDark: isDark });
    this.kept.set({ theme: theme, isDark: isDark });
    removeDevice('account');
    this.state.set(null);
  }

  // ---------- de pincode ----------
  // De sleutel van het laatste wachtwoord. Ze staat hier enkel zolang de app open is, tot er een pincode gekozen is.
  private confirmKey: string | null = DEMO_KEY || null;
  canConfirmWithPin = computed(() => !!this.state()?.pin && !!this.state()?.pinKey);

  // Zonder wachtwoord (bij een gewone wijziging) verhuist de sleutel van de vorige pincode naar de nieuwe
  async setPin(pin: string, previous = '') {
    const old = this.state()?.pinKey;
    const key = this.confirmKey ?? (old && previous ? await unseal(old, previous) : null);
    this.update({ pin: await makeSecret(pin), pinKey: key ? await seal(key, pin) : null, failures: 0 });
  }

  // De app ging open met de pincode. Is er intussen een sleutel, dan hoort ze voortaan bij die pincode.
  async keepKey(pin: string) {
    if (this.confirmKey && !this.state()?.pinKey) {
      this.update({ pinKey: await seal(this.confirmKey, pin) });
    }
  }

  // Bevestigen voor het verwijderen van een account. Geeft de sleutel voor de API, of null bij een foute pincode.
  async confirmWithPin(pin: string): Promise<string | null> {
    const account = this.state();
    return account?.pinKey && await matches(pin, account.pin) ? unseal(account.pinKey, pin) : null;
  }
  async confirmWithPassword(password: string): Promise<string> {
    return (await sendJson<Confirmed>('POST', '/me/confirm', { password: password })).confirmKey;
  }

  // ---------- zonder aanmelding ----------
  // Een nieuw account of een nieuw wachtwoord geeft telkens een nieuwe herstelcode
  register(email: string, code: string, name: string, password: string) {
    return this.remember(sendJson<NewCode & Confirmed>('POST', '/register', { email: email, code: code, name: name, password: password }));
  }
  login(email: string, password: string) {
    return this.remember(sendJson<Confirmed>('POST', '/login', { email: email, password: password }));
  }
  resetPassword(email: string, code: string, password: string) {
    return this.remember(sendJson<NewCode & Confirmed>('POST', '/password/reset', { email: email, code: code, password: password }));
  }
  private async remember<T extends Confirmed>(answer: Promise<T>) {
    const data = await answer;
    this.confirmKey = data.confirmKey;
    return data;
  }

  // ---------- aangemeld ----------
  // Haalt het profiel op, en de foto enkel als die gewijzigd is
  async loadProfile(): Promise<User> {
    const user = await api<User>('/me');
    const known = this.state();
    let avatar = known?.avatar ?? '';
    if (!user.avatarVersion) {
      avatar = '';
    } else if (user.avatarVersion !== known?.avatarVersion || !avatar) {
      avatar = await this.loadAvatar();
    }
    this.update({ email: user.email, name: user.name ?? known?.name ?? user.email.split('@')[0], avatar: avatar, avatarVersion: user.avatarVersion, role: user.roleCode, theme: user.themeCode, isDark: user.isDark });
    return user;
  }

  private async loadAvatar() {
    const response = await request('/me/avatar').catch(() => null);
    return response?.ok ? blobToDataUrl(await response.blob()) : '';
  }

  async saveProfile({ name, avatar, theme, isDark }: Pick<DeviceAccount, 'name' | 'avatar' | 'theme' | 'isDark'>) {
    const now = this.state();
    if (name !== now?.name || theme !== now.theme || isDark !== now.isDark) {
      await sendJson('PUT', '/me', { name: name, themeCode: theme, isDark: isDark });
    }
    if (avatar !== this.avatar()) {
      if (avatar) {
        await api('/me/avatar', { method: 'PUT', headers: { 'Content-Type': 'image/jpeg' }, body: dataUrlToBlob(avatar) });
      } else {
        await api('/me/avatar', { method: 'DELETE' });
      }
    }
    this.update({ name: name, avatar: avatar, theme: theme, isDark: isDark });
  }

  changePassword(currentPassword: string, newPassword: string) {
    return sendJson<NewCode>('PUT', '/me/password', { currentPassword: currentPassword, newPassword: newPassword });
  }
  async changeEmail(email: string, password: string) {
    await sendJson('PUT', '/me/email', { email: email, password: password });
    this.update({ email: email });
  }
  logout() {
    this.confirmKey = DEMO_KEY || null;
    return api('/logout', { method: 'POST' });
  }
  deleteAccount(confirmKey: string) {
    return sendJson('DELETE', '/me', { confirmKey: confirmKey });
  }
}
