import { Component, OnInit, computed, inject, input, linkedSignal } from '@angular/core';
import { Router, RouterLink } from '@angular/router';
import { ListedUser, RoleCode } from '../../models/user';
import { Notices } from '../../services/notices';
import { UserAdmin, roleName } from '../../services/user-admin';
import { Users } from '../../services/users';
import { RoleChoice } from '../role-choice/role-choice';

// Een gebruiker: zijn rol wijzigen, zijn toegang herstellen of zijn account verwijderen
@Component({
  selector: 'app-user-role',
  imports: [RoleChoice, RouterLink],
  host: { style: 'display: contents' },
  template: `
    @if (user(); as user) {
      <div class="rolkeuze" role="radiogroup" aria-label="Rol">
        <app-role-choice [(value)]="role" (click)="admin.errorMessage.set('')" />
        @if (users.isMe(user)) {
          <div class="keuzerij">
            <span class="vak"><i class="fa-solid fa-eye-slash"></i></span>
            <span><b>Bedragen blijven privé</b><small>Je ziet die van anderen niet</small></span>
          </div>
        } @else {
          <button type="button" class="keuzerij" routerLink="herstellen">
            <span class="vak"><i class="fa-solid fa-life-ring"></i></span>
            <span><b>Toegang herstellen</b><small>Wachtwoord en herstelcode kwijt</small></span>
            <i class="fa-solid fa-chevron-right"></i>
          </button>
        }
      </div>
      <div class="row g-2 venster-voet">
        <div class="col"><button type="button" class="knop licht" routerLink="verwijderen"><i class="fa-solid fa-trash-can"></i>Verwijderen</button></div>
        <div class="col">
          <button type="button" class="knop framboos" [disabled]="admin.sending() || role() === user.roleCode" (click)="save(user)"><i class="fa-solid fa-check"></i>Bewaren</button>
        </div>
      </div>
    }
  `
})
export class UserRole implements OnInit {
  id = input.required<string>();   // uit de URL: gebruikers/:id

  private router = inject(Router);
  private notices = inject(Notices);
  users = inject(Users);
  admin = inject(UserAdmin);

  user = computed(() => this.users.find(this.id()));
  // De aangeduide rol: die van de gebruiker, tot je een andere kiest
  role = linkedSignal<RoleCode>(() => this.user()?.roleCode ?? 'user');

  ngOnInit() {
    this.admin.errorMessage.set('');
  }

  save(user: ListedUser) {
    const before = user.roleCode;
    const after = this.role();
    if (this.users.isMe(user)) {
      this.giveUpRole(user);
      return;
    }
    this.admin.run(async () => {
      await this.users.setRole(user, after);
      await this.admin.tell('Rol gewijzigd', [`${user.name} is nu ${roleName(after)}.`], async () => {
        await this.users.setRole(user, before);
        await this.admin.tell('Ongedaan gemaakt', [`${user.name} is weer ${roleName(before)}.`]);
      });
    });
  }

  // Neemt een superadmin zijn eigen rol weg, dan kan hij dat niet zelf ongedaan maken
  private giveUpRole(user: ListedUser) {
    if (this.users.isOnlySuperadmin()) {
      this.admin.errorMessage.set('Er moet minstens 1 superadmin blijven');
      return;
    }
    this.admin.ask('Ben je zeker?', ['Je kan daarna geen gebruikers', 'meer beheren.'], 'Ja, wijzigen', async () => {
      await this.users.setRole(user, 'user');
      this.notices.success('Rol gewijzigd', { lines: ['Je bent nu User.'] });
      await this.router.navigate(['/instellingen']);
    });
  }
}
