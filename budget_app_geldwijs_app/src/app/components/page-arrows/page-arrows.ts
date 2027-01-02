import { Component, input, output } from '@angular/core';
import { FaIconComponent } from '@fortawesome/angular-fontawesome';
import { faChevronLeft, faChevronRight } from '@fortawesome/free-solid-svg-icons';

// Twee pijlen om te bladeren met de muis, zodra er meer is dan 1 bladzijde. Op de iPhone veeg je en staan ze er niet.
@Component({
  selector: 'app-page-arrows',
  imports: [FaIconComponent],
  host: { class: 'muisknoppen' },
  template: `
    @if (count() > 1) {
      <button type="button" class="blader" [attr.aria-label]="'Vorige ' + name()" [disabled]="page() === 0" (click)="moved.emit(-1)">
        <fa-icon [icon]="faChevronLeft" />
      </button>
      <button type="button" class="blader" [attr.aria-label]="'Volgende ' + name()" [disabled]="page() >= count() - 1" (click)="moved.emit(1)">
        <fa-icon [icon]="faChevronRight" />
      </button>
    }
  `,
})
export class PageArrows {
  page = input.required<number>();
  count = input.required<number>();
  name = input.required<string>();   // voor wie het scherm laat voorlezen
  moved = output<number>();

  faChevronLeft = faChevronLeft;
  faChevronRight = faChevronRight;
}
