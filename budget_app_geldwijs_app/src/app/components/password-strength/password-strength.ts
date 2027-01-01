import { Component, computed, input } from '@angular/core';
import { MIN_PASSWORD, PASSWORD_PARTS, passwordStrength } from '../../services/rules';

// Hoe sterk een nieuw wachtwoord is, met de voorwaarden. Per teken kleurt er een streepje tot het lang genoeg is.
@Component({
  selector: 'app-password-strength',
  host: { class: 'donker sterktetegel' },
  template: `
    <div class="sterkte" role="status"><b>{{ strength().level }}</b><small>{{ strength().hint }}</small></div>
    <div class="streepjes" aria-hidden="true">@for (number of STEPS; track number) { <i [class.aan]="password().length >= number"></i> }</div>
    <ul class="nodig">@for (part of parts(); track part.name) { <li [class.aan]="part.isIn"><i class="fa-solid fa-check"></i>{{ part.name }}<span class="visually-hidden">{{ part.isIn ? 'in orde' : 'nog nodig' }}</span></li> }</ul>
  `,
})
export class PasswordStrength {
  readonly password = input.required<string>();
  readonly known = input<string[]>([]);   // de naam en het e-mailadres: wie die in zijn wachtwoord zet, maakt het makkelijk te raden
  protected readonly STEPS = Array.from({ length: MIN_PASSWORD }, (_, index) => index + 1);
  protected readonly parts = computed(() => PASSWORD_PARTS.map(({ name, isIn }) => ({ name, isIn: isIn(this.password()) })));
  protected readonly strength = computed(() => passwordStrength(this.password(), this.known()));
}
