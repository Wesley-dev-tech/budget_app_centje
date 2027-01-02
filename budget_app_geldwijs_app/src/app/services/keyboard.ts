import { Service } from '@angular/core';

const FIELD = '.scherm input:not([type=radio])';

// Het toetsenbord van de iPhone. De app past zich aan de vrije hoogte aan en de kaders blijven even groot:
// het scherm scrolt naar het veld dat open staat.
@Service()
export class Keyboard {
  start() {
    // Het cijferklavier heeft geen toets om te sluiten: dat kan met het vinkje, of met een tik naast het veld.
    // Op pointerup en niet op click, want een click komt op een iPhone niet door op gewone tekst.
    document.addEventListener('pointerup', (event) => {
      const field = document.activeElement as HTMLElement | null;
      const target = event.target as HTMLElement;
      if (field?.matches(FIELD) && (target.closest('.klaar') || !target.closest('input:not([type=radio]), label'))) {
        field.blur();
      }
    }, true);

    // De iPhone schuift de pagina soms op voor het toetsenbord. Daarna staat ze weer bovenaan.
    document.addEventListener('focusout', () => setTimeout(() => document.activeElement?.matches('input:not([type=radio]), textarea') || scrollTo(0, 0), 50));

    const viewport = window.visualViewport;
    if (!viewport || window.top !== window) {
      return;
    }
    viewport.addEventListener('resize', () => {
      const open = innerHeight - viewport.height > 120;
      if (open) {
        scrollTo(0, 0);
      }
      if (open || document.body.classList.contains('toetsen')) {
        this.resize(open, viewport.height);
      }
    });
  }

  private resize(open: boolean, height: number) {
    const frames = [...document.querySelectorAll<HTMLElement>('.invoer > *')];
    if (open && !document.body.classList.contains('toetsen')) {
      const heights = frames.map((frame) => frame.offsetHeight);
      frames.forEach((frame, i) => {
        frame.style.flex = 'none';
        frame.style.height = heights[i] + 'px';
      });
    }
    if (!open) {
      frames.forEach((frame) => (frame.style.flex = frame.style.height = ''));
    }
    document.body.classList.toggle('toetsen', open);
    document.querySelector<HTMLElement>('.app')!.style.height = open ? height + 'px' : '';
    const field = document.activeElement;
    if (open && field?.matches(FIELD)) {
      field.scrollIntoView({ block: 'center' });
    }
  }
}
