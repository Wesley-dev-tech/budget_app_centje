import { Service, signal } from '@angular/core';

// Is er plaats voor de desktopversie? Dezelfde grens als in desktop.css.
@Service()
export class Screen {
  private query = matchMedia('(min-width: 1024px) and (min-height: 560px)');
  isDesktop = signal(this.query.matches);

  constructor() {
    this.query.addEventListener('change', () => this.isDesktop.set(this.query.matches));
  }
}
