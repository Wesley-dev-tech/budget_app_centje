import { Service, computed, inject, signal } from '@angular/core';
import { ThemeCode } from '../models/user';
import { Account } from './account';
import { shrinkPhoto } from './photo';
import { Theme } from './theme';

// Wat je in het venster Mijn gegevens wijzigt. De foto, de naam en het adres hebben elk een eigen stap met een eigen route,
// daarom staan ze in deze service. Pas met Bewaren gaat alles naar het account.
@Service()
export class ProfileDraft {
  private account = inject(Account);
  private theme = inject(Theme);

  name = signal('');
  email = signal('');
  password = signal('');      // nodig voor een ander e-mailadres
  photo = signal('');         // data-URL, leeg = geen foto
  errorMessage = signal('');  // de melding in de kop van het venster

  emailChanged = computed(() => this.email() !== this.account.current()?.email);

  // Het venster opent: beginnen met wat er bewaard is
  start() {
    const account = this.account.current();
    this.name.set(account?.name ?? '');
    this.email.set(account?.email ?? '');
    this.photo.set(account?.avatar ?? '');
    this.password.set('');
    this.errorMessage.set('');
  }

  // Het venster sluit: zonder te bewaren komt het vorige thema terug
  stop() {
    this.theme.preview.set(null);
    this.password.set('');
  }

  // Het thema zie je meteen in de app
  chooseTheme(theme: ThemeCode, isDark: boolean) {
    this.theme.preview.set({ theme: theme, isDark: isDark });
  }

  // Geeft terug of de foto gelezen kon worden
  async choosePhoto(input: HTMLInputElement): Promise<boolean> {
    const file = input.files?.[0];
    input.value = '';
    if (!file) {
      return false;
    }
    try {
      this.photo.set(await shrinkPhoto(file));
      this.errorMessage.set('');
      return true;
    } catch {
      this.errorMessage.set('Deze foto kan niet gelezen worden');
      return false;
    }
  }

  async save() {
    const theme = this.theme.code();
    const isDark = this.theme.isDark();
    if (this.emailChanged()) {
      await this.account.changeEmail(this.email(), this.password());
    }
    await this.account.saveProfile({ name: this.name(), avatar: this.photo(), theme: theme, isDark: isDark });
  }
}
