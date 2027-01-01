import { Component, computed, inject } from '@angular/core';
import { DEMO } from '../../platform/platform';
import { Example } from '../../services/example';
import { Ledger } from '../../services/ledger';

// De regel onder een overzicht: je bekijkt het voorbeeld, of (enkel in de testversie) je kan het openen
@Component({
  selector: 'app-example-bar',
  host: { class: 'voorbeeld', role: 'status', '[hidden]': '!text()' },
  template: `<span>{{ text() }}</span><button type="button" (click)="toggle()">{{ ledger.isExample() ? 'Stoppen' : 'Voorbeeld laden' }}</button>`,
})
export class ExampleBar {
  protected readonly ledger = inject(Ledger);
  private readonly example = inject(Example);
  protected readonly text = computed(() => {
    if (this.ledger.isExample()) return 'Voorbeeld, er wordt niets bewaard';
    return DEMO && this.ledger.hasOwnTransactions() ? 'Je eigen gegevens' : '';
  });

  protected toggle() {
    if (this.ledger.isExample()) this.example.stop(); else this.example.start();
  }
}
