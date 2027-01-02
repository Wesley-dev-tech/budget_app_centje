import { Component, inject } from '@angular/core';
import { RouterLink, RouterLinkActive } from '@angular/router';
import { Sheets } from '../../services/sheets';

// De navigatie, altijd onderaan op elke pagina. Toevoegen en wijzigen hoort bij Maand, de vensters horen bij Instellingen:
// hun adres begint met dat van de tab, zo blijft die vanzelf aangeduid.
@Component({
  selector: 'nav[appTabBar]',
  imports: [RouterLink, RouterLinkActive],
  host: { class: 'tabbalk glas', 'aria-label': 'Navigatie' },
  template: `
    @for (tab of tabs; track tab.link) {
      <a class="tab" [routerLink]="tab.link" routerLinkActive="active" ariaCurrentWhenActive="page" draggable="false" (click)="sheets.close()">
        <i class="fa-solid" [class]="'fa-' + tab.icon"></i><span>{{ tab.name }}</span>
      </a>
    }
  `
})
export class TabBar {
  sheets = inject(Sheets);

  tabs = [
    { link: '/home', name: 'Home', icon: 'house' },
    { link: '/maand', name: 'Maand', icon: 'calendar-days' },
    { link: '/jaar', name: 'Jaar', icon: 'chart-column' },
    { link: '/instellingen', name: 'Instellingen', icon: 'gear' }
  ];
}
