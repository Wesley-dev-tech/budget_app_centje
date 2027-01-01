import { Service, signal } from '@angular/core';

// Waarover de melding gaat, met een icoon en vier tegels met wat erbij hoort
export interface Card {
  icon: string;
  label: string;
  name: string;
  tiles: { icon: string; label: string; value: string }[];
}

// Een zin, regels met naam en waarde, of een kaart
export type Details = string | [string, string][] | Card;

export interface Notice {
  title: string;
  text: string | null;
  rows: [string, string][];
  card: Card | null;
  icon: string;
  cancel: { label: string; run: () => void } | null;   // de linkse knop, bv. Ongedaan maken
  confirm: { label: string; run: () => void };          // de rechtse knop
}

const split = (details: Details) => ({
  text: typeof details === 'string' ? details : null,
  rows: Array.isArray(details) ? details : [],
  card: typeof details === 'string' || Array.isArray(details) ? null : details,
});
const nothing = () => {};

// De melding in het midden van het scherm. Ze blijft staan tot je op een knop tikt.
@Service()
export class Notices {
  readonly current = signal<Notice | null>(null);

  success(title: string, details: Details, undo?: () => void) {
    this.current.set({
      title, ...split(details), icon: 'check', confirm: { label: 'Oké', run: nothing },
      cancel: undo ? { label: 'Ongedaan maken', run: undo } : null,
    });
  }

  error(title: string, text: string) {
    this.current.set({ title, ...split(text), icon: 'exclamation', confirm: { label: 'Oké', run: nothing }, cancel: null });
  }

  // Iets dat nog niet af is
  soon(title: string) {
    this.current.set({ title, ...split('Dit komt er binnenkort aan.'), icon: 'hourglass-half', confirm: { label: 'Oké', run: nothing }, cancel: null });
  }

  ask(title: string, text: string, label: string, run: () => void) {
    this.current.set({ title, ...split(text), icon: 'exclamation', confirm: { label, run }, cancel: { label: 'Annuleren', run: nothing } });
  }

  close() {
    this.current.set(null);
  }
}
