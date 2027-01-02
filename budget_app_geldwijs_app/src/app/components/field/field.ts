import { Component, input, model, signal } from '@angular/core';
import { FormValueControl } from '@angular/forms/signals';

// Een invulveld op een regel met een icoon ervoor. Een wachtwoord kan je tonen met het oogje.
// Het werkt met [formField] van Signal Forms: dat vult value in, en maxLength uit de regels van het formulier.
@Component({
  selector: 'label[appField]',
  host: { class: 'veldrij' },
  template: `
    <i class="fa-solid" [class]="'fa-' + icon()"></i>
    <input [type]="shown() ? 'text' : type()" [value]="value()" (input)="value.set(field.value)" (blur)="touched.set(true)" #field
           [placeholder]="label()" [attr.aria-label]="label()" [attr.maxlength]="maxLength()" [attr.autocomplete]="autocomplete()"
           [attr.inputmode]="type() === 'email' ? 'email' : numeric() ? 'numeric' : null"
           [attr.autocapitalize]="type() === 'text' && !numeric() ? capitals() : 'none'" autocorrect="off" spellcheck="false" />
    @if (type() === 'password') {
      <button type="button" class="oog" [attr.aria-label]="shown() ? 'Wachtwoord verbergen' : 'Wachtwoord tonen'" (click)="shown.set(!shown())">
        <i class="fa-solid" [class]="shown() ? 'fa-eye-slash' : 'fa-eye'"></i>
      </button>
    }
  `
})
export class Field implements FormValueControl<string> {
  value = model('');
  touched = model(false);
  maxLength = input<number | undefined>(undefined);

  icon = input.required<string>();
  label = input.required<string>();
  type = input<'text' | 'email' | 'password'>('text');
  autocomplete = input('off');
  numeric = input(false);
  capitals = input<'words' | 'characters'>('words');

  shown = signal(false);   // true: het wachtwoord staat als gewone tekst in het veld
}
