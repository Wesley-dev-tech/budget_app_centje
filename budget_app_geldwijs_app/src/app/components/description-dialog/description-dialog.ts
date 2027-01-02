import { Component, input, linkedSignal, output } from '@angular/core';
import { form, FormField, maxLength } from '@angular/forms/signals';
import { FaIconComponent } from '@fortawesome/angular-fontawesome';
import { faCheck, faPen, faXmark } from '@fortawesome/free-solid-svg-icons';
import { Modal } from '../../directives/modal';
import { MAX_DESCRIPTION } from '../../services/draft';

// De omschrijving typen in een pop-up. Pas met Oké wordt de tekst overgenomen.
@Component({
  selector: 'app-description-dialog',
  imports: [FaIconComponent, FormField, Modal],
  template: `
    <dialog class="venster" aria-labelledby="description-title" [appModal]="open()" (closed)="closed.emit()">
      <div class="venster-kop">
        <span class="vak"><fa-icon [icon]="faPen" /></span>
        <div class="tekst">
          <h2 id="description-title" tabindex="-1">Omschrijving</h2>
          <small>Waarvoor is dit bedrag?</small>
        </div>
        <button type="button" class="rond sluit" aria-label="Sluiten" (click)="closed.emit()"><fa-icon [icon]="faXmark" /></button>
      </div>
      <label class="tekstvak">
        <textarea autocomplete="off" enterkeyhint="done" placeholder="Tik hier om te typen" aria-label="Omschrijving"
                  [formField]="descriptionForm.text" (keydown.enter)="done($event)"></textarea>
        <small aria-hidden="true">{{ model().text.length }} / {{ MAX }}</small>
      </label>
      <div class="row g-2 venster-voet">
        <div class="col">
          <button type="button" class="knop framboos" (click)="done($event)">
            <fa-icon [icon]="faCheck" />
            Oké
          </button>
        </div>
      </div>
    </dialog>
  `,
})
export class DescriptionDialog {
  open = input.required<boolean>();
  text = input.required<string>();
  saved = output<string>();
  closed = output<void>();

  faCheck = faCheck;
  faPen = faPen;
  faXmark = faXmark;

  MAX = MAX_DESCRIPTION;

  // Begint bij elk openen opnieuw met de bewaarde tekst
  model = linkedSignal({ source: () => ({ open: this.open(), text: this.text() }), computation: ({ text }) => ({ text: text }) });
  descriptionForm = form(this.model, (field) => maxLength(field.text, MAX_DESCRIPTION));

  done(event: Event) {
    event.preventDefault();
    this.saved.emit(this.model().text.replace(/\s+/g, ' ').trim());
  }
}
