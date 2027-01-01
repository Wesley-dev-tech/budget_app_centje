import { Service, signal } from '@angular/core';

export interface Notice {
  title: string;
  text: string;
  icon: string;
  cancel: { label: string; run: () => void } | null;   // de linkse knop, bv. Ongedaan maken
  confirm: { label: string; run: () => void };          // de rechtse knop
}

const nothing = () => {};

// De melding in het midden van het scherm: overal in de app hetzelfde venster. Ze blijft staan tot je op een knop tikt.
@Service()
export class Notices {
  readonly current = signal<Notice | null>(null);

  success(title: string, text: string, undo?: () => void) {
    this.current.set({
      title, text, icon: 'check', confirm: { label: 'Oké', run: nothing },
      cancel: undo ? { label: 'Ongedaan maken', run: undo } : null,
    });
  }

  error(title: string, text: string) {
    this.current.set({ title, text, icon: 'exclamation', confirm: { label: 'Oké', run: nothing }, cancel: null });
  }

  // Iets dat nog niet af is
  soon(title: string) {
    this.current.set({ title, text: 'Dit komt er binnenkort aan.', icon: 'hourglass-half', confirm: { label: 'Oké', run: nothing }, cancel: null });
  }

  ask(title: string, text: string, label: string, run: () => void) {
    this.current.set({ title, text, icon: 'exclamation', confirm: { label, run }, cancel: { label: 'Annuleren', run: nothing } });
  }

  close() {
    this.current.set(null);
  }
}
