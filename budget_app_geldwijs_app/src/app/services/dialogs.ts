import { Service, signal } from '@angular/core';

export type DialogName = 'pdf' | 'profile' | 'password' | 'delete';

// Welke pop-up met een formulier er open staat. Zo kan ook een ander scherm ze openen, bv. na de code uit de mail.
@Service()
export class Dialogs {
  readonly open = signal<DialogName | null>(null);

  close() {
    this.open.set(null);
  }
}
