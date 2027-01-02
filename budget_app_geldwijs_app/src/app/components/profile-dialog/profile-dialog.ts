import { Component, ElementRef, computed, effect, inject, signal, untracked, viewChild } from '@angular/core';
import { Modal } from '../../directives/modal';
import { ThemeCode } from '../../models/user';
import { Account } from '../../services/account';
import { messageOf } from '../../services/api';
import { APP_NAME } from '../../services/brand';
import { Clock } from '../../services/clock';
import { shortDate } from '../../services/dates';
import { Dialogs } from '../../services/dialogs';
import { Notices } from '../../services/notices';
import { shrinkPhoto } from '../../services/photo';
import { isEmail } from '../../services/rules';
import { THEMES, Theme } from '../../services/theme';
import { Face } from '../face/face';
import { Field } from '../field/field';
import { Logo } from '../logo/logo';

type Step = 'all' | 'photo' | 'name' | 'email';
const HEADS: Record<Step, { icon: string; title: string; text: string }> = {
  all: { icon: 'user', title: 'Mijn gegevens', text: 'Tik op een tegel om te wijzigen' },
  photo: { icon: 'camera', title: 'Je foto', text: 'Kies een andere of wis ze' },
  name: { icon: 'pen', title: 'Naam', text: 'Hoe mogen we je noemen?' },
  email: { icon: 'envelope', title: 'E-mailadres', text: 'Waarmee je je aanmeldt' },
};

// Mijn gegevens: je foto, naam, e-mailadres en thema. De foto, de naam en het adres wijzig je in een tweede stap van dezelfde pop-up.
// Het thema zie je meteen, maar alles wordt pas met Bewaren bij het account bewaard.
// Voor een nieuw e-mailadres is het wachtwoord nodig.
@Component({
  selector: 'app-profile-dialog',
  imports: [Face, Field, Logo, Modal],
  template: `
    <dialog class="venster" aria-labelledby="profile-title" [appModal]="isOpen()" (closed)="dialogs.close()">
      <div class="venster-kop">
        <span class="vak"><i class="fa-solid" [class]="'fa-' + head().icon"></i></span><div class="tekst"><h2 id="profile-title" tabindex="-1">{{ head().title }}</h2><small role="status" [class.mis]="error()">{{ error() || head().text }}</small></div>
        @if (step() === 'photo') { <button type="button" class="rond" aria-label="Terug" (click)="step.set('all')"><i class="fa-solid fa-arrow-left"></i></button> }
        <button type="button" class="rond sluit" aria-label="Sluiten" (click)="dialogs.close()"><i class="fa-solid fa-xmark"></i></button>
      </div>
      @switch (step()) {
        @case ('all') {
          <div class="profieltegels">
            <div class="donker profielkaart">
              <app-face [photo]="photo()" /><span><b>{{ name() }}</b><small [style.--lengte]="newEmail().length || 1">{{ newEmail() }}</small></span>
              <button type="button" class="rond" aria-label="Foto wijzigen" (click)="photo() ? edit('photo') : file.click()"><i class="fa-solid fa-camera"></i></button>
            </div>
            <button type="button" class="detailtegel" (click)="edit('name')"><i class="fa-solid fa-pen"></i><small>Naam</small><b>Wijzigen</b></button>
            <button type="button" class="detailtegel" (click)="edit('email')"><i class="fa-solid fa-envelope"></i><small>E-mailadres</small><b>Wijzigen</b></button>
            <div class="detailtegel wisseltegel"><small>Thema</small><div class="wissel" role="group" aria-label="Thema" [attr.data-stand]="theme.code() === 'olive' ? 1 : 0">@for (code of CODES; track code) { <button type="button" [attr.aria-pressed]="theme.code() === code" (click)="choose(code, theme.isDark())">{{ THEMES[code].name }}</button> }</div></div>
            <div class="detailtegel wisseltegel"><small>Weergave</small><div class="wissel" role="group" aria-label="Weergave" [attr.data-stand]="theme.isDark() ? 1 : 0"><button type="button" [attr.aria-pressed]="!theme.isDark()" (click)="choose(theme.code(), false)">Licht</button><button type="button" [attr.aria-pressed]="theme.isDark()" (click)="choose(theme.code(), true)">Donker</button></div></div>
          </div>
          <div class="row g-2 venster-voet"><div class="col"><button type="button" class="knop framboos" [disabled]="busy()" (click)="save()"><i class="fa-solid fa-check"></i>Bewaren</button></div></div>
        }
        @case ('photo') {
          <div class="donker fotovak"><app-face [photo]="photo()" /></div>
          <div class="row g-2 venster-voet"><div class="col"><button type="button" class="knop licht" (click)="erasePhoto()"><i class="fa-solid fa-trash-can"></i>Foto wissen</button></div><div class="col"><button type="button" class="knop framboos" (click)="file.click()"><i class="fa-solid fa-camera"></i>Andere foto</button></div></div>
        }
        @case ('name') {
          <form class="stapvorm" novalidate (submit)="confirm($event)" (input)="error.set('')">
            <div class="stapvelden"><label appField icon="user" label="Naam" autocomplete="name" [max]="30" [(value)]="draft"></label></div>
            <div class="stapbeeld" aria-hidden="true"><div class="merk"><app-logo /><span class="merknaam"><strong>{{ APP_NAME }}</strong><small>Dag {{ draft().trim() || '...' }}, {{ today() }}</small></span></div></div>
            <div class="row g-2 venster-voet"><div class="col"><button type="button" class="knop licht" (click)="step.set('all')">Terug</button></div><div class="col"><button type="submit" class="knop framboos">Oké</button></div></div>
          </form>
        }
        @case ('email') {
          <form class="stapvorm" novalidate (submit)="confirm($event)" (input)="error.set('')">
            <div class="stapvelden">
              <label appField icon="envelope" label="E-mailadres" type="email" autocomplete="email" [(value)]="draft"></label>
              <label appField icon="key" label="Je wachtwoord" type="password" autocomplete="current-password" [max]="72" [(value)]="password"></label>
            </div>
            <div class="stapbeeld"><p>Na het bewaren meld je je aan met je nieuwe adres. Kijk dus goed na of het juist is.</p></div>
            <div class="row g-2 venster-voet"><div class="col"><button type="button" class="knop licht" (click)="step.set('all')">Terug</button></div><div class="col"><button type="submit" class="knop framboos">Oké</button></div></div>
          </form>
        }
      }
      <input type="file" accept="image/*" hidden #file (change)="choosePhoto()">
    </dialog>
  `,
})
export class ProfileDialog {
  protected readonly dialogs = inject(Dialogs);
  protected readonly theme = inject(Theme);
  private readonly account = inject(Account);
  private readonly clock = inject(Clock);
  private readonly notices = inject(Notices);
  private readonly file = viewChild.required<ElementRef<HTMLInputElement>>('file');
  protected readonly APP_NAME = APP_NAME;
  protected readonly THEMES = THEMES;
  protected readonly CODES = Object.keys(THEMES) as ThemeCode[];

  protected readonly isOpen = computed(() => this.dialogs.open() === 'profile');
  protected readonly step = signal<Step>('all');
  protected readonly head = computed(() => HEADS[this.step()]);
  protected readonly draft = signal('');       // wat je in een stap typt, tot je op Oké tikt
  protected readonly name = signal('');
  protected readonly newEmail = signal('');
  protected readonly password = signal('');
  protected readonly photo = signal('');
  protected readonly error = signal('');
  protected readonly busy = signal(false);
  protected readonly emailChanged = computed(() => this.newEmail() !== this.account.current()?.email);
  protected readonly today = computed(() => shortDate(this.clock.today(), { weekday: 'short', day: 'numeric', month: 'short', year: 'numeric' }).toLowerCase());

  constructor() {
    effect(() => {
      // Sluit je zonder te bewaren, dan komt het vorige thema terug
      if (!this.isOpen()) return this.theme.preview.set(null);
      const account = untracked(this.account.current);
      this.step.set('all');
      this.name.set(account?.name ?? '');
      this.newEmail.set(account?.email ?? '');
      this.photo.set(account?.avatar ?? '');
      this.password.set('');
      this.error.set('');
    });
  }

  protected choose(theme: ThemeCode, isDark: boolean) {
    this.theme.preview.set({ theme, isDark });
  }

  protected edit(step: Step) {
    this.draft.set(step === 'email' ? this.newEmail() : this.name());
    this.error.set('');
    this.step.set(step);
  }

  // Een stap is klaar: terug naar het overzicht, met de nieuwe naam of het nieuwe adres
  protected confirm(event: Event) {
    event.preventDefault();
    (document.activeElement as HTMLElement | null)?.blur();
    const text = this.draft().trim();
    if (this.step() === 'name') {
      if (!text) return this.error.set('Vul je naam in');
      this.name.set(text);
    } else {
      const email = text.toLowerCase();
      if (!isEmail(email)) return this.error.set('Vul een geldig e-mailadres in');
      if (email !== this.account.current()?.email && !this.password()) return this.error.set('Vul je wachtwoord in');
      this.newEmail.set(email);
    }
    this.error.set('');
    this.step.set('all');
  }

  protected async choosePhoto() {
    const input = this.file().nativeElement;
    const file = input.files?.[0];
    input.value = '';
    if (!file) return;
    try {
      this.photo.set(await shrinkPhoto(file));
      this.error.set('');
      this.step.set('all');
    } catch {
      this.error.set('Deze foto kan niet gelezen worden');
    }
  }

  protected erasePhoto() {
    this.photo.set('');
    this.step.set('all');
  }

  protected async save() {
    if (this.busy()) return;
    const [name, email, password, photo] = [this.name(), this.newEmail(), this.password(), this.photo()];
    const [theme, isDark] = [this.theme.code(), this.theme.isDark()];
    const changed = this.emailChanged();
    this.busy.set(true);
    this.error.set('');
    try {
      if (changed) await this.account.changeEmail(email, password);
      await this.account.saveProfile({ name, avatar: photo, theme, isDark });
      this.dialogs.close();
      this.notices.success('Gegevens bewaard', { lines: changed ? ['Meld je voortaan aan met', email] : ['Je account is bijgewerkt.'] });
    } catch (error) {
      this.error.set(messageOf(error));
    } finally {
      this.busy.set(false);
    }
  }
}
