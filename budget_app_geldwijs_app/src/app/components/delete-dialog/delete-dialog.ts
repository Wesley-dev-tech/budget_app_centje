import { Component, computed, effect, inject, signal } from '@angular/core';
import { Modal } from '../../directives/modal';
import { messageOf } from '../../services/api';
import { Dialogs } from '../../services/dialogs';
import { Lock } from '../../services/lock';
import { Field } from '../field/field';

// Het account verwijderen. Dat kan enkel met het wachtwoord, want er is geen weg terug.
@Component({
  selector: 'app-delete-dialog',
  imports: [Field, Modal],
  template: `
    <dialog class="venster" aria-labelledby="delete-title" [appModal]="isOpen()" (closed)="dialogs.close()">
      <div class="venster-kop"><span class="vak"><i class="fa-solid fa-trash-can"></i></span><div class="tekst"><h2 id="delete-title" tabindex="-1">Account verwijderen</h2><small>Dit kan je niet ongedaan maken</small></div><button type="button" class="rond sluit" aria-label="Sluiten" (click)="dialogs.close()"><i class="fa-solid fa-xmark"></i></button></div>
      <form class="venster-form" novalidate (submit)="remove($event)" (input)="error.set('')">
        <p class="uitleg">Je account, al je bedragen en je eigen categorieën verdwijnen, ook online.</p>
        <div class="lijstkader"><label appField icon="key" label="Je wachtwoord" type="password" autocomplete="current-password" [max]="72" [(value)]="password"></label></div>
        <p class="fout" role="alert">{{ error() }}</p>
        <button type="submit" class="knop framboos" [disabled]="busy()"><i class="fa-solid fa-trash-can"></i>Verwijderen</button>
      </form>
    </dialog>
  `,
})
export class DeleteDialog {
  protected readonly dialogs = inject(Dialogs);
  private readonly lock = inject(Lock);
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
    } catch (error) {
      this.error.set(messageOf(error));
    } finally {
      this.busy.set(false);
    }
  }
}
