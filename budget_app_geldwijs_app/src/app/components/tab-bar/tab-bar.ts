import { Component, inject } from '@angular/core';
import { RouterLink, RouterLinkActive } from '@angular/router';
import { FaIconComponent } from '@fortawesome/angular-fontawesome';
import { Sheets } from '../../services/sheets';
import { iconOf } from '../../services/icons';

// De navigatie, altijd onderaan op elke pagina. Toevoegen en wijzigen hoort bij Maand, de vensters horen bij Instellingen:
// hun adres begint met dat van de tab, zo blijft die vanzelf aangeduid.
@Component({
  selector: 'nav[appTabBar]',
  imports: [FaIconComponent, RouterLink, RouterLinkActive],
  host: { class: 'tabbalk glas', 'aria-label': 'Navigatie' },
  template: `
    @for (tab of tabs; track tab.link) {
      <a class="tab" [routerLink]="tab.link" routerLinkActive="active" ariaCurrentWhenActive="page" draggable="false" (click)="sheets.close()">
        <fa-icon [icon]="iconOf(tab.icon)" /><span>{{ tab.name }}</span>
      </a>
    }
  `
})
export class TabBar {
  sheets = inject(Sheets);

  iconOf = iconOf;

  tabs = [
    { link: '/home', name: 'Home', icon: 'house' },
    { link: '/maand', name: 'Maand', icon: 'calendar-days' },
    { link: '/jaar', name: 'Jaar', icon: 'chart-column' },
    { link: '/instellingen', name: 'Instellingen', icon: 'gear' }
  ];
}
