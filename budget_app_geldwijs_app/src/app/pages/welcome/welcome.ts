import { Component, inject } from '@angular/core';
import { RouterLink } from '@angular/router';
import { FaIconComponent } from '@fortawesome/angular-fontawesome';
import { LoginFrame } from '../../components/login-frame/login-frame';
import { LoginHero } from '../../components/login-hero/login-hero';
import { DEMO } from '../../platform/platform';
import { APP_NAME } from '../../services/brand';
import { LoginDraft } from '../../services/login-draft';
import { iconOf } from '../../services/icons';

// Het eerste scherm voor wie nog geen account heeft op dit toestel: wat de app doet, en aanmelden of een account maken
@Component({
  selector: 'app-welcome',
  imports: [FaIconComponent, LoginFrame, LoginHero, RouterLink],
  template: `
    <app-login-frame>
      <app-login-hero [title]="APP_NAME" [lines]="['Welkom']" />
      @for (tile of tiles; track tile.title) {
        <div class="keuzerij">
          <span class="vak"><fa-icon [icon]="iconOf(tile.icon)" /></span>
          <span><b>{{ tile.title }}</b><small>{{ tile.text }}</small></span>
        </div>
      }
      <div class="slotknoppen">
        <button type="button" class="knop licht" routerLink="/login" (click)="draft.clear()">Aanmelden</button>
        <button type="button" class="knop framboos" routerLink="/registreren" (click)="draft.clear()">Account maken</button>
      </div>
    </app-login-frame>
  `
})
export class Welcome {
  draft = inject(LoginDraft);

  iconOf = iconOf;

  APP_NAME = APP_NAME;

  // In de browser van een iPhone hoort de app eerst op het beginscherm
  tiles = [
    { icon: 'arrow-right-arrow-left', title: 'Inkomsten en uitgaven', text: 'Per maand en per jaar' },
    { icon: 'repeat', title: 'Vaste bedragen', text: 'Komen vanzelf terug' },
    !DEMO && /iPhone|iPad/.test(navigator.userAgent) && !matchMedia('(display-mode:standalone)').matches
      ? { icon: 'arrow-up-from-bracket', title: 'Zet de app op je beginscherm', text: 'Via de deelknop van Safari' }
      : { icon: 'lock', title: 'Alleen voor jou', text: 'Open met pincode of Face ID' }
  ];
}
