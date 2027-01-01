import { Component, input, linkedSignal, output } from '@angular/core';
import { Modal } from '../../directives/modal';

// De omschrijving typen in een pop-up. Pas met Oké wordt de tekst overgenomen.
@Component({
  selector: 'app-description-dialog',
  imports: [Modal],
  template: `
    <dialog class="venster" aria-labelledby="description-title" [appModal]="open()" (closed)="closed.emit()">
      <div class="venster-kop"><span class="vak"><i class="fa-solid fa-pen"></i></span><div class="tekst"><h2 id="description-title" tabindex="-1">Omschrijving</h2><small>Waarvoor is dit bedrag?</small></div><button type="button" class="rond sluit" aria-label="Sluiten" (click)="closed.emit()"><i class="fa-solid fa-xmark"></i></button></div>
      <label class="tekstvak"><textarea [maxLength]="MAX" autocomplete="off" enterkeyhint="done" placeholder="Tik hier om te typen" aria-label="Omschrijving" [value]="draft()" (input)="draft.set($any($event.target).value)" (keydown.enter)="done($event)"></textarea><small aria-hidden="true">{{ draft().length }} / {{ MAX }}</small></label>
      <div class="row g-2 venster-voet"><div class="col"><button type="button" class="knop framboos" (click)="done($event)"><i class="fa-solid fa-check"></i>Oké</button></div></div>
    </dialog>
  `,
})
export class DescriptionDialog {
  readonly open = input.required<boolean>();
  readonly text = input.required<string>();
  readonly saved = output<string>();
  readonly closed = output<void>();
  protected readonly MAX = 60;

  // Begint bij elk openen opnieuw met de bewaarde tekst
  protected readonly draft = linkedSignal({ source: () => ({ open: this.open(), text: this.text() }), computation: ({ text }) => text });

  protected done(event: Event) {
    event.preventDefault();
    this.saved.emit(this.draft().replace(/\s+/g, ' ').trim());
  }
}
