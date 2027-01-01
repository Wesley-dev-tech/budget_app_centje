import { Component, computed, inject, signal } from '@angular/core';
import { Face } from '../../components/face/face';
import { DEMO } from '../../platform/platform';
import { TypeCode } from '../../models/category';
import { Account } from '../../services/account';
import { messageOf } from '../../services/api';
import { Dialogs } from '../../services/dialogs';
import { Draft } from '../../services/draft';
import { FaceId } from '../../services/face-id';
import { Ledger } from '../../services/ledger';
import { Lock } from '../../services/lock';
import { Notices } from '../../services/notices';
import { Sync } from '../../services/sync';
import { View } from '../../services/view';

// Instellingen: de gegevens van de gebruiker, hoe de app opent, en de app zelf
@Component({
  selector: 'app-settings',
  imports: [Face],
  host: { class: 'scherm drieluik instellingen' },
  template: `
    <section class="kader glas velden" aria-label="Mijn gegevens">
      <button type="button" class="veldrij profiel" (click)="dialogs.open.set('profile')"><app-face [photo]="account.avatar()" /><span><b>{{ account.name() }}</b><small>{{ account.current()?.email }}</small></span><i class="fa-solid fa-chevron-right"></i></button>
      <button type="button" class="veldrij" (click)="dialogs.open.set('password')"><i class="fa-solid fa-key"></i><span>Wachtwoord wijzigen</span><i class="fa-solid fa-chevron-right"></i></button>
      <button type="button" class="veldrij" (click)="askSignOut()"><i class="fa-solid fa-right-from-bracket"></i><span>Afmelden</span><i class="fa-solid fa-chevron-right"></i></button>
    </section>
    <section class="kader glas velden" aria-label="Centje openen">
      <div class="veldrij"><i class="fa-solid fa-hashtag"></i><span>Pincode</span><button type="button" class="schakel" role="switch" aria-label="Openen met een pincode" [attr.aria-checked]="lock.hasPin()" (click)="togglePin()"></button></div>
      <button type="button" class="veldrij" [disabled]="!lock.hasPin()" (click)="lock.show({ kind: 'currentPin' })"><i class="fa-solid fa-lock"></i><span>Pincode wijzigen</span><i class="fa-solid fa-chevron-right"></i></button>
      <div class="veldrij"><i class="fa-solid fa-face-smile"></i><span>Face ID <small>{{ faceId.available() ? '' : 'niet in deze weergave' }}</small></span><button type="button" class="schakel" role="switch" aria-label="Openen met Face ID" [attr.aria-checked]="lock.hasFaceId()" [disabled]="!faceId.available()" (click)="toggleFaceId()"></button></div>
    </section>
    <section class="kader glas velden" aria-label="De app">
      <button type="button" class="veldrij" [disabled]="busy()" (click)="refresh()"><i class="fa-solid fa-cloud-arrow-down"></i><span>Gegevens terughalen</span><small>{{ status() }}</small></button>
      <button type="button" class="veldrij" (click)="openCategories('income')"><i class="fa-solid fa-plus"></i><span>Categorieën inkomsten</span><i class="fa-solid fa-chevron-right"></i></button>
      <button type="button" class="veldrij" (click)="openCategories('expense')"><i class="fa-solid fa-minus"></i><span>Categorieën uitgaven</span><i class="fa-solid fa-chevron-right"></i></button>
      <button type="button" class="veldrij" (click)="dialogs.open.set('delete')"><i class="fa-solid fa-trash-can"></i><span>Account verwijderen</span><i class="fa-solid fa-chevron-right"></i></button>
    </section>
    <footer class="voet">&copy; {{ year }} Centje &middot; Designed by Wesley Bogaerts</footer>
  `,
})
export class Settings {
  protected readonly account = inject(Account);
  protected readonly lock = inject(Lock);
  protected readonly faceId = inject(FaceId);
  protected readonly dialogs = inject(Dialogs);
  private readonly ledger = inject(Ledger);
  private readonly sync = inject(Sync);
  private readonly notices = inject(Notices);
  private readonly draft = inject(Draft);
  private readonly view = inject(View);
  protected readonly year = new Date().getFullYear();
  protected readonly busy = signal(false);

  protected readonly status = computed(() => {
    if (this.busy()) return 'bezig';
    if (DEMO) return 'testversie';
    if (this.ledger.queue().length) return 'nog niet alles online';
    return this.sync.lastSync() ? 'alles staat online' : '';
  });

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
    this.notices.error('Dit kan niet uit', `Zet eerst ${other} aan. Zo blijft Centje altijd op slot.`);
  }

  protected async refresh() {
    this.busy.set(true);
    try {
      await this.sync.run();
      const { categories, transactions } = this.ledger.ownData();
      this.notices.success('Je gegevens zijn bij', [
        ['Verrichtingen', String(transactions.length)],
        ['Eigen categorieën', String(categories.filter((c) => !c.isStandard && !c.archived).length)],
        ['Opgehaald', new Date().toLocaleTimeString('nl-BE', { hour: '2-digit', minute: '2-digit' })],
      ]);
    } catch (error) {
      this.notices.error('Terughalen is niet gelukt', messageOf(error));
    } finally {
      this.busy.set(false);
    }
  }

  protected openCategories(type: TypeCode) {
    this.draft.fill(type);
    this.draft.categoryFrom = 'settings';
    this.view.go('categorie');
  }
}
