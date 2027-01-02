import { Service, inject } from '@angular/core';
import { Change } from '../models/change';
import { Ledger } from './ledger';
import { NoticeText, Notices } from './notices';

// Voert wijzigingen uit en toont de melding, met de mogelijkheid om ze ongedaan te maken
@Service()
export class Changes {
  private ledger = inject(Ledger);
  private notices = inject(Notices);

  // Zonder titel komt er geen melding. Geeft terug of het gelukt is.
  // De tekst van de melding wordt pas na de wijziging bepaald, zo klopt ze ook na ongedaan maken.
  perform(changes: Change[], title = '', text: () => NoticeText = () => ({ lines: [] }), canUndo = true): boolean {
    const example = this.ledger.isExample();
    let done: Change[];
    try {
      done = this.ledger.apply(changes);
    } catch {
      this.notices.error('Bewaren is niet gelukt', { lines: ['De opslag van je iPhone is vol.', 'Er is niets gewijzigd.'] });
      return false;
    }
    const undo = () => {
      // intussen van of naar het voorbeeld gegaan
      if (this.ledger.isExample() !== example) {
        return;
      }
      const reversed = done.map((c) => ({ ...c, from: c.to, to: c.from }) as Change).reverse();
      this.perform(reversed, 'Ongedaan gemaakt', text, false);
    };
    if (title) {
      this.notices.success(title, text(), canUndo ? undo : undefined);
    }
    return true;
  }
}
