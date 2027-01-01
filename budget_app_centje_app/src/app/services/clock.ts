import { Service, computed, signal } from '@angular/core';
import { monthOf, todayText } from './dates';

// De dag van vandaag. Blijft de app dagen open staan, dan klopt ze weer zodra je ernaar terugkeert.
@Service()
export class Clock {
  private readonly date = signal(todayText());
  readonly today = this.date.asReadonly();
  readonly month = computed(() => monthOf(this.date()));

  constructor() {
    document.addEventListener('visibilitychange', () => {
      if (!document.hidden) this.date.set(todayText());
    });
  }
}
