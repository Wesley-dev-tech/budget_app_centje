import { Component, computed, inject } from '@angular/core';
import { Face } from '../../components/face/face';
import { DEMO } from '../../platform/platform';
import { TypeCode } from '../../models/category';
import { Account } from '../../services/account';
import { messageOf } from '../../services/api';
import { APP_NAME } from '../../services/brand';
import { Dialogs } from '../../services/dialogs';
import { Draft } from '../../services/draft';
import { FaceId } from '../../services/face-id';
import { Fixed } from '../../services/fixed';
import { Ledger } from '../../services/ledger';
import { Lock, PIN_LENGTH } from '../../services/lock';
import { Notices } from '../../services/notices';
import { View } from '../../services/view';

interface Tile {
  icon: string;
  name: string;
  detail: string;
  label: string;       // voor wie het scherm laat voorlezen
  disabled: boolean;
  run: () => void;
}

// Instellingen: bovenaan de gebruiker, daaronder tegels van dezelfde grootte, en onderaan het account verwijderen.
// Een superadmin ziet daar de gebruikers. Zijn eigen account verwijdert hij via zijn naam in die lijst.
@Component({
  selector: 'app-settings',
  imports: [Face],
  host: { class: 'scherm instellingen' },
  template: `
    <button type="button" class="donker profieltegel" aria-label="Mijn gegevens" (click)="dialogs.open.set('profile')"><app-face [photo]="account.avatar()" /><span><b>{{ account.name() }}</b><small>{{ account.current()?.email }}</small></span><i class="fa-solid fa-chevron-right"></i></button>
    <div class="insteltegels">
      <button type="button" class="insteltegel glas" role="switch" aria-label="Openen met een pincode" [attr.aria-checked]="lock.hasPin()" (click)="togglePin()"><span class="vak"><i class="fa-solid fa-lock"></i></span><span class="schakel"></span><span class="tekst"><b>Pincode</b><small>{{ pinLength }} cijfers</small></span></button>
      <button type="button" class="insteltegel glas" role="switch" aria-label="Openen met Face ID" [attr.aria-checked]="lock.hasFaceId()" [disabled]="!faceId.available()" (click)="toggleFaceId()"><span class="vak"><i class="fa-solid fa-face-smile"></i></span><span class="schakel"></span><span class="tekst"><b>Face ID</b><small>{{ faceId.available() ? 'Met je gezicht' : 'Niet in deze weergave' }}</small></span></button>
      @for (tile of tiles(); track tile.name) {
        <button type="button" class="insteltegel glas" [attr.aria-label]="tile.label" [disabled]="tile.disabled" (click)="tile.run()"><span class="vak"><i class="fa-solid" [class]="'fa-' + tile.icon"></i></span><i class="fa-solid fa-chevron-right pijltje"></i><span class="tekst"><b>{{ tile.name }}</b><small>{{ tile.detail }}</small></span></button>
      }
    </div>
    @if (account.isSuperadmin()) {
      <button type="button" class="glas wistegel" (click)="dialogs.open.set('users')"><span class="vak"><i class="fa-solid fa-users"></i></span><span>Gebruikers</span><i class="fa-solid fa-chevron-right pijltje"></i></button>
    } @else {
      <button type="button" class="glas wistegel" (click)="dialogs.open.set('delete')"><span class="vak"><i class="fa-solid fa-trash-can"></i></span><span>Account verwijderen</span><i class="fa-solid fa-chevron-right pijltje"></i></button>
    }
  `,
})
export class Settings {
  protected readonly account = inject(Account);
  protected readonly lock = inject(Lock);
  protected readonly faceId = inject(FaceId);
  protected readonly dialogs = inject(Dialogs);
  private readonly fixed = inject(Fixed);
  private readonly ledger = inject(Ledger);
  private readonly notices = inject(Notices);
  private readonly draft = inject(Draft);
  private readonly view = inject(View);

  protected readonly pinLength = PIN_LENGTH;

  // De tegels onder de twee schakelaars
  protected readonly tiles = computed<Tile[]>(() => [
    { icon: 'lock', name: 'Pincode wijzigen', detail: 'Kies een nieuwe', label: 'Pincode wijzigen', disabled: false, run: () => this.dialogs.open.set('pin') },
    { icon: 'key', name: 'Wachtwoord', detail: 'Kies een nieuw', label: 'Wachtwoord wijzigen', disabled: false, run: () => this.dialogs.open.set('password') },
    { icon: 'plus', name: 'Inkomsten', detail: this.countOf('income'), label: 'Categorieën voor inkomsten', disabled: false, run: () => this.openCategories('income') },
    { icon: 'minus', name: 'Uitgaven', detail: this.countOf('expense'), label: 'Categorieën voor uitgaven', disabled: false, run: () => this.openCategories('expense') },
    { icon: 'repeat', name: 'Vaste bedragen', detail: `${this.fixed.all().length} ingesteld`, label: 'Vaste bedragen', disabled: false, run: () => this.openFixed() },
    { icon: 'right-from-bracket', name: 'Afmelden', detail: 'Op dit toestel', label: 'Afmelden', disabled: false, run: () => this.askSignOut() },
  ]);

  private countOf(type: TypeCode) {
    const count = this.ledger.categoriesOf(type).length;
    return `${count} ${count === 1 ? 'categorie' : 'categorieën'}`;
  }

  protected askSignOut() {
    const stored = DEMO ? [] : ['Je gegevens verdwijnen van dit toestel.', 'Online blijft alles bewaard.'];
    const lines = [...stored, 'Aanmelden doe je met je wachtwoord.'];
    this.notices.ask('Afmelden?', { lines }, 'Afmelden', () => {
      this.lock.signOut().catch((error) => this.notices.error('Afmelden is niet gelukt', { lines: [messageOf(error)] }));
    });
  }

  // Er blijft altijd minstens 1 manier over om de app te openen
  protected togglePin() {
    if (!this.lock.hasPin()) return this.dialogs.open.set('pin');
    if (!this.lock.hasFaceId()) return this.keepOne('Face ID');
    this.account.update({ pin: null, pinKey: null });
  }

  protected async toggleFaceId() {
    if (this.lock.hasFaceId()) {
      if (!this.lock.hasPin()) return this.keepOne('de pincode');
      return this.account.update({ faceId: null });
    }
    try {
      this.account.update({ faceId: await this.faceId.register(this.account.name()) });
    } catch {
      this.notices.error('Face ID is niet ingesteld', { lines: ['Probeer het opnieuw.'] });
    }
  }

  private keepOne(other: string) {
    this.notices.error('Dit kan niet uit', { lines: [`Zet eerst ${other} aan.`, `Zo blijft ${APP_NAME} altijd op slot.`] });
  }

  protected openFixed() {
    this.fixed.type.set('expense');
    this.dialogs.open.set('fixed');
  }

  protected openCategories(type: TypeCode) {
    this.draft.fill(type);
    this.draft.categoryFrom = 'settings';
    this.view.go('categorie');
  }
}
