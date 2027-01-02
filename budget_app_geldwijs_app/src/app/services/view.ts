import { Service, computed, inject, signal } from '@angular/core';
import { Router } from '@angular/router';
import { Occurrence } from '../models/transaction';
import { Clock } from './clock';
import { addMonths, capitalize, monthAndYear } from './dates';
import { Ledger } from './ledger';

// Een maand, of het hele jaar van die maand
export interface Period {
  month: string;
  wholeYear: boolean;
}

// De pagina's met de kop en de navigatie. Alle andere vullen zelf het hele scherm, zoals aanmelden.
const APP_PAGES = ['home', 'maand', 'jaar', 'instellingen'];

// Waar de gebruiker is en welke maand hij bekijkt. Maand en Jaar delen die maand.
@Service()
export class View {
  private router = inject(Router);
  private clock = inject(Clock);
  private ledger = inject(Ledger);

  // Het adres van de huidige pagina, bv. /maand/uitgaven. De router houdt dat zelf bij in een signal.
  url = computed(() => {
    const navigation = this.router.lastSuccessfulNavigation();
    return navigation?.finalUrl ? this.router.serializeUrl(navigation.finalUrl) : '';
  });
  // Het eerste stuk van dat adres, bv. maand
  page = computed(() => this.url().split(/[/?#]/)[1] ?? '');
  isAppPage = computed(() => APP_PAGES.includes(this.page()));

  chosenMonth = signal(this.clock.month());
  // Home toont altijd de maand van vandaag
  month = computed(() => (this.url() === '/home' ? this.clock.month() : this.chosenMonth()));

  // Het adres van de pagina zelf, zonder het venster dat erboven ligt
  withoutWindow(): string {
    return this.page() === 'instellingen' && !this.url().includes('/categorieen/') ? '/instellingen' : this.url();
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
