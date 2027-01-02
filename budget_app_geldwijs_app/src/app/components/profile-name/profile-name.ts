import { Component, computed, inject, signal } from '@angular/core';
import { Router, RouterLink } from '@angular/router';
import { form, FormField, maxLength } from '@angular/forms/signals';
import { APP_NAME } from '../../services/brand';
import { Clock } from '../../services/clock';
import { shortDate } from '../../services/dates';
import { filled, firstError } from '../../services/form-errors';
import { ProfileDraft } from '../../services/profile-draft';
import { Field } from '../field/field';
import { Logo } from '../logo/logo';

// De stap Naam, met eronder hoe ze in de kop van de app komt te staan
@Component({
  selector: 'app-profile-name',
  imports: [Field, FormField, Logo, RouterLink],
  host: { style: 'display: contents' },
  template: `
    <form class="stapvorm" novalidate (submit)="confirm($event)" (input)="draft.errorMessage.set('')">
      <div class="stapvelden">
        <label appField icon="user" label="Naam" autocomplete="name" [formField]="nameForm.name"></label>
      </div>
      <div class="stapbeeld" aria-hidden="true">
        <div class="merk">
          <app-logo />
          <span class="merknaam">
            <strong>{{ APP_NAME }}</strong>
            <small>Dag {{ nameModel().name.trim() || '...' }}, {{ today() }}</small>
          </span>
        </div>
      </div>
      <div class="row g-2 venster-voet">
        <div class="col">
          <button type="button" class="knop licht" routerLink="/instellingen/gegevens" (click)="draft.errorMessage.set('')">Terug</button>
        </div>
        <div class="col"><button type="submit" class="knop framboos">Oké</button></div>
      </div>
    </form>
  `
})
export class ProfileName {
  private router = inject(Router);
  private clock = inject(Clock);
  draft = inject(ProfileDraft);

  APP_NAME = APP_NAME;

  today = computed(() => shortDate(this.clock.today(), { weekday: 'short', day: 'numeric', month: 'short', year: 'numeric' }).toLowerCase());

  nameModel = signal({ name: this.draft.name() });

  nameForm = form(this.nameModel, (field) => {
    filled(field.name, 'Vul je naam in');
    maxLength(field.name, 30);
  });

  // Terug naar het overzicht, met de nieuwe naam
  confirm(event: Event) {
    event.preventDefault();

    if (this.nameForm().invalid()) {
      this.draft.errorMessage.set(firstError(this.nameForm));
      return;
    }

    this.draft.name.set(this.nameModel().name.trim());
    this.router.navigate(['/instellingen/gegevens']);
  }
}
