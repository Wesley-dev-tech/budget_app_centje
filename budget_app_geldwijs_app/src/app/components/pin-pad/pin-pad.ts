import { Component, ElementRef, input, output, signal, viewChild } from '@angular/core';
import { PIN_LENGTH } from '../../services/lock';

// De bolletjes en het cijferklavier voor de pincode. Na het laatste cijfer volgt check.
// In een pop-up zijn de toetsen plat en staat er een tekst naast de bolletjes.
@Component({
  selector: 'app-pin-pad',
  host: { '[class.plat]': 'flat()', '(document:keydown)': 'key($event)' },
  template: `
    <div class="puntenkop" [class.donker]="flat()"><ng-content /><div class="punten" role="status" [attr.aria-label]="pin().length + ' van ' + length + ' cijfers'" #dots>@for (dot of places; track $index) {<i [class.vol]="$index < pin().length"></i>}</div></div>
    <div class="toetsenblok">
      @for (digit of digits; track digit) { <button type="button" class="toets" (click)="add(digit)">{{ digit }}</button> }
      @switch (left()) {
        @case ('face') { <button type="button" class="toets kaal" aria-label="Openen met Face ID" (click)="leftChosen.emit()"><i class="fa-solid fa-face-smile"></i></button> }
        @default { <span></span> }
      }
      <button type="button" class="toets" (click)="add('0')">0</button>
      <button type="button" class="toets kaal" aria-label="Laatste cijfer wissen" (click)="erase()"><i class="fa-solid fa-delete-left"></i></button>
    </div>
  `,
})
export class PinPad {
  readonly check = input.required<(pin: string) => Promise<void>>();
  readonly left = input<'none' | 'face'>('none');
  readonly flat = input(false);
  readonly leftChosen = output<void>();
  readonly typed = output<void>();
  private readonly dots = viewChild.required<ElementRef<HTMLElement>>('dots');
  protected readonly length = PIN_LENGTH;
  protected readonly places = Array(PIN_LENGTH).fill(0);
  protected readonly digits = ['1', '2', '3', '4', '5', '6', '7', '8', '9'];
  protected readonly pin = signal('');
  private busy = false;

  protected async add(digit: string) {
    if (this.busy || this.pin().length >= PIN_LENGTH) return;
    this.pin.update((pin) => pin + digit);
    this.typed.emit();
    if (this.pin().length < PIN_LENGTH) return;
    this.busy = true;
    await new Promise((resolve) => setTimeout(resolve, 120));   // het laatste bolletje even laten zien
    await this.check()(this.pin());
    this.pin.set('');
    this.busy = false;
  }

  protected erase() {
    if (!this.busy) this.pin.update((pin) => pin.slice(0, -1));
  }

  // Een echt toetsenbord werkt ook
  protected key(event: KeyboardEvent) {
    if (/^\d$/.test(event.key)) this.add(event.key);
    else if (event.key === 'Backspace') this.erase();
  }

  shake() {
    const steps = [0, -10, 9, -6, 0].map((x) => ({ transform: `translateX(${x}px)` }));
    this.dots().nativeElement.animate?.(steps, { duration: matchMedia('(prefers-reduced-motion:reduce)').matches ? 0 : 320 });
  }
}
