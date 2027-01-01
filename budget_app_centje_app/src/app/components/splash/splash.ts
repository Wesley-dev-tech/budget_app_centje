import { Component, signal } from '@angular/core';

// Het startscherm: het bewegende logo in de kleuren van het thema, dat daarna verdwijnt
@Component({
  selector: 'app-splash',
  styleUrl: './splash.css',
  template: `
    @if (!gone()) {
      <div class="start" aria-hidden="true" (animationend)="end($event)">
        <svg class="logo-plaats groot" viewBox="0 0 200 200">
          <g class="munt"><path class="boog" pathLength="100" d="M153 47A75 75 0 1 0 153 153"/><path class="glans" pathLength="100" d="M155 42A81 81 0 1 0 155 158"/><path class="hart" d="M118 136C96 120 80 108 80 90C80 77 90 69 101 69C109 69 115 73 118 80C121 73 127 69 135 69C146 69 156 77 156 90C156 108 140 120 118 136Z"/></g>
          <path class="ster een" d="M172 54C173 62 176 65 184 66C176 67 173 70 172 78C171 70 168 67 160 66C168 65 171 62 172 54Z"/><path class="ster twee" d="M180 120C181 125 183 127 188 128C183 129 181 131 180 136C179 131 177 129 172 128C177 127 179 125 180 120Z"/>
        </svg>
        <strong>Centje</strong>
      </div>
    }
  `,
})
export class Splash {
  protected readonly gone = signal(false);

  protected end(event: AnimationEvent) {
    if (event.animationName.endsWith('weg')) this.gone.set(true);
  }
}
