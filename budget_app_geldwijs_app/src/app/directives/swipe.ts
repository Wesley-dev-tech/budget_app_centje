import { Directive, output } from '@angular/core';

// Met de vinger naar links vegen is vooruit (1), naar rechts is terug (-1)
@Directive({
  selector: '[appSwipe]',
  host: { '(touchstart)': 'start($event)', '(touchend)': 'end($event)' },
})
export class Swipe {
  appSwipe = output<number>();
  private x = NaN;
  private y = 0;

  start(event: TouchEvent) {
    const touch = event.touches.length === 1 ? event.touches[0] : null;
    this.x = touch?.clientX ?? NaN;
    this.y = touch?.clientY ?? 0;
  }

  end(event: TouchEvent) {
    const dx = event.changedTouches[0].clientX - this.x;
    const dy = event.changedTouches[0].clientY - this.y;
    if (Math.abs(dx) > 45 && Math.abs(dx) > Math.abs(dy) * 1.5) {
      this.appSwipe.emit(dx < 0 ? 1 : -1);
    }
  }
}

// De nieuwe inhoud schuift mee in de richting van het vegen
export function slideIn(element: HTMLElement | undefined, direction: number) {
  const calm = matchMedia('(prefers-reduced-motion:reduce)').matches;
  element?.animate?.([{ transform: `translateX(${direction * 40}px)`, opacity: 0 }, { transform: 'none', opacity: 1 }], { duration: calm ? 0 : 200, easing: 'ease-out' });
}
