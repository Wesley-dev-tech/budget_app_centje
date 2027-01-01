import { Service, computed, signal } from '@angular/core';
import { ThemeCode, User } from '../models/user';
import { request } from '../platform/platform';
import { api, sendJson } from './api';
import { readDevice, removeDevice, writeDevice } from './device';
import { blobToDataUrl, dataUrlToBlob } from './photo';
import { Secret } from './secret';

// Wat het toestel over de gebruiker onthoudt, zodat het slotscherm ook zonder internet werkt.
// Van de pincode staat hier enkel een hash. De pincode en Face ID gaan nooit naar de server.
export interface DeviceAccount {
  name: string;
  email: string;
  avatar: string;                 // de foto als data-URL, '' = geen foto
  avatarVersion: string | null;
  pin: Secret | null;
  faceId: string | null;          // het id van de passkey op dit toestel
  failures: number;               // foute pincodes na elkaar
  pinForgotten: boolean;          // na het wachtwoord meteen een nieuwe pincode kiezen
  signedIn: boolean;
  theme: ThemeCode;
  isDark: boolean;
  autoLock: boolean;              // op slot na een tijdje buiten de app, standaard uit
}

type Look = Pick<DeviceAccount, 'theme' | 'isDark'>;
const NEW_ACCOUNT: DeviceAccount = { name: '', email: '', avatar: '', avatarVersion: null, pin: null, faceId: null, failures: 0, pinForgotten: false, signedIn: false, theme: 'pink', isDark: false, autoLock: false };

// De gebruiker: aanmelden, afmelden en het profiel
@Service()
export class Account {
  private readonly state = signal<DeviceAccount | null>(readDevice('account', null));
  readonly current = this.state.asReadonly();
  // Het thema blijft op het toestel na het afmelden: zo houden ook de aanmeldschermen de gekozen kleuren
  private readonly kept = signal<Look | null>(readDevice('theme', null));
  readonly look = computed<Look>(() => this.state() ?? this.kept() ?? { theme: 'pink', isDark: false });
  readonly name = computed(() => this.state()?.name ?? '');
  readonly avatar = computed(() => this.state()?.avatar ?? '');
  readonly signedIn = computed(() => this.state()?.signedIn ?? false);

  update(change: Partial<DeviceAccount>) {
    const account = { ...NEW_ACCOUNT, ...this.look(), ...this.state(), ...change };
    writeDevice('account', account);
    this.state.set(account);
  }

  forget() {
    const { theme, isDark } = this.look();
    writeDevice('theme', { theme, isDark });
    this.kept.set({ theme, isDark });
    removeDevice('account');
    this.state.set(null);
  }

  // ---------- zonder aanmelding ----------
  requestRegistration(email: string) {
    return sendJson('POST', '/register', { email });
  }
  confirmRegistration(email: string, code: string, name: string, password: string) {
    return sendJson('POST', '/register/confirm', { email, code, name, password });
  }
  login(email: string, password: string) {
    return sendJson('POST', '/login', { email, password });
  }
  requestReset(email: string) {
    return sendJson('POST', '/password/forgot', { email });
  }
  confirmReset(email: string, code: string, password: string) {
    return sendJson('POST', '/password/reset', { email, code, password });
  }

  // ---------- aangemeld ----------
  // Haalt het profiel op, en de foto enkel als die gewijzigd is
  async loadProfile(): Promise<User> {
    const user = await api<User>('/me');
    const known = this.state();
    let avatar = known?.avatar ?? '';
    if (!user.avatarVersion) avatar = '';
    else if (user.avatarVersion !== known?.avatarVersion || !avatar) avatar = await this.loadAvatar();
    this.update({ email: user.email, name: user.name ?? known?.name ?? user.email.split('@')[0], avatar, avatarVersion: user.avatarVersion, theme: user.themeCode, isDark: user.isDark });
    return user;
  }

  private async loadAvatar() {
    const response = await request('/me/avatar').catch(() => null);
    return response?.ok ? blobToDataUrl(await response.blob()) : '';
  }

  async saveProfile({ name, avatar, theme, isDark }: Pick<DeviceAccount, 'name' | 'avatar' | 'theme' | 'isDark'>) {
    const now = this.state();
    if (name !== now?.name || theme !== now.theme || isDark !== now.isDark) await sendJson('PUT', '/me', { name, themeCode: theme, isDark });
    if (avatar !== this.avatar()) {
      if (avatar) {
        await api('/me/avatar', { method: 'PUT', headers: { 'Content-Type': 'image/jpeg' }, body: dataUrlToBlob(avatar) });
      } else {
        await api('/me/avatar', { method: 'DELETE' });
      }
    }
    this.update({ name, avatar, theme, isDark });
  }

  changePassword(currentPassword: string, newPassword: string) {
    return sendJson('PUT', '/me/password', { currentPassword, newPassword });
  }
  requestEmail(email: string, password: string) {
    return sendJson('POST', '/me/email', { email, password });
  }
  async confirmEmail(email: string, code: string) {
    await sendJson('POST', '/me/email/confirm', { code });
    this.update({ email });
  }
  logout() {
    return api('/logout', { method: 'POST' });
  }
  deleteAccount(password: string) {
    return sendJson('DELETE', '/me', { password });
  }
}
