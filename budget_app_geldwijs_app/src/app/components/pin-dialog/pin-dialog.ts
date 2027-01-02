import { Component, computed, effect, inject, signal, untracked, viewChild } from '@angular/core';
import { Modal } from '../../directives/modal';
import { Account } from '../../services/account';
import { Dialogs } from '../../services/dialogs';
import { Lock, PIN_LENGTH } from '../../services/lock';
import { Notices } from '../../services/notices';
import { matches } from '../../services/secret';
import { PinPad } from '../pin-pad/pin-pad';

type Step = 'current' | 'new' | 'again';
const TITLES: Record<Step, string> = { current: 'Huidige pincode', new: 'Nieuwe pincode', again: 'Nog een keer' };

// Een nieuwe pincode kiezen: eerst de huidige, dan twee keer de nieuwe. Onderaan staat het automatisch vergrendelen.
@Component({
  selector: 'app-pin-dialog',
  imports: [Modal, PinPad],
  template: `
    <dialog class="venster" aria-labelledby="pin-title" [appModal]="isOpen()" (closed)="dialogs.close()">
      <div class="venster-kop"><span class="vak"><i class="fa-solid fa-lock"></i></span><div class="tekst"><h2 id="pin-title" tabindex="-1">Pincode</h2><small role="status" [class.mis]="error()">{{ error() || subtitle() }}</small></div><button type="button" class="rond sluit" aria-label="Sluiten" (click)="dialogs.close()"><i class="fa-solid fa-xmark"></i></button></div>
      @if (isOpen()) {
        <div class="pinvak">
          <app-pin-pad [flat]="true" [check]="check" (typed)="error.set('')"><span><b aria-live="polite">{{ TITLES[step()] }}</b><small>Stap {{ number() }} van {{ steps().length }}</small></span></app-pin-pad>
          <button type="button" class="keuzerij" role="switch" [attr.aria-checked]="autoLock()" (click)="account.update({ autoLock: !autoLock() })"><span class="vak"><i class="fa-solid fa-clock"></i></span><span><b>Automatisch vergrendelen</b><small>Na 1 minuut buiten de app</small></span><span class="schakel"></span></button>
        </div>
      }
    </dialog>
  `,
})
export class PinDialog {
  protected readonly dialogs = inject(Dialogs);
  protected readonly account = inject(Account);
  private readonly lock = inject(Lock);
  private readonly notices = inject(Notices);
  private readonly pad = viewChild(PinPad);
  protected readonly TITLES = TITLES;

  protected readonly isOpen = computed(() => this.dialogs.open() === 'pin');
  protected readonly autoLock = computed(() => !!this.account.current()?.autoLock);
  // Wie enkel Face ID gebruikt, heeft nog geen huidige pincode
  protected readonly steps = computed<Step[]>(() => (this.lock.hasPin() ? ['current', 'new', 'again'] : ['new', 'again']));
  protected readonly step = signal<Step>('current');
  protected readonly number = computed(() => this.steps().indexOf(this.step()) + 1);
  protected readonly subtitle = computed(() => (this.step() === 'current' ? `Een nieuwe in ${this.steps().length} stappen` : `Kies ${PIN_LENGTH} cijfers`));
  protected readonly error = signal('');
  private previous = '';
  private chosen = '';

  constructor() {
    // Elke keer opnieuw vanaf de eerste stap
    effect(() => {
      if (this.isOpen()) untracked(() => this.restart());
    });
  }

  private restart() {
    this.previous = '';
    this.chosen = '';
    this.error.set('');
    this.step.set(this.lock.hasPin() ? 'current' : 'new');
  }

  // Na het laatste cijfer van elke stap
  protected readonly check = async (pin: string) => {
    const current = this.account.current()?.pin ?? null;
    if (this.step() === 'current') {
      if (await matches(pin, current)) {
        this.account.update({ failures: 0 });
        this.previous = pin;
        return this.step.set('new');
      }
      const left = this.lock.countFailure();   // na te veel fouten gaat de app op slot en sluit deze pop-up
      return left > 0 ? this.refuse(`Verkeerd, nog ${left} ${left === 1 ? 'poging' : 'pogingen'}`) : undefined;
    }
    if (this.step() === 'new') {
      if (await matches(pin, current)) return this.refuse('Kies een andere dan je huidige');
      this.chosen = pin;
      return this.step.set('again');
    }
    if (pin !== this.chosen) {
      this.step.set('new');
      return this.refuse('Niet gelijk, kies opnieuw');
    }
    await this.account.setPin(pin, this.previous);
    this.previous = this.chosen = '';
    this.dialogs.close();
    this.notices.success('Pincode bewaard', { lines: ['Gebruik voortaan je nieuwe pincode.'] });
  };

  private refuse(message: string) {
    this.error.set(message);
    this.pad()?.shake();
  }
}
