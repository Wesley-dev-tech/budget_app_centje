import { Service, inject } from '@angular/core';
import { Change } from '../models/change';
import { Ledger } from './ledger';
import { Details, Notices } from './notices';

// Voert wijzigingen uit en toont de melding, met de mogelijkheid om ze ongedaan te maken
@Service()
export class Changes {
  private readonly ledger = inject(Ledger);
  private readonly notices = inject(Notices);

  // Zonder titel komt er geen melding. Geeft terug of het gelukt is.
  // De inhoud van de melding wordt pas na de wijziging bepaald, zo klopt ze ook na ongedaan maken.
  perform(changes: Change[], title = '', details: () => Details = () => [], canUndo = true): boolean {
    const example = this.ledger.isExample();
    let done: Change[];
    try {
      done = this.ledger.apply(changes);
    } catch {
      this.notices.error('Bewaren is niet gelukt', 'De opslag van je iPhone is vol. Er is niets gewijzigd.');
      return false;
    }
    const undo = () => {
      if (this.ledger.isExample() !== example) return;   // intussen van of naar het voorbeeld gegaan
      const reversed = done.map((c) => ({ ...c, from: c.to, to: c.from }) as Change).reverse();
      this.perform(reversed, 'Ongedaan gemaakt', details, false);
    };
    if (title) this.notices.success(title, details(), canUndo ? undo : undefined);
    return true;
  }
}
