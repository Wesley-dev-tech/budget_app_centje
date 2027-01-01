import { Component, ElementRef, computed, effect, inject, signal, untracked, viewChild } from '@angular/core';
import { Modal } from '../../directives/modal';
import { Account } from '../../services/account';
import { messageOf } from '../../services/api';
import { Dialogs } from '../../services/dialogs';
import { Lock } from '../../services/lock';
import { Notices } from '../../services/notices';
import { shrinkPhoto } from '../../services/photo';
import { isEmail } from '../../services/rules';
import { Face } from '../face/face';
import { Field } from '../field/field';

// Mijn gegevens: naam, e-mailadres en foto. Voor een nieuw e-mailadres is het wachtwoord nodig, en daarna een code uit de mail.
@Component({
  selector: 'app-profile-dialog',
  imports: [Face, Field, Modal],
  template: `
    <dialog class="venster" aria-labelledby="profile-title" [appModal]="isOpen()" (closed)="dialogs.close()">
      <div class="venster-kop"><span class="vak"><i class="fa-solid fa-user"></i></span><div class="tekst"><h2 id="profile-title" tabindex="-1">Mijn gegevens</h2><small>Naam, e-mailadres en foto</small></div><button type="button" class="rond sluit" aria-label="Sluiten" (click)="dialogs.close()"><i class="fa-solid fa-xmark"></i></button></div>
      <form class="venster-form" novalidate (submit)="save($event)" (input)="error.set('')">
        <div class="fotorij"><app-face [photo]="photo()" /><div><button type="button" class="knop licht" (click)="file.click()"><i class="fa-solid fa-camera"></i>Foto kiezen</button><button type="button" class="knop licht" [disabled]="!photo()" (click)="photo.set('')"><i class="fa-solid fa-trash-can"></i>Foto wissen</button></div><input type="file" accept="image/*" hidden #file (change)="choosePhoto()"></div>
        <div class="lijstkader">
          <label appField icon="user" label="Naam" autocomplete="name" [max]="30" [(value)]="name"></label>
          <label appField icon="envelope" label="E-mailadres" type="email" autocomplete="email" [(value)]="email"></label>
          @if (emailChanged()) { <label appField icon="key" label="Je wachtwoord" type="password" autocomplete="current-password" [max]="72" [(value)]="password"></label> }
        </div>
        @if (error()) { <p class="fout" role="alert">{{ error() }}</p> } @else { <p class="uitleg">{{ emailChanged() ? 'Je krijgt een code op je nieuwe adres.' : 'Een nieuw e-mailadres bevestig je met je wachtwoord en een code die we ernaartoe sturen.' }}</p> }
        <button type="submit" class="knop framboos" [disabled]="busy()"><i class="fa-solid fa-check"></i>Bewaren</button>
      </form>
    </dialog>
  `,
})
export class ProfileDialog {
  protected readonly dialogs = inject(Dialogs);
  private readonly account = inject(Account);
  private readonly lock = inject(Lock);
  private readonly notices = inject(Notices);
  private readonly file = viewChild.required<ElementRef<HTMLInputElement>>('file');

  protected readonly isOpen = computed(() => this.dialogs.open() === 'profile');
  protected readonly name = signal('');
  protected readonly email = signal('');
  protected readonly password = signal('');
  protected readonly photo = signal('');
  protected readonly error = signal('');
  protected readonly busy = signal(false);
  private readonly newEmail = computed(() => this.email().trim().toLowerCase());
  protected readonly emailChanged = computed(() => this.newEmail() !== this.account.current()?.email);

  constructor() {
    effect(() => {
      if (!this.isOpen()) return;
      const account = untracked(this.account.current);
      this.name.set(account?.name ?? '');
      this.email.set(account?.email ?? '');
      this.photo.set(account?.avatar ?? '');
      this.password.set('');
      this.error.set('');
    });
  }

  protected async choosePhoto() {
    const input = this.file().nativeElement;
    const file = input.files?.[0];
    input.value = '';
    if (!file) return;
    try {
      this.photo.set(await shrinkPhoto(file));
      this.error.set('');
    } catch {
      this.error.set('Deze foto kan niet gelezen worden');
    }
  }

  protected async save(event: Event) {
    event.preventDefault();
    (document.activeElement as HTMLElement | null)?.blur();
    const name = this.name().trim();
    const email = this.newEmail();
    const changed = this.emailChanged();
    const password = this.password();
    this.error.set(!name ? 'Vul je naam in' : !isEmail(email) ? 'Vul een geldig e-mailadres in' : changed && !password ? 'Vul je wachtwoord in' : '');
    if (this.error() || this.busy()) return;
    this.busy.set(true);
    try {
      if (changed) await this.account.requestEmail(email, password);
      const { theme, isDark } = this.account.current()!;
      await this.account.saveProfile({ name, avatar: this.photo(), theme, isDark });
      this.dialogs.close();
      if (changed) this.lock.show({ kind: 'code', purpose: 'email', email, name, password });
      else this.notices.success('Gegevens bewaard', 'Je account is bijgewerkt.');
    } catch (error) {
      this.error.set(messageOf(error));
    } finally {
      this.busy.set(false);
    }
  }
}
