import { Service, effect, inject, signal, untracked } from '@angular/core';
import { Notices } from './notices';
import { View } from './view';

export type DialogName = 'pdf' | 'profile' | 'password' | 'pin' | 'delete' | 'fixed' | 'users';

// Welke pop-up met een formulier er open staat. Zo kan ook een ander scherm ze openen, bv. na Wachtwoord vergeten.
@Service()
export class Dialogs {
  private readonly view = inject(View);
  private readonly notices = inject(Notices);
  readonly open = signal<DialogName | null>(null);
  private parked: DialogName | null = null;   // de pop-up van waaruit een formulier geopend is

  constructor() {
    // Terug op Instellingen, en is de melding weg: dan staat de pop-up van daarvoor er weer
    effect(() => {
      const page = this.view.page();
      const quiet = this.notices.current() === null;
      untracked(() => {
        if (['home', 'maand', 'jaar'].includes(page)) this.parked = null;
        if (page !== 'instellingen' || !quiet || !this.parked) return;
        this.open.set(this.parked);
        this.parked = null;
      });
    });
  }

  close() {
    this.open.set(null);
  }

  // Even naar een ander scherm: de pop-up sluit, maar komt daarna terug
  park(name = this.open()) {
    this.parked = name;
    this.close();
  }

  // Via de navigatie ergens anders naartoe: dan komt er niets meer terug
  forget() {
    this.parked = null;
    this.close();
  }
}
