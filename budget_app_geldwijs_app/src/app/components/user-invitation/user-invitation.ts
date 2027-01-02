import { Component, OnInit, inject } from '@angular/core';
import { ListedUser } from '../../models/user';
import { UserAdmin, daysLeft, roleName } from '../../services/user-admin';
import { Users } from '../../services/users';

// Een uitnodiging die nog open staat: intrekken, of een nieuwe code maken
@Component({
  selector: 'app-user-invitation',
  host: { style: 'display: contents' },
  template: `
    @if (admin.invitation(); as invitation) {
      <div class="donker codevak">
        <small>Uitgenodigd als {{ roleName(invitation.roleCode) }}</small>
        <strong class="tekst">{{ daysLeft(invitation) }}</strong>
        <small>Is de code kwijt of vervallen, maak dan een nieuwe</small>
      </div>
      <div class="row g-2 venster-voet">
        <div class="col">
          <button type="button" class="knop licht" [disabled]="admin.sending()" (click)="withdraw(invitation)">Intrekken</button>
        </div>
        <div class="col">
          <button type="button" class="knop framboos" [disabled]="admin.sending()"
                  (click)="admin.invite(invitation.email, invitation.roleCode)">
            Nieuwe code
          </button>
        </div>
      </div>
    }
  `
})
export class UserInvitation implements OnInit {
  private users = inject(Users);
  admin = inject(UserAdmin);

  roleName = roleName;
  daysLeft = daysLeft;

  // Is het adres rechtstreeks geopend, dan weten we niet over welke uitnodiging het gaat
  ngOnInit() {
    if (this.admin.invitation() === null) {
      this.admin.openList();
    }
  }

  withdraw({ email }: ListedUser) {
    this.admin.ask('Uitnodiging intrekken?', ['De code werkt dan niet meer voor', email], 'Intrekken', async () => {
      await this.users.withdraw(email);
      await this.admin.tell('Uitnodiging ingetrokken', [email, 'kan geen account meer maken.']);
    });
  }
}
