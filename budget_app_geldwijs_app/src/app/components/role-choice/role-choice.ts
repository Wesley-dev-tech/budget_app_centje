import { Component, model } from '@angular/core';
import { FormValueControl } from '@angular/forms/signals';
import { RoleCode } from '../../models/user';
import { ROLES } from '../../services/user-admin';

// De keuze tussen de rollen, als 2 tegels onder elkaar. Het werkt met [formField] of met [(value)].
@Component({
  selector: 'app-role-choice',
  host: { style: 'display: contents' },
  template: `
    @for (role of ROLES; track role.code) {
      <button type="button" class="keuzerij" role="radio" [attr.aria-checked]="role.code === value()" (click)="value.set(role.code)">
        <span class="vak"><i class="fa-solid" [class]="'fa-' + role.icon"></i></span>
        <span><b>{{ role.name }}</b><small>{{ role.text }}</small></span>
        <span class="vink"><i class="fa-solid fa-check"></i></span>
      </button>
    }
  `
})
export class RoleChoice implements FormValueControl<RoleCode> {
  value = model<RoleCode>('user');

  ROLES = ROLES;
}
