import { Component, input, model, output } from '@angular/core';
import { Modal } from '../../directives/modal';

export interface Choice<T> {
  value: T;
  icon: string;
  name: string;
}

let count = 0;

// Een pop-up met een paar keuzes naast elkaar. Eronder toont de inhoud (ng-content) meteen wat de keuze betekent.
// Pas met de knop onderaan wordt de keuze overgenomen.
@Component({
  selector: 'app-choice-dialog',
  imports: [Modal],
  template: `
    <dialog class="venster" [attr.aria-labelledby]="id" [appModal]="open()" (closed)="closed.emit()">
      <div class="venster-kop"><span class="vak"><i class="fa-solid" [class]="'fa-' + icon()"></i></span><div class="tekst"><h2 [id]="id" tabindex="-1">{{ title() }}</h2><small>{{ subtitle() }}</small></div><button type="button" class="rond sluit" aria-label="Sluiten" (click)="closed.emit()"><i class="fa-solid fa-xmark"></i></button></div>
      <div class="keuzetegels">
        @for (choice of choices(); track choice.value) {
          <button type="button" class="tegel" [attr.aria-pressed]="choice.value === chosen()" (click)="chosen.set(choice.value)"><i class="fa-solid" [class]="'fa-' + choice.icon"></i><span>{{ choice.name }}</span></button>
        }
      </div>
      <div class="keuzebeeld"><ng-content /></div>
      <div class="row g-2 venster-voet"><div class="col"><button type="button" class="knop framboos" (click)="confirmed.emit()"><i class="fa-solid" [class]="'fa-' + buttonIcon()"></i>{{ button() }}</button></div></div>
    </dialog>
  `,
})
export class ChoiceDialog<T> {
  readonly open = input.required<boolean>();
  readonly icon = input.required<string>();
  readonly title = input.required<string>();
  readonly subtitle = input.required<string>();
  readonly choices = input.required<Choice<T>[]>();
  readonly chosen = model.required<T>();
  readonly button = input('Oké');
  readonly buttonIcon = input('check');
  readonly confirmed = output<void>();
  readonly closed = output<void>();
  protected readonly id = `choice-${++count}`;
}
