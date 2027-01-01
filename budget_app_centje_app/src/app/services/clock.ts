import { Service, computed, signal } from '@angular/core';
import { monthOf, todayText } from './dates';

// De dag van vandaag. Ze verspringt om middernacht vanzelf, en klopt meteen weer als je naar de app terugkeert.
@Service()
export class Clock {
  private readonly date = signal(todayText());
  readonly today = this.date.asReadonly();
  readonly month = computed(() => monthOf(this.date()));

  constructor() {
    const update = () => this.date.set(todayText());
    setInterval(update, 30_000);
    document.addEventListener('visibilitychange', () => document.hidden || update());
  }
}
