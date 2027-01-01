import { Service, computed, inject, signal } from '@angular/core';
import { NavigationEnd, Router } from '@angular/router';
import { Occurrence } from '../models/transaction';
import { Clock } from './clock';
import { addMonths, capitalize, monthAndYear } from './dates';
import { Ledger } from './ledger';

// Een maand, of het hele jaar van die maand
export interface Period {
  month: string;
  wholeYear: boolean;
}

// Waar de gebruiker is en welke maand hij bekijkt. Maand en Jaar delen die maand.
@Service()
export class View {
  private readonly router = inject(Router);
  private readonly clock = inject(Clock);
  private readonly ledger = inject(Ledger);

  // home, maand, jaar, instellingen, inkomsten, uitgaven of categorie
  readonly page = signal('home');
  readonly chosenMonth = signal(this.clock.month());
  // Home toont altijd de maand van vandaag
  readonly month = computed(() => (this.page() === 'home' ? this.clock.month() : this.chosenMonth()));

  constructor() {
    this.router.events.subscribe((event) => {
      if (event instanceof NavigationEnd) {
        const page = event.urlAfterRedirects.split(/[?#]/)[0].slice(1) || 'home';
        if (page === 'home') this.chosenMonth.set(this.clock.month());
        this.page.set(page);
      }
    });
  }

  go(page: string) {
    (document.activeElement as HTMLElement | null)?.blur();
    return this.router.navigateByUrl('/' + page);
  }

  move(count: number) {
    this.chosenMonth.update((month) => addMonths(month, count));
  }

  occurrences(period: Period): Occurrence[] {
    return period.wholeYear ? this.ledger.occurrencesOfYear(period.month.slice(0, 4)) : this.ledger.occurrencesOf(period.month);
  }

  nameOf(period: Period) {
    return period.wholeYear ? period.month.slice(0, 4) : capitalize(monthAndYear(period.month));
  }
}
