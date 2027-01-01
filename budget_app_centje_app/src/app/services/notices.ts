import { Service, signal } from '@angular/core';

export interface Notice {
  title: string;
  text: string | null;              // een zin
  rows: [string, string][];         // of regels met naam en waarde
  icon: string;
  cancel: { label: string; run: () => void } | null;   // de linkse knop, bv. Ongedaan maken
  confirm: { label: string; run: () => void };          // de rechtse knop
  seconds: number | null;           // verdwijnt vanzelf, of null om te blijven staan
}

type Details = string | [string, string][];
const split = (details: Details) => (typeof details === 'string' ? { text: details, rows: [] } : { text: null, rows: details });
const nothing = () => {};

// De melding in het midden van het scherm. Ze verdwijnt vanzelf, een fout blijft staan tot ze gelezen is.
@Service()
export class Notices {
  readonly current = signal<Notice | null>(null);

  success(title: string, details: Details, undo?: () => void) {
    this.current.set({
      title, ...split(details), icon: 'check', confirm: { label: 'Oké', run: nothing },
      cancel: undo ? { label: 'Ongedaan maken', run: undo } : null, seconds: undo ? 6 : 3,
    });
  }

  error(title: string, text: string) {
    this.current.set({ title, ...split(text), icon: 'exclamation', confirm: { label: 'Oké', run: nothing }, cancel: null, seconds: null });
  }

  // Iets dat nog niet af is
  soon(title: string) {
    this.current.set({ title, ...split('Dit komt er binnenkort aan.'), icon: 'hourglass-half', confirm: { label: 'Oké', run: nothing }, cancel: null, seconds: 3 });
  }

  ask(title: string, text: string, label: string, run: () => void) {
    this.current.set({ title, ...split(text), icon: 'exclamation', confirm: { label, run }, cancel: { label: 'Annuleren', run: nothing }, seconds: null });
  }

  close() {
    this.current.set(null);
  }
}
