import { Component, signal } from '@angular/core';
import { APP_NAME, HAND, RING } from '../../services/brand';

// Het startscherm: het bewegende logo in de kleuren van het thema, dat daarna verdwijnt
@Component({
  selector: 'app-splash',
  styleUrl: './splash.css',
  template: `
    @if (!gone()) {
      <div class="start" aria-hidden="true" (animationend)="end($event)">
        <svg class="logo groot" viewBox="0 0 200 200"><g class="wijzer"><path [attr.d]="HAND"/><circle cx="100" cy="100" r="20"/></g><path class="boog" pathLength="100" [attr.d]="RING.path"/></svg>
        <strong>{{ APP_NAME }}</strong>
      </div>
    }
  `,
})
export class Splash {
  protected readonly APP_NAME = APP_NAME;
  protected readonly RING = RING;
  protected readonly HAND = HAND;
  protected readonly gone = signal(false);

  protected end(event: AnimationEvent) {
    if (event.animationName.endsWith('weg')) this.gone.set(true);
  }
}
