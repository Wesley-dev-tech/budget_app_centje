import { Component, input, model, signal } from '@angular/core';

// Een invulveld op een regel met een icoon ervoor. Een wachtwoord kan je tonen met het oogje.
@Component({
  selector: 'label[appField]',
  host: { class: 'veldrij' },
  template: `
    <i class="fa-solid" [class]="'fa-' + icon()"></i>
    <input [type]="shown() ? 'text' : type()" [value]="value()" (input)="value.set($any($event.target).value)" [placeholder]="label()" [attr.aria-label]="label()" [attr.maxlength]="max()"
      [attr.autocomplete]="autocomplete()" [attr.inputmode]="type() === 'email' ? 'email' : numeric() ? 'numeric' : null" [attr.autocapitalize]="type() === 'text' && !numeric() ? capitals() : 'none'" autocorrect="off" spellcheck="false" />
    @if (type() === 'password') {
      <button type="button" class="oog" [attr.aria-label]="shown() ? 'Wachtwoord verbergen' : 'Wachtwoord tonen'" (click)="shown.set(!shown())"><i class="fa-solid" [class]="shown() ? 'fa-eye-slash' : 'fa-eye'"></i></button>
    }
  `,
})
export class Field {
  readonly value = model.required<string>();
  readonly icon = input.required<string>();
  readonly label = input.required<string>();
  readonly type = input<'text' | 'email' | 'password'>('text');
  readonly autocomplete = input('off');
  readonly max = input(80);
  readonly numeric = input(false);
  readonly capitals = input<'words' | 'characters'>('words');
  protected readonly shown = signal(false);
}
