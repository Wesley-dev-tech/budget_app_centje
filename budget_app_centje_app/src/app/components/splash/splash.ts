import { Component, signal } from '@angular/core';

// Het startscherm: het bewegende logo, dat daarna verdwijnt
@Component({
  selector: 'app-splash',
  template: `
    @if (!gone()) {
      <div class="start" aria-hidden="true" (animationend)="end($event)"><img class="logo-plaats" src="logo-animation.svg" alt="" /><strong>Centje</strong></div>
    }
  `,
})
export class Splash {
  protected readonly gone = signal(false);

  protected end(event: AnimationEvent) {
    if (event.animationName === 'weg') this.gone.set(true);
  }
}
