import { Component, computed, inject, output, signal } from '@angular/core';
import { Router, RouterLink } from '@angular/router';
import { FaIconComponent } from '@fortawesome/angular-fontawesome';
import {
  faChevronRight, faCircleHalfStroke, faEnvelope, faFaceSmile, faFileArrowDown, faKey, faLock, faMinus, faPalette, faPen, faPlus, faRepeat,
  faRightFromBracket, faShieldHalved, faTrashCan, faUsers, faWallet,
} from '@fortawesome/free-solid-svg-icons';
import { TypeCode } from '../../models/category';
import { ThemeCode } from '../../models/user';
import { Account } from '../../services/account';
import { messageOf } from '../../services/api';
import { APP_NAME } from '../../services/brand';
import { FaceId } from '../../services/face-id';
import { Fixed } from '../../services/fixed';
import { Ledger } from '../../services/ledger';
import { Lock, PIN_LENGTH } from '../../services/lock';
import { Notices } from '../../services/notices';
import { PdfWindow } from '../../services/pdf-window';
import { THEMES, Theme } from '../../services/theme';
import { Face } from '../face/face';

// Instellingen op een computer: 3 kaders naast elkaar met elk 5 regels, zo is de pagina altijd gevuld.
// Je gegevens, de beveiliging, en de inkomsten en uitgaven. Op de iPhone zijn het tegels (pages/settings).
@Component({
  selector: 'app-settings-board',
  imports: [FaIconComponent, Face, RouterLink],
  host: { class: 'instelbord' },
  template: `
    <section class="kader glas" aria-label="Mijn gegevens">
      <button type="button" class="donker instelkop" aria-label="Mijn gegevens" routerLink="/instellingen/gegevens">
        <app-face [photo]="account.avatar()" />
        <span class="tekst">
          <b>{{ account.name() }}</b>
          <small>{{ account.current()?.email }}</small>
        </span>
        <fa-icon class="pijltje" [icon]="faChevronRight" />
      </button>
      <button type="button" class="instelregel" routerLink="/instellingen/gegevens/naam">
        <span class="vak"><fa-icon [icon]="faPen" /></span>
        <span class="tekst">
          <b>Naam</b>
          <small>Wijzigen</small>
        </span>
        <fa-icon class="pijltje" [icon]="faChevronRight" />
      </button>
      <button type="button" class="instelregel" routerLink="/instellingen/gegevens/email">
        <span class="vak"><fa-icon [icon]="faEnvelope" /></span>
        <span class="tekst">
          <b>E-mailadres</b>
          <small>Wijzigen</small>
        </span>
        <fa-icon class="pijltje" [icon]="faChevronRight" />
      </button>
      <div class="instelregel">
        <span class="vak"><fa-icon [icon]="faPalette" /></span>
        <span class="tekst">
          <b>Thema</b>
          <small>Kleuren</small>
        </span>
        <div class="wissel" role="group" aria-label="Thema" [attr.data-stand]="theme.code() === 'olive' ? 1 : 0">
          @for (code of CODES; track code) {
            <button type="button" [attr.aria-pressed]="theme.code() === code" [disabled]="sending()" (click)="chooseTheme(code, theme.isDark())">
              {{ THEMES[code].name }}
            </button>
          }
        </div>
      </div>
      <div class="instelregel">
        <span class="vak"><fa-icon [icon]="faCircleHalfStroke" /></span>
        <span class="tekst">
          <b>Weergave</b>
          <small>Licht of donker</small>
        </span>
        <div class="wissel" role="group" aria-label="Weergave" [attr.data-stand]="theme.isDark() ? 1 : 0">
          <button type="button" [attr.aria-pressed]="!theme.isDark()" [disabled]="sending()" (click)="chooseTheme(theme.code(), false)">Licht</button>
          <button type="button" [attr.aria-pressed]="theme.isDark()" [disabled]="sending()" (click)="chooseTheme(theme.code(), true)">Donker</button>
        </div>
      </div>
      <button type="button" class="instelregel" (click)="signOut.emit()">
        <span class="vak"><fa-icon [icon]="faRightFromBracket" /></span>
        <span class="tekst">
          <b>Afmelden</b>
          <small>Op dit toestel</small>
        </span>
        <fa-icon class="pijltje" [icon]="faChevronRight" />
      </button>
    </section>

    <section class="kader glas" aria-label="Beveiliging">
      <div class="donker instelkop">
        <span class="gezicht"><fa-icon [icon]="faShieldHalved" /></span>
        <span class="tekst">
          <b>Beveiliging</b>
          <small>Zo blijft {{ APP_NAME }} op slot</small>
        </span>
      </div>
      <button type="button" class="instelregel" role="switch" aria-label="Openen met een pincode" [attr.aria-checked]="lock.hasPin()" (click)="pin.emit()">
        <span class="vak"><fa-icon [icon]="faLock" /></span>
        <span class="tekst">
          <b>Pincode</b>
          <small>{{ PIN_LENGTH }} cijfers</small>
        </span>
        <span class="schakel"></span>
      </button>
      <button type="button" class="instelregel" role="switch" aria-label="Openen met Face ID" [attr.aria-checked]="lock.hasFaceId()"
              [disabled]="!faceId.available()" (click)="face.emit()">
        <span class="vak"><fa-icon [icon]="faFaceSmile" /></span>
        <span class="tekst">
          <b>Face ID</b>
          <small>{{ faceId.available() ? 'Met je gezicht' : 'Niet in deze weergave' }}</small>
        </span>
        <span class="schakel"></span>
      </button>
      <button type="button" class="instelregel" routerLink="/instellingen/pincode">
        <span class="vak"><fa-icon [icon]="faLock" /></span>
        <span class="tekst">
          <b>Pincode wijzigen</b>
          <small>Kies een nieuwe</small>
        </span>
        <fa-icon class="pijltje" [icon]="faChevronRight" />
      </button>
      <button type="button" class="instelregel" routerLink="/instellingen/wachtwoord">
        <span class="vak"><fa-icon [icon]="faKey" /></span>
        <span class="tekst">
          <b>Wachtwoord</b>
          <small>Kies een nieuw</small>
        </span>
        <fa-icon class="pijltje" [icon]="faChevronRight" />
      </button>
      @if (account.isSuperadmin()) {
        <button type="button" class="instelregel" routerLink="/instellingen/gebruikers">
          <span class="vak"><fa-icon [icon]="faUsers" /></span>
          <span class="tekst">
            <b>Gebruikers</b>
            <small>Uitnodigen en beheren</small>
          </span>
          <fa-icon class="pijltje" [icon]="faChevronRight" />
        </button>
      } @else {
        <button type="button" class="instelregel" routerLink="/instellingen/verwijderen">
          <span class="vak"><fa-icon [icon]="faTrashCan" /></span>
          <span class="tekst">
            <b>Account verwijderen</b>
            <small>Met alle gegevens</small>
          </span>
          <fa-icon class="pijltje" [icon]="faChevronRight" />
        </button>
      }
    </section>

    <section class="kader glas" aria-label="Inkomsten en uitgaven">
      <div class="donker instelkop">
        <span class="gezicht"><fa-icon [icon]="faWallet" /></span>
        <span class="tekst">
          <b>Inkomsten en uitgaven</b>
          <small>Categorieën en vaste bedragen</small>
        </span>
      </div>
      @for (group of groups(); track group.type) {
        <button type="button" class="instelregel" [routerLink]="group.link">
          <span class="vak"><fa-icon [icon]="group.type === 'income' ? faPlus : faMinus" /></span>
          <span class="tekst">
            <b>Categorieën {{ group.name }}</b>
            <small>{{ group.categories }} {{ group.categories === 1 ? 'categorie' : 'categorieën' }}</small>
          </span>
          <fa-icon class="pijltje" [icon]="faChevronRight" />
        </button>
      }
      @for (group of groups(); track group.type) {
        <button type="button" class="instelregel" (click)="openFixed(group.type)">
          <span class="vak"><fa-icon [icon]="faRepeat" /></span>
          <span class="tekst">
            <b>Vaste {{ group.name }}</b>
            <small>{{ group.fixed }} ingesteld</small>
          </span>
          <fa-icon class="pijltje" [icon]="faChevronRight" />
        </button>
      }
      <button type="button" class="instelregel" (click)="pdfWindow.open()">
        <span class="vak"><fa-icon [icon]="faFileArrowDown" /></span>
        <span class="tekst">
          <b>Bewaren als pdf</b>
          <small>Een maand of een jaar</small>
        </span>
        <fa-icon class="pijltje" [icon]="faChevronRight" />
      </button>
    </section>
  `,
})
export class SettingsBoard {
  // Wat meer nodig heeft dan een venster openen, doet de pagina zelf (pages/settings)
  pin = output<void>();
  face = output<void>();
  signOut = output<void>();

  private router = inject(Router);
  private notices = inject(Notices);
  private fixed = inject(Fixed);
  private ledger = inject(Ledger);
  account = inject(Account);
  lock = inject(Lock);
  faceId = inject(FaceId);
  theme = inject(Theme);
  pdfWindow = inject(PdfWindow);

  faChevronRight = faChevronRight;
  faCircleHalfStroke = faCircleHalfStroke;
  faEnvelope = faEnvelope;
  faFaceSmile = faFaceSmile;
  faFileArrowDown = faFileArrowDown;
  faKey = faKey;
  faLock = faLock;
  faMinus = faMinus;
  faPalette = faPalette;
  faPen = faPen;
  faPlus = faPlus;
  faRepeat = faRepeat;
  faRightFromBracket = faRightFromBracket;
  faShieldHalved = faShieldHalved;
  faTrashCan = faTrashCan;
  faUsers = faUsers;
  faWallet = faWallet;

  APP_NAME = APP_NAME;
  PIN_LENGTH = PIN_LENGTH;
  THEMES = THEMES;
  CODES = Object.keys(THEMES) as ThemeCode[];

  sending = signal(false);   // true zolang het thema bewaard wordt

  // Eerst inkomsten, dan uitgaven
  groups = computed(() => [this.toGroup('income', 'inkomsten'), this.toGroup('expense', 'uitgaven')]);

  private toGroup(type: TypeCode, name: string) {
    return {
      type: type, name: name, link: '/instellingen/categorieen/' + name,
      categories: this.ledger.categoriesOf(type).length,
      fixed: this.fixed.all().filter((amount) => amount.next.category.typeCode === type).length,
    };
  }

  openFixed(type: TypeCode) {
    this.fixed.type.set(type);
    this.router.navigate(['/instellingen/vaste-bedragen']);
  }

  // Het thema verandert meteen en wordt ook meteen bewaard
  async chooseTheme(theme: ThemeCode, isDark: boolean) {
    if (theme === this.theme.code() && isDark === this.theme.isDark()) {
      return;
    }
    this.theme.preview.set({ theme: theme, isDark: isDark });
    this.sending.set(true);

    try {
      await this.account.saveProfile({ name: this.account.name(), avatar: this.account.avatar(), theme: theme, isDark: isDark });
    } catch (error) {
      this.notices.error('Het thema is niet bewaard', { lines: [messageOf(error)] });
    }

    this.theme.preview.set(null);
    this.sending.set(false);
  }
}
