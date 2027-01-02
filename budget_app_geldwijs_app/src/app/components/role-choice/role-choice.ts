import { Component, model } from '@angular/core';
import { FormValueControl } from '@angular/forms/signals';
import { FaIconComponent } from '@fortawesome/angular-fontawesome';
import { faCheck } from '@fortawesome/free-solid-svg-icons';
import { RoleCode } from '../../models/user';
import { ROLES } from '../../services/user-admin';
import { iconOf } from '../../services/icons';

// De keuze tussen de rollen, als 2 tegels onder elkaar. Het werkt met [formField] of met [(value)].
@Component({
  selector: 'app-role-choice',
  imports: [FaIconComponent],
  host: { style: 'display: contents' },
  template: `
    @for (role of ROLES; track role.code) {
      <button type="button" class="keuzerij" role="radio" [attr.aria-checked]="role.code === value()" (click)="value.set(role.code)">
        <span class="vak"><fa-icon [icon]="iconOf(role.icon)" /></span>
        <span><b>{{ role.name }}</b><small>{{ role.text }}</small></span>
        <span class="vink"><fa-icon [icon]="faCheck" /></span>
      </button>
    }
  `
})
export class RoleChoice implements FormValueControl<RoleCode> {
  value = model<RoleCode>('user');

  faCheck = faCheck;
  iconOf = iconOf;

  ROLES = ROLES;
}
