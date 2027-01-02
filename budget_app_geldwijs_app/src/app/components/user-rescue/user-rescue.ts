import { Component, computed, inject, input, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { form, FormField, maxLength, required } from '@angular/forms/signals';
import { ListedUser } from '../../models/user';
import { firstError } from '../../services/form-errors';
import { UserAdmin } from '../../services/user-admin';
import { Users } from '../../services/users';
import { Field } from '../field/field';

// Een gebruiker redden die zijn wachtwoord en zijn herstelcode kwijt is: een nieuwe herstelcode die 1 uur werkt.
// De superadmin bevestigt dat met zijn eigen wachtwoord.
@Component({
  selector: 'app-user-rescue',
  imports: [Field, FormField, RouterLink],
  host: { style: 'display: contents' },
  template: `
    @if (user(); as user) {
      <form class="stapvorm" novalidate (submit)="rescue($event, user)" (input)="admin.errorMessage.set('')">
        <div class="stapvelden">
          <label appField icon="key" label="Je eigen wachtwoord" type="password" autocomplete="current-password"
                 [formField]="rescueForm.password"></label>
        </div>
        <div class="stapbeeld">
          <p>Je krijgt een nieuwe herstelcode voor {{ user.name }}. Die werkt maar 1 uur. Alle bedragen blijven bewaard.</p>
        </div>
        <div class="row g-2 venster-voet">
          <div class="col">
            <button type="button" class="knop licht" [routerLink]="['/instellingen/gebruikers', user.id]">Terug</button>
          </div>
          <div class="col"><button type="submit" class="knop framboos" [disabled]="admin.sending()">Code maken</button></div>
        </div>
      </form>
    }
  `
})
export class UserRescue {
  id = input.required<string>();   // uit de URL: gebruikers/:id/herstellen

  private users = inject(Users);
  admin = inject(UserAdmin);

  user = computed(() => this.users.find(this.id()));

  rescueModel = signal({ password: '' });

  rescueForm = form(this.rescueModel, (field) => {
    required(field.password, { message: 'Vul je eigen wachtwoord in' });
    maxLength(field.password, 72);
  });

  async rescue(event: Event, user: ListedUser) {
    event.preventDefault();

    if (this.rescueForm().invalid()) {
      this.admin.errorMessage.set(firstError(this.rescueForm));
      return;
    }

    await this.admin.run(async () => {
      const { code } = await this.users.rescue(user, this.rescueModel().password);
      await this.admin.showCode({ name: user.name ?? '', email: user.email, code: code, role: null });
    });
  }
}
