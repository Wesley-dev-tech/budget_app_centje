import { Component, computed, inject, signal, viewChild } from '@angular/core';
import { LoginFrame } from '../../components/login-frame/login-frame';
import { PinPad } from '../../components/pin-pad/pin-pad';
import { Account } from '../../services/account';
import { Lock } from '../../services/lock';
import { matches } from '../../services/secret';

// Een pincode kiezen: twee keer dezelfde ingeven, daarna is ze bewaard en gaat de app open
@Component({
  selector: 'app-new-pin',
  imports: [LoginFrame, PinPad],
  template: `
    <app-login-frame [title]="isAgain() ? 'Nog een keer' : 'Nieuwe pincode'" [text]="isAgain() ? 'Stap 2 van 2' : 'Stap 1 van 2'">
      <app-pin-pad [check]="check" (typed)="lock.message.set('')" />
      <div class="slotknoppen" [style.visibility]="canGoBack() ? null : 'hidden'">
        <button type="button" class="knop licht" (click)="back()">Terug</button>
      </div>
    </app-login-frame>
  `
})
export class NewPin {
  private account = inject(Account);
  lock = inject(Lock);
  private pad = viewChild.required(PinPad);

  first = signal('');   // de pincode van stap 1
  isAgain = computed(() => this.first() !== '');
  // Bij een vergeten pincode is er geen scherm om naar terug te gaan: er moet een nieuwe komen
  canGoBack = computed(() => this.isAgain() || !this.lock.hasPin());

  // Een pijlfunctie als veld: het cijferklavier roept ze op na het laatste cijfer
  check = async (pin: string) => {
    if (!this.isAgain()) {
      // Na een vergeten pincode moet het een andere worden
      if (await matches(pin, this.account.current()?.pin ?? null)) {
        this.refuse('Kies een andere dan je vorige');
        return;
      }
      this.first.set(pin);
      return;
    }
    if (pin !== this.first()) {
      this.first.set('');
      this.refuse('Niet gelijk, kies opnieuw');
      return;
    }
    await this.account.setPin(pin);
    this.lock.unlock();
  };

  private refuse(message: string) {
    this.lock.message.set(message);
    this.pad().shake();
  }

  back() {
    this.lock.message.set('');
    if (this.isAgain()) {
      this.first.set('');
    } else {
      this.lock.go('/beveiligen');
    }
  }
}
