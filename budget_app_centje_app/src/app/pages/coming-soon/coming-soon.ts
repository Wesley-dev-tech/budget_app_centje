import { Component, inject, input } from '@angular/core';
import { Logo } from '../../components/logo/logo';
import { Draft } from '../../services/draft';
import { View } from '../../services/view';

// Een scherm dat nog niet af is
@Component({
  selector: 'app-coming-soon',
  imports: [Logo],
  host: { class: 'scherm' },
  template: `
    <section class="kader glas binnenkort">
      <div>
        <app-logo />
        <h1>{{ title() }}</h1>
        <p>Dit scherm komt er binnenkort aan.</p>
      </div>
      <button type="button" class="knop framboos" (click)="back()"><i class="fa-solid fa-chevron-left"></i>Terug</button>
    </section>
  `,
})
export class ComingSoon {
  readonly title = input.required<string>();   // uit de route
  private readonly view = inject(View);
  private readonly draft = inject(Draft);

  // Vanuit een pop-up geopend: dan ga je terug naar die pop-up (services/sheets.ts)
  protected back() {
    this.view.go(this.view.page() === 'categorie' && this.draft.categoryFrom === 'settings' ? 'instellingen' : this.draft.returnTo);
  }
}
