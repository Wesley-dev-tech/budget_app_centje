import { Component, computed, inject } from '@angular/core';
import { Dialogs } from '../../services/dialogs';
import { Draft } from '../../services/draft';
import { Sheets } from '../../services/sheets';
import { View } from '../../services/view';

// De navigatie, altijd onderaan op elk scherm
@Component({
  selector: 'nav[appTabBar]',
  host: { class: 'tabbalk glas', 'aria-label': 'Navigatie' },
  template: `
    @for (tab of tabs; track tab.page) {
      <button type="button" class="tab" [attr.aria-pressed]="active() === tab.page" (click)="open(tab.page)"><i class="fa-solid" [class]="'fa-' + tab.icon"></i><span>{{ tab.name }}</span></button>
    }
  `,
})
export class TabBar {
  private readonly view = inject(View);
  private readonly draft = inject(Draft);
  private readonly sheets = inject(Sheets);
  private readonly dialogs = inject(Dialogs);
  protected readonly tabs = [
    { page: 'home', name: 'Home', icon: 'house' }, { page: 'maand', name: 'Maand', icon: 'calendar-days' },
    { page: 'jaar', name: 'Jaar', icon: 'chart-column' }, { page: 'instellingen', name: 'Instellingen', icon: 'gear' },
  ];

  // Toevoegen en wijzigen hoort bij Maand, en categorieen vanuit Instellingen horen daar
  protected readonly active = computed(() => {
    const page = this.view.page();
    if (this.tabs.some((tab) => tab.page === page)) return page;
    return page === 'categorie' && this.draft.categoryFrom === 'settings' ? 'instellingen' : 'maand';
  });

  protected open(page: string) {
    this.sheets.forget();
    this.dialogs.forget();
    this.view.go(page);
  }
}
