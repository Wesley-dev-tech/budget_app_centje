import { Component } from '@angular/core';
import { HAND, RING } from '../../services/brand';

// Het logo: een G die ook een meter is. De wijzer draait af en toe een keer rond.
@Component({
  selector: 'app-logo',
  host: { style: 'display:contents' },
  template: `
    <svg class="logo kalm" viewBox="0 0 200 200" aria-hidden="true">
      <g class="wijzer">
        <path [attr.d]="HAND" />
        <circle cx="100" cy="100" r="20" />
      </g>
      <path class="boog" [attr.d]="RING.path" />
    </svg>
  `,
})
export class Logo {
  RING = RING;
  HAND = HAND;
}
