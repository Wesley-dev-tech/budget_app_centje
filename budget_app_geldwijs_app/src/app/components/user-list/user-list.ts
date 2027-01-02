import { Component, computed, inject } from '@angular/core';
import { Router, RouterLink } from '@angular/router';
import { FaIconComponent } from '@fortawesome/angular-fontawesome';
import { faPlus } from '@fortawesome/free-solid-svg-icons';
import { ScrollHint } from '../../directives/scroll-hint';
import { ListedUser } from '../../models/user';
import { UserAdmin, daysLeft, roleName, userIcon } from '../../services/user-admin';
import { Users } from '../../services/users';
import { iconOf } from '../../services/icons';

// De lijst met gebruikers en uitnodigingen. Tik op een regel voor meer.
@Component({
  selector: 'app-user-list',
  imports: [FaIconComponent, RouterLink, ScrollHint],
  host: { style: 'display: contents' },
  template: `
    <div class="vastkop">
      <div class="donker vastsom">
        <span>
          <b>Met een account</b>
          <small>{{ open() }}</small>
        </span>
        <strong>{{ users.active().length }}</strong>
      </div>
    </div>
    <div class="blad-lijst vastlijst" appScrollHint>
      @for (user of users.list(); track user.email) {
        <button type="button" class="regel" (click)="show(user)">
          <span class="vak"><fa-icon [icon]="iconOf(userIcon(user))" /></span>
          <span>
            <b>{{ user.name ?? 'Uitgenodigd' }}</b>
            <small>{{ user.email }}</small>
          </span>
          <span class="rolpil">{{ user.id ? roleName(user.roleCode) : daysLeft(user) }}</span>
        </button>
      }
    </div>
    <div class="row g-2 venster-voet">
      <div class="col">
        <button type="button" class="knop framboos" routerLink="/instellingen/gebruikers/nieuw">
          <fa-icon [icon]="faPlus" />
          Gebruiker toevoegen
        </button>
      </div>
    </div>
  `
})
export class UserList {
  private admin = inject(UserAdmin);
  private router = inject(Router);
  users = inject(Users);

  faPlus = faPlus;
  iconOf = iconOf;

  userIcon = userIcon;
  roleName = roleName;
  daysLeft = daysLeft;

  open = computed(() => {
    const count = this.users.invited().length;
    return count ? `${count} ${count === 1 ? 'uitnodiging staat' : 'uitnodigingen staan'} open` : 'Geen uitnodigingen open';
  });

  // Een uitnodiging heeft nog geen id, daarom staat ze niet met een id in het adres
  show(user: ListedUser) {
    if (user.id === null) {
      this.admin.openInvitation(user);
    } else {
      this.router.navigate(['/instellingen/gebruikers', user.id]);
    }
  }
}
