import { Component, computed, effect, inject, signal } from '@angular/core';
import { Modal } from '../../directives/modal';
import { messageOf } from '../../services/api';
import { Dialogs } from '../../services/dialogs';
import { Lock } from '../../services/lock';
import { Notices } from '../../services/notices';
import { Field } from '../field/field';

// Wat er samen met het account verdwijnt
const LOSSES = [
  { name: 'Je gegevens', text: 'Naam, foto en e-mailadres', icon: 'user' },
  { name: 'Je bedragen', text: 'Alle inkomsten en uitgaven', icon: 'wallet' },
  { name: 'Je categorieën', text: 'Alles wat je zelf toevoegde', icon: 'tags' },
];

// Het account verwijderen. Dat kan enkel met het wachtwoord, want er is geen weg terug.
@Component({
  selector: 'app-delete-dialog',
  imports: [Field, Modal],
  template: `
    <dialog class="venster" aria-labelledby="delete-title" [appModal]="isOpen()" (closed)="dialogs.close()">
      <div class="venster-kop"><span class="vak"><i class="fa-solid fa-trash-can"></i></span><div class="tekst"><h2 id="delete-title" tabindex="-1">Account verwijderen</h2><small role="status" [class.mis]="error()">{{ error() || 'Dit kan je niet ongedaan maken' }}</small></div><button type="button" class="rond sluit" aria-label="Sluiten" (click)="dialogs.close()"><i class="fa-solid fa-xmark"></i></button></div>
      <form class="stapvorm" novalidate (submit)="remove($event)" (input)="error.set('')">
        <ul class="verdwijnt" aria-label="Dit verdwijnt voorgoed">@for (loss of LOSSES; track loss.name) { <li><span class="vak"><i class="fa-solid" [class]="'fa-' + loss.icon"></i></span><span><b>{{ loss.name }}</b><small>{{ loss.text }}</small></span></li> }</ul>
        <div class="stapvelden"><label appField icon="key" label="Je wachtwoord" type="password" autocomplete="current-password" [max]="72" [(value)]="password"></label></div>
        <div class="row g-2 venster-voet"><div class="col"><button type="button" class="knop licht" (click)="dialogs.close()">Annuleren</button></div><div class="col"><button type="submit" class="knop framboos" [disabled]="busy()"><i class="fa-solid fa-trash-can"></i>Verwijderen</button></div></div>
      </form>
    </dialog>
  `,
})
export class DeleteDialog {
  protected readonly dialogs = inject(Dialogs);
  private readonly lock = inject(Lock);
  private readonly notices = inject(Notices);

  protected readonly LOSSES = LOSSES;
  protected readonly isOpen = computed(() => this.dialogs.open() === 'delete');
  protected readonly password = signal('');
  protected readonly error = signal('');
  protected readonly busy = signal(false);

  constructor() {
    effect(() => {
      this.isOpen();
      this.password.set('');
      this.error.set('');
    });
  }

  protected async remove(event: Event) {
    event.preventDefault();
    (document.activeElement as HTMLElement | null)?.blur();
    this.error.set(this.password() ? '' : 'Vul je wachtwoord in');
    if (this.error() || this.busy()) return;
    this.busy.set(true);
    try {
      await this.lock.deleteAccount(this.password());
      this.dialogs.close();
      this.notices.success('Account verwijderd', { lines: ['Al je gegevens zijn gewist.'] });
    } catch (error) {
      this.error.set(messageOf(error));
    } finally {
      this.busy.set(false);
    }
  }
}
