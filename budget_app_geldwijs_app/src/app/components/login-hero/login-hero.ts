import { Component, input } from '@angular/core';
import { FaIconComponent } from '@fortawesome/angular-fontawesome';
import { Face } from '../face/face';
import { Logo } from '../logo/logo';
import { iconOf } from '../../services/icons';

// De donkere tegel op een aanmeldscherm: een icoon, de foto of het logo, met een titel en een paar regels eronder.
// Ze vult de plaats die overblijft.
@Component({
  selector: 'app-login-hero',
  imports: [FaIconComponent, Face, Logo],
  host: { class: 'donker held' },
  template: `
    @if (icon()) {
      <span class="berichtlogo"><fa-icon [icon]="iconOf(icon())" /></span>
    } @else if (photo() !== null) {
      <app-face [photo]="photo()!" />
    } @else {
      <app-logo />
    }
    <b [class.code]="isCode()">{{ title() }}</b>
    @for (line of lines(); track line) {
      <small [style.--lengte]="line.length">{{ line }}</small>
    }
  `
})
export class LoginHero {
  title = input.required<string>();
  lines = input.required<string[]>();
  icon = input('');
  photo = input<string | null>(null);   // null: het logo, leeg: een gebruiker zonder foto
  isCode = input(false);                // de titel is een code om over te schrijven

  iconOf = iconOf;

}
