import { Component, computed, inject } from '@angular/core';
import { Face } from '../../components/face/face';
import { DEMO } from '../../platform/platform';
import { TypeCode } from '../../models/category';
import { READY } from '../../ready';
import { Account } from '../../services/account';
import { messageOf } from '../../services/api';
import { APP_NAME } from '../../services/brand';
import { Clock } from '../../services/clock';
import { Dialogs } from '../../services/dialogs';
import { Draft } from '../../services/draft';
import { FaceId } from '../../services/face-id';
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

// Instellingen: bovenaan de gebruiker, daaronder tegels van dezelfde grootte, en onderaan het account verwijderen
@Component({
  selector: 'app-settings',
  imports: [Face],
  host: { class: 'scherm instellingen' },
  template: `
    <button type="button" class="donker profieltegel" aria-label="Mijn gegevens" (click)="dialogs.open.set('profile')"><app-face [photo]="account.avatar()" /><span><b>{{ account.name() }}</b><small>{{ account.current()?.email }}</small></span><i class="fa-solid fa-chevron-right"></i></button>
    <div class="insteltegels">
      <button type="button" class="insteltegel glas" role="switch" aria-label="Openen met een pincode" [attr.aria-checked]="lock.hasPin()" (click)="togglePin()"><span class="vak"><i class="fa-solid fa-hashtag"></i></span><span class="schakel"></span><span class="tekst"><b>Pincode</b><small>{{ pinLength }} cijfers</small></span></button>
      <button type="button" class="insteltegel glas" role="switch" aria-label="Openen met Face ID" [attr.aria-checked]="lock.hasFaceId()" [disabled]="!faceId.available()" (click)="toggleFaceId()"><span class="vak"><i class="fa-solid fa-face-smile"></i></span><span class="schakel"></span><span class="tekst"><b>Face ID</b><small>{{ faceId.available() ? 'Met je gezicht' : 'Niet in deze weergave' }}</small></span></button>
      @for (tile of tiles(); track tile.name) {
        <button type="button" class="insteltegel glas" [attr.aria-label]="tile.label" [disabled]="tile.disabled" (click)="tile.run()"><span class="vak"><i class="fa-solid" [class]="'fa-' + tile.icon"></i></span><i class="fa-solid fa-chevron-right pijltje"></i><span class="tekst"><b>{{ tile.name }}</b><small>{{ tile.detail }}</small></span></button>
      }
    </div>
    <button type="button" class="glas wistegel" (click)="openDialog('delete', 'Account verwijderen')"><span class="vak"><i class="fa-solid fa-trash-can"></i></span><span>Account verwijderen</span><i class="fa-solid fa-chevron-right pijltje"></i></button>
  `,
})
export class Settings {
  protected readonly account = inject(Account);
  protected readonly lock = inject(Lock);
  protected readonly faceId = inject(FaceId);
  protected readonly dialogs = inject(Dialogs);
  private readonly ledger = inject(Ledger);
  private readonly clock = inject(Clock);
  private readonly notices = inject(Notices);
  private readonly draft = inject(Draft);
  private readonly view = inject(View);

  protected readonly pinLength = PIN_LENGTH;

  // De tegels onder de twee schakelaars
  protected readonly tiles = computed<Tile[]>(() => [
    { icon: 'lock', name: 'Pincode wijzigen', detail: 'Kies een nieuwe', label: 'Pincode wijzigen', disabled: !this.lock.hasPin(), run: () => this.lock.show({ kind: 'currentPin' }) },
    { icon: 'key', name: 'Wachtwoord', detail: 'Kies een nieuw', label: 'Wachtwoord wijzigen', disabled: false, run: () => this.openDialog('password', 'Wachtwoord wijzigen') },
    { icon: 'plus', name: 'Inkomsten', detail: this.countOf('income'), label: 'Categorieën voor inkomsten', disabled: false, run: () => this.openCategories('income') },
    { icon: 'minus', name: 'Uitgaven', detail: this.countOf('expense'), label: 'Categorieën voor uitgaven', disabled: false, run: () => this.openCategories('expense') },
    { icon: 'repeat', name: 'Vaste bedragen', detail: `${this.recurring()} ingesteld`, label: 'Vaste bedragen', disabled: false, run: () => this.notices.soon('Vaste bedragen') },
    { icon: 'right-from-bracket', name: 'Afmelden', detail: 'Op dit toestel', label: 'Afmelden', disabled: false, run: () => this.askSignOut() },
  ]);

  // Hoeveel bedragen er elke week of elke maand terugkomen en nog niet gestopt zijn
  private readonly recurring = computed(() => {
    const today = this.clock.today();
const active = this.ledger.data().transactions.filter(({ recurrence }) => recurrence && (!recurrence.endDate || recurrence.endDate >= today));
    // Een reeks kan in stukken bewaard zijn, als 1 keer apart gewijzigd is (series.ts). Die telt maar 1 keer.
    return new Set(active.map((t) => [t.categoryId, t.description, t.amountCents, t.recurrence!.frequencyCode].join('|'))).size;
  });

  private countOf(type: TypeCode) {
    const count = this.ledger.categoriesOf(type).length;
    return `${count} ${count === 1 ? 'categorie' : 'categorieën'}`;
  }

  // Een pop-up die nog niet af is, toont dat ze er binnenkort aankomt
  protected openDialog(name: 'password' | 'delete', title: string) {
    if (READY[name]) this.dialogs.open.set(name); else this.notices.soon(title);
  }

  protected askSignOut() {
    const text = DEMO ? 'Je meldt je daarna opnieuw aan met je wachtwoord.' : 'Je gegevens verdwijnen van dit toestel en staan veilig online. Ze komen terug als je je weer aanmeldt.';
    this.notices.ask('Afmelden?', text, 'Afmelden', () => {
      this.lock.signOut().catch((error) => this.notices.error('Afmelden is niet gelukt', messageOf(error)));
    });
  }

  // Er blijft altijd minstens 1 manier over om de app te openen
  protected togglePin() {
    if (!this.lock.hasPin()) return this.lock.show({ kind: 'newPin', first: '', message: '' });
    if (!this.lock.hasFaceId()) return this.keepOne('Face ID');
    this.account.update({ pin: null });
  }

  protected async toggleFaceId() {
    if (this.lock.hasFaceId()) {
      if (!this.lock.hasPin()) return this.keepOne('de pincode');
      return this.account.update({ faceId: null });
    }
    try {
      this.account.update({ faceId: await this.faceId.register(this.account.name()) });
    } catch {
      this.notices.error('Face ID is niet ingesteld', 'Probeer het opnieuw.');
    }
  }

  private keepOne(other: string) {
    this.notices.error('Dit kan niet uit', `Zet eerst ${other} aan. Zo blijft ${APP_NAME} altijd op slot.`);
  }

  protected openCategories(type: TypeCode) {
    this.draft.fill(type);
    this.draft.categoryFrom = 'settings';
    this.view.go('categorie');
  }
}
