import { Directive, ElementRef, effect, inject, input, output } from '@angular/core';

// Een pop-up (<dialog>) die open of dicht gaat met [appModal]. Sluiten kan ook met een tik ernaast of met Escape.
@Directive({
  selector: 'dialog[appModal]',
  host: { '(click)': 'click($event)', '(close)': 'onClose()' },
})
export class Modal {
  readonly appModal = input.required<boolean>();
  readonly closed = output<void>();
  private readonly dialog: HTMLDialogElement = inject(ElementRef).nativeElement;

  constructor() {
    effect(() => {
      if (this.appModal() && !this.dialog.open) {
        this.dialog.showModal();
        // De titel krijgt de focus, zo opent het toetsenbord niet vanzelf
        this.dialog.querySelector<HTMLElement>('h2')?.focus({ preventScroll: true });
      } else if (!this.appModal() && this.dialog.open) {
        this.dialog.close();
      }
    });
  }

  // Enkel melden als de gebruiker zelf sloot. Sloot de app, dan weet ze het al.
  onClose() {
    if (this.appModal() && !this.dialog.open) this.closed.emit();
  }

  click(event: MouseEvent) {
    const box = this.dialog.getBoundingClientRect();
    const outside = event.clientX < box.left || event.clientX > box.right || event.clientY < box.top || event.clientY > box.bottom;
    if (event.target === this.dialog && outside) this.dialog.close();
  }
}
