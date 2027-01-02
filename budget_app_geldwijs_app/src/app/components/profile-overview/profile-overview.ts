import { Component, inject, signal } from '@angular/core';
import { Router, RouterLink } from '@angular/router';
import { FaIconComponent } from '@fortawesome/angular-fontawesome';
import { faCamera, faCheck, faEnvelope, faPen } from '@fortawesome/free-solid-svg-icons';
import { ThemeCode } from '../../models/user';
import { messageOf } from '../../services/api';
import { Notices } from '../../services/notices';
import { ProfileDraft } from '../../services/profile-draft';
import { THEMES, Theme } from '../../services/theme';
import { Face } from '../face/face';

// Het overzicht van Mijn gegevens: tegels om te wijzigen, het thema en de weergave. Met Bewaren gaat alles naar het account.
@Component({
  selector: 'app-profile-overview',
  imports: [FaIconComponent, Face, RouterLink],
  host: { style: 'display: contents' },
  template: `
    <div class="profieltegels">
      <div class="donker profielkaart">
        <app-face [photo]="draft.photo()" />
        <span>
          <b>{{ draft.name() }}</b>
          <small [style.--lengte]="draft.email().length || 1">{{ draft.email() }}</small>
        </span>
        <button type="button" class="rond" aria-label="Foto wijzigen" (click)="editPhoto(file)"><fa-icon [icon]="faCamera" /></button>
      </div>
      <button type="button" class="detailtegel" routerLink="/instellingen/gegevens/naam">
        <fa-icon [icon]="faPen" />
        <small>Naam</small>
        <b>Wijzigen</b>
      </button>
      <button type="button" class="detailtegel" routerLink="/instellingen/gegevens/email">
        <fa-icon [icon]="faEnvelope" />
        <small>E-mailadres</small>
        <b>Wijzigen</b>
      </button>
      <div class="detailtegel wisseltegel">
        <small>Thema</small>
        <div class="wissel" role="group" aria-label="Thema" [attr.data-stand]="theme.code() === 'olive' ? 1 : 0">
          @for (code of CODES; track code) {
            <button type="button" [attr.aria-pressed]="theme.code() === code" (click)="draft.chooseTheme(code, theme.isDark())">
              {{ THEMES[code].name }}
            </button>
          }
        </div>
      </div>
      <div class="detailtegel wisseltegel">
        <small>Weergave</small>
        <div class="wissel" role="group" aria-label="Weergave" [attr.data-stand]="theme.isDark() ? 1 : 0">
          <button type="button" [attr.aria-pressed]="!theme.isDark()" (click)="draft.chooseTheme(theme.code(), false)">Licht</button>
          <button type="button" [attr.aria-pressed]="theme.isDark()" (click)="draft.chooseTheme(theme.code(), true)">Donker</button>
        </div>
      </div>
    </div>
    <div class="row g-2 venster-voet">
      <div class="col">
        <button type="button" class="knop framboos" [disabled]="sending()" (click)="save()">
          <fa-icon [icon]="faCheck" />
          Bewaren
        </button>
      </div>
    </div>
    <input type="file" accept="image/*" hidden #file (change)="draft.choosePhoto(file)" />
  `
})
export class ProfileOverview {
  private router = inject(Router);
  private notices = inject(Notices);
  draft = inject(ProfileDraft);
  theme = inject(Theme);

  faCamera = faCamera;
  faCheck = faCheck;
  faEnvelope = faEnvelope;
  faPen = faPen;

  THEMES = THEMES;
  CODES = Object.keys(THEMES) as ThemeCode[];

  sending = signal(false);   // true zolang we op de server wachten

  // Nog geen foto: dan meteen een kiezen
  editPhoto(file: HTMLInputElement) {
    if (this.draft.photo()) {
      this.router.navigate(['/instellingen/gegevens/foto']);
    } else {
      file.click();
    }
  }

  async save() {
    const email = this.draft.email();
    const lines = this.draft.emailChanged() ? ['Meld je voortaan aan met', email] : ['Je account is bijgewerkt.'];
    this.sending.set(true);
    this.draft.errorMessage.set('');

    try {
      await this.draft.save();
      this.notices.success('Gegevens bewaard', { lines: lines });
      this.router.navigate(['/instellingen']);
    } catch (error) {
      this.draft.errorMessage.set(messageOf(error));
    }

    this.sending.set(false);
  }
}
