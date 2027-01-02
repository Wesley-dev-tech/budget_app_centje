import { Component, OnInit, computed, inject } from '@angular/core';
import { FaIconComponent } from '@fortawesome/angular-fontawesome';
import { faClock, faKey, faUser, faUserShield } from '@fortawesome/free-solid-svg-icons';
import { APP_NAME } from '../../services/brand';
import { copyText, shareText } from '../../services/share';
import { UserAdmin, roleName } from '../../services/user-admin';

// De code om door te geven, met hoelang ze werkt. Ze staat hier maar 1 keer: in de database staat enkel de hash.
@Component({
  selector: 'app-user-code',
  imports: [FaIconComponent],
  host: { style: 'display: contents' },
  template: `
    @if (admin.given(); as given) {
      <div class="donker codevak">
        <small>Geef deze code door</small>
        <strong [class.lang]="given.role === null">{{ code() }}</strong>
        <small>De code staat hier maar 1 keer</small>
      </div>
      <div class="codetegels">
        <div class="detailtegel"><fa-icon [icon]="faClock" /><b>{{ validity() }}</b><small>Geldig</small></div>
        @if (given.role) {
          <div class="detailtegel">
            <fa-icon [icon]="given.role === 'superadmin' ? faUserShield : faUser" /><b>{{ roleName(given.role) }}</b><small>Rol</small>
          </div>
        } @else {
          <div class="detailtegel"><fa-icon [icon]="faKey" /><b>1 keer</b><small>Te gebruiken</small></div>
        }
      </div>
      <div class="row g-2 venster-voet">
        <div class="col"><button type="button" class="knop licht" (click)="copy()">Kopieer</button></div>
        <div class="col"><button type="button" class="knop framboos" (click)="share()">Deel de code</button></div>
      </div>
    }
  `
})
export class UserCode implements OnInit {
  admin = inject(UserAdmin);

  faClock = faClock;
  faKey = faKey;
  faUser = faUser;
  faUserShield = faUserShield;

  roleName = roleName;

  // De code van een uitnodiging in 2 groepjes van 4, dat leest makkelijker
  code = computed(() => this.admin.given()?.code.replace(/^(\d{4})(\d{4})$/, '$1 $2') ?? '');
  validity = computed(() => (this.admin.given()?.role ? '7 dagen' : '1 uur'));

  // De tekst die de gebruiker krijgt
  message = computed(() => {
    const given = this.admin.given();
    const isInvitation = !!given?.role;
    const start = isInvitation
      ? `Maak je account in ${APP_NAME}: ${location.origin}`
      : `Kies een nieuw wachtwoord in ${APP_NAME}: ${location.origin}\nTik op Aanmelden en daarna op Vergeten?`;
    return `${start}\nE-mailadres: ${given?.email}\n${isInvitation ? 'Code' : 'Herstelcode'}: ${this.code()} (${this.validity()} geldig)`;
  });

  // Is het adres rechtstreeks geopend, dan is er geen code om te tonen
  ngOnInit() {
    if (this.admin.given() === null) {
      this.admin.openList();
    }
  }

  async copy() {
    this.admin.errorMessage.set(await copyText(this.code()) ? 'Gekopieerd' : 'Kopieren lukt niet, schrijf de code over');
  }

  // Het deelvenster van het toestel, met alle apps erin. Waar dat niet bestaat, kopieren we de tekst.
  async share() {
    this.admin.errorMessage.set('');
    if (await shareText(this.message()) !== 'unavailable') {
      return;
    }
    this.admin.errorMessage.set(await copyText(this.message()) ? 'Gekopieerd, plak het in je bericht' : 'Delen lukt niet, schrijf de code over');
  }
}
