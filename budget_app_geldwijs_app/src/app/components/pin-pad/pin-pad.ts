import { Component, ElementRef, input, output, signal, viewChild } from '@angular/core';
import { FaIconComponent } from '@fortawesome/angular-fontawesome';
import { faDeleteLeft, faFaceSmile } from '@fortawesome/free-solid-svg-icons';
import { PIN_LENGTH } from '../../services/lock';

// De bolletjes en het cijferklavier voor de pincode: ronde toetsen van glas. Na het laatste cijfer volgt check.
// In een pop-up (flat) staat er een tekst naast de bolletjes.
@Component({
  selector: 'app-pin-pad',
  imports: [FaIconComponent],
  host: { '[class.plat]': 'flat()', '(document:keydown)': 'key($event)' },
  template: `
    <div class="puntenkop" [class.donker]="flat()">
      <ng-content />
      <div class="punten" role="status" [attr.aria-label]="pin().length + ' van ' + length + ' cijfers'" #dots>
        @for (dot of places; track $index) {
          <i [class.vol]="$index < pin().length"></i>
        }
      </div>
    </div>
    <div class="toetsenblok">
      @for (digit of digits; track digit) {
        <button type="button" class="toets" (click)="add(digit)">{{ digit }}</button>
      }
      @if (hasFace()) {
        <button type="button" class="toets kaal" aria-label="Openen met Face ID" (click)="face.emit()">
          <fa-icon [icon]="faFaceSmile" />
        </button>
      } @else {
        <span></span>
      }
      <button type="button" class="toets" (click)="add('0')">0</button>
      <button type="button" class="toets kaal" aria-label="Laatste cijfer wissen" (click)="erase()">
        <fa-icon [icon]="faDeleteLeft" />
      </button>
    </div>
  `,
})
export class PinPad {
  check = input.required<(pin: string) => Promise<void>>();
  flat = input(false);
  hasFace = input(false);   // links onderaan een toets voor Face ID
  face = output<void>();
  typed = output<void>();
  private dots = viewChild.required<ElementRef<HTMLElement>>('dots');

  faDeleteLeft = faDeleteLeft;
  faFaceSmile = faFaceSmile;

  length = PIN_LENGTH;
  places = Array(PIN_LENGTH).fill(0);
  digits = ['1', '2', '3', '4', '5', '6', '7', '8', '9'];
  pin = signal('');
  private busy = false;

  async add(digit: string) {
    if (this.busy || this.pin().length >= PIN_LENGTH) {
      return;
    }
    this.pin.update((pin) => pin + digit);
    this.typed.emit();
    if (this.pin().length < PIN_LENGTH) {
      return;
    }
    this.busy = true;
    await new Promise((resolve) => setTimeout(resolve, 120));   // het laatste bolletje even laten zien
    await this.check()(this.pin());
    this.pin.set('');
    this.busy = false;
  }

  erase() {
    if (!this.busy) {
      this.pin.update((pin) => pin.slice(0, -1));
    }
  }

  // Een echt toetsenbord werkt ook
  key(event: KeyboardEvent) {
    if (/^\d$/.test(event.key)) {
      this.add(event.key);
    } else if (event.key === 'Backspace') {
      this.erase();
    }
  }

  shake() {
    const steps = [0, -10, 9, -6, 0].map((x) => ({ transform: `translateX(${x}px)` }));
    this.dots().nativeElement.animate?.(steps, { duration: matchMedia('(prefers-reduced-motion:reduce)').matches ? 0 : 320 });
  }
}
