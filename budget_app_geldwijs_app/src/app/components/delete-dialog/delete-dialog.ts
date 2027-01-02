import { Component, computed, effect, inject, signal, untracked, viewChild } from '@angular/core';
import { Modal } from '../../directives/modal';
import { ListedUser } from '../../models/user';
import { Account } from '../../services/account';
import { messageOf } from '../../services/api';
import { Dialogs } from '../../services/dialogs';
import { Lock } from '../../services/lock';
import { Notices } from '../../services/notices';
import { Users } from '../../services/users';
import { Field } from '../field/field';
import { PinPad } from '../pin-pad/pin-pad';

// Wat er samen met het account verdwijnt
const LOSSES = [
  { own: 'Je gegevens', other: 'Gegevens', text: 'Naam, foto en e-mailadres', icon: 'user' },
  { own: 'Je bedragen', other: 'Bedragen', text: 'Alle inkomsten en uitgaven', icon: 'wallet' },
  { own: 'Je categorieën', other: 'Categorieën', text: 'Alles wat zelf toegevoegd is', icon: 'tags' },
];

// Het eigen account verwijderen, of als superadmin dat van iemand anders (users.selected).
// Dat gaat altijd in 2 stappen, want er is geen weg terug: bevestigen met het wachtwoord of de pincode,
// en daarna nog eens zeggen dat je zeker bent.
@Component({
  selector: 'app-delete-dialog',
  imports: [Field, Modal, PinPad],
  template: `
    <dialog class="venster" aria-labelledby="delete-title" [appModal]="isOpen()" (closed)="close()">
      <div class="venster-kop"><span class="vak"><i class="fa-solid fa-trash-can"></i></span><div class="tekst"><h2 id="delete-title" tabindex="-1">{{ other() ? other()!.name + ' verwijderen' : 'Account verwijderen' }}</h2><small role="status" [class.mis]="error()">{{ error() || warning() }}</small></div>@if (users.selected()) { <button type="button" class="rond" aria-label="Terug" (click)="cancel()"><i class="fa-solid fa-arrow-left"></i></button> }<button type="button" class="rond sluit" aria-label="Sluiten" (click)="close()"><i class="fa-solid fa-xmark"></i></button></div>
      @if (isOpen()) {
        @if (account.canConfirmWithPin()) {
          <div class="bevestigkeuze"><div class="wissel" role="group" aria-label="Bevestigen met" [attr.data-stand]="withPin() ? 1 : 0"><button type="button" [attr.aria-pressed]="!withPin()" (click)="choose(false)">Wachtwoord</button><button type="button" [attr.aria-pressed]="withPin()" (click)="choose(true)">Pincode</button></div></div>
        }
        @if (withPin()) {
          <div class="pinvak"><app-pin-pad [flat]="true" [check]="checkPin" (typed)="error.set('')"><span><b>Je pincode</b><small>Om te bevestigen</small></span></app-pin-pad></div>
        } @else {
          <form class="stapvorm" novalidate (submit)="checkPassword($event)" (input)="error.set('')">
            <ul class="verdwijnt" aria-label="Dit verdwijnt voorgoed">@for (loss of LOSSES; track loss.icon) { <li><span class="vak"><i class="fa-solid" [class]="'fa-' + loss.icon"></i></span><span><b>{{ other() ? loss.other : loss.own }}</b><small>{{ loss.text }}</small></span></li> }</ul>
            <div class="stapvelden"><label appField icon="key" label="Je wachtwoord" type="password" autocomplete="current-password" [max]="72" [(value)]="password"></label></div>
            <div class="row g-2 venster-voet"><div class="col"><button type="button" class="knop licht" (click)="cancel()">Annuleren</button></div><div class="col"><button type="submit" class="knop framboos" [disabled]="busy()">Verder</button></div></div>
          </form>
        }
      }
    </dialog>
  `,
})
export class DeleteDialog {
  protected readonly account = inject(Account);
  private readonly dialogs = inject(Dialogs);
  private readonly lock = inject(Lock);
  private readonly notices = inject(Notices);
  protected readonly users = inject(Users);
  private readonly pad = viewChild(PinPad);

  protected readonly LOSSES = LOSSES;
  protected readonly isOpen = computed(() => this.dialogs.open() === 'delete');
  // null: de gebruiker verwijdert zichzelf
  protected readonly other = computed(() => {
    const user = this.users.selected();
    return user && !this.users.isMe(user) ? user : null;
  });
  protected readonly warning = computed(() => (!this.other() && this.users.isLastSuperadmin() ? 'Je bent de enige superadmin' : 'Dit kan je niet ongedaan maken'));
  protected readonly withPin = signal(false);
  protected readonly password = signal('');
  protected readonly error = signal('');
  protected readonly busy = signal(false);

  constructor() {
    effect(() => {
      this.isOpen();
      untracked(() => this.choose(false));
    });
  }

  protected choose(withPin: boolean) {
    this.withPin.set(withPin);
    this.password.set('');
    this.error.set('');
  }

  // Een stap terug: naar de gebruiker in de lijst, of naar Instellingen
  protected cancel() {
    this.dialogs.open.set(this.users.selected() ? 'users' : null);
  }

  protected close() {
    this.users.selected.set(null);
    this.dialogs.close();
  }

  // ---------- stap 1: het wachtwoord of de pincode ----------
  protected async checkPassword(event: Event) {
    event.preventDefault();
    (document.activeElement as HTMLElement | null)?.blur();
    this.error.set(this.password() ? '' : 'Vul je wachtwoord in');
    if (this.error() || this.busy()) return;
    this.busy.set(true);
    try {
      this.askAgain(await this.account.confirmWithPassword(this.password()));
    } catch (error) {
      this.error.set(messageOf(error));
    } finally {
      this.busy.set(false);
    }
  }

  protected readonly checkPin = async (pin: string) => {
    const key = await this.account.confirmWithPin(pin);
    if (key) {
      this.account.update({ failures: 0 });
      return this.askAgain(key);
    }
    const left = this.lock.countFailure();   // na te veel fouten gaat de app op slot en sluit deze pop-up
    if (left <= 0) return;
    this.error.set(`Verkeerd, nog ${left} ${left === 1 ? 'poging' : 'pogingen'}`);
    this.pad()?.shake();
  };

  // ---------- stap 2: ben je zeker? ----------
  private askAgain(key: string) {
    const other = this.other();
    this.dialogs.close();
    this.notices.ask('Ben je zeker?', { lines: [other ? `Het account van ${other.name} en alle gegevens` : 'Je account en al je gegevens', 'worden voorgoed gewist.'] }, 'Ja, verwijderen',
      () => this.remove(other, key),
      () => this.cancel());
  }

  private async remove(other: ListedUser | null, key: string) {
    this.users.selected.set(null);
    try {
      if (other) {
        await this.users.remove(other, key);
        this.dialogs.park('users');
        this.notices.success('Gebruiker verwijderd', { lines: [`Alle gegevens van ${other.name} zijn gewist.`] });
      } else {
        await this.lock.deleteAccount(key);
        this.notices.success('Account verwijderd', { lines: ['Al je gegevens zijn gewist.'] });
      }
    } catch (error) {
      this.notices.error('Verwijderen is niet gelukt', { lines: [messageOf(error)] });
    }
  }
}
