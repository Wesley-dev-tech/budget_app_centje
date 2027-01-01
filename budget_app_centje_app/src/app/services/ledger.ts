import { Service, computed, signal } from '@angular/core';
import { Category, TypeCode } from '../models/category';
import { Change } from '../models/change';
import { Occurrence, Transaction } from '../models/transaction';
import { addMonths, monthOf, monthsOfYear } from './dates';
import { readDevice, removeDevice, writeDevice } from './device';
import { datesIn } from './series';

export interface LedgerData {
  categories: Category[];
  transactions: Transaction[];
}

const EMPTY: LedgerData = { categories: [], transactions: [] };
// Zou een categorie ooit ontbreken, dan blijft het bedrag toch zichtbaar
const UNKNOWN: Category = { id: '', typeCode: 'expense', name: 'Andere', icon: 'ellipsis', archived: true, isStandard: false, isSavings: false };

// Het kasboek: alle categorieen en verrichtingen op dit toestel, en alles wat daaruit berekend wordt.
// Wijzigingen gaan eerst naar het toestel en daarna naar de API (sync.ts). Zo werkt de app ook zonder internet.
@Service()
export class Ledger {
  private readonly own = signal<LedgerData>(readDevice('data', EMPTY));
  private readonly example = signal<LedgerData | null>(null);   // het voorbeeld staat apart en wordt nooit bewaard

  // Wat nog naar de API moet: 'category:id' of 'transaction:id'
  private readonly waiting = signal<string[]>(readDevice('queue', []));
  readonly queue = this.waiting.asReadonly();

  readonly isExample = computed(() => this.example() !== null);
  readonly data = computed(() => this.example() ?? this.own());
  readonly ownData = this.own.asReadonly();
  readonly hasOwnTransactions = computed(() => this.own().transactions.length > 0);
  // Zonder categorieen kan je niets invullen: dan zijn de gegevens nog niet opgehaald
  readonly isReady = computed(() => this.data().categories.length > 0);

  private readonly categoryById = computed(() => new Map(this.data().categories.map((c) => [c.id, c])));
  // De verrichtingen per maand, 1 keer berekend tot er iets wijzigt
  private readonly cache = computed(() => {
    this.data();
    return new Map<string, Occurrence[]>();
  });

  category(id: string): Category | undefined {
    return this.categoryById().get(id);
  }

  transaction(id: string): Transaction | undefined {
    return this.data().transactions.find((t) => t.id === id);
  }

  // Waaruit je kan kiezen: eerst de standaardcategorieen, dan de eigen, zonder de verwijderde
  categoriesOf(type: TypeCode): Category[] {
    return this.data().categories.filter((c) => c.typeCode === type && !c.archived);
  }

  ownCategoriesOf(type: TypeCode): Category[] {
    return this.categoriesOf(type).filter((c) => !c.isStandard);
  }

  // Alle verrichtingen van een maand. Een vaste verrichting staat er zo vaak in als ze voorkomt.
  occurrencesOf(month: string): Occurrence[] {
    const known = this.cache().get(month);
    if (known) return known;
    const list: Occurrence[] = [];
    for (const transaction of this.data().transactions) {
      const category = this.category(transaction.categoryId) ?? UNKNOWN;
      const start = transaction.date;
      for (const date of datesIn(month, start, transaction.recurrence)) list.push({ ...transaction, category, start, date });
    }
    this.cache().set(month, list);
    return list;
  }

  occurrencesOfYear(year: string): Occurrence[] {
    return monthsOfYear(year).flatMap((month) => this.occurrencesOf(month));
  }

  // Hoe vaak een categorie tot en met een dag gebruikt is, en voor welk bedrag
  usageOf(categoryId: string, until: string) {
    let count = 0;
    let amountCents = 0;
    for (const t of this.data().transactions.filter((t) => t.categoryId === categoryId)) {
      for (let month = monthOf(t.date); month <= monthOf(until); month = addMonths(month, 1)) {
        const times = datesIn(month, t.date, t.recurrence).filter((date) => date <= until).length;
        count += times;
        amountCents += times * t.amountCents;
      }
    }
    return { count, amountCents };
  }

  // Voert wijzigingen uit en geeft terug wat er echt gewijzigd is, om het ongedaan te kunnen maken.
  // Gooit een fout als het toestel vol is. Dan is er niets gewijzigd.
  apply(changes: Change[]): Change[] {
    const before = this.data();
    const categories = new Map(before.categories.map((c) => [c.id, c]));
    const transactions = new Map(before.transactions.map((t) => [t.id, t]));
    const write = (change: Change) => {
      if (change.kind === 'category') {
        if (change.to) categories.set(change.id, change.to); else categories.delete(change.id);
      } else if (change.to) transactions.set(change.id, change.to); else transactions.delete(change.id);
    };
    changes.forEach(write);
    // Een verwijderde categorie die door niets meer gebruikt wordt, mag nu echt weg. De API doet hetzelfde.
    const used = new Set([...transactions.values()].map((t) => t.categoryId));
    const unused = [...categories.values()].filter((c) => c.archived && !used.has(c.id));
    const done: Change[] = [...changes, ...unused.map((c): Change => ({ kind: 'category', id: c.id, from: c, to: null }))];
    unused.forEach((c) => categories.delete(c.id));

    const data = { categories: sortCategories([...categories.values()]), transactions: [...transactions.values()] };
    if (this.isExample()) {
      this.example.set(data);
      return done;
    }
    const queue = [...new Set([...this.waiting(), ...done.map((c) => `${c.kind}:${c.id}`)])];
    this.setQueue(queue);   // eerst de wachtrij: mislukt er een van de twee, dan raakt er nooit een wijziging zoek
    this.store(data);
    return done;
  }

  // Alles vervangen door wat de API teruggeeft
  replace(data: LedgerData) {
    if (JSON.stringify(data) !== JSON.stringify(this.own())) this.store(data);
  }

  setQueue(queue: string[]) {
    writeDevice('queue', queue);
    this.waiting.set(queue);
  }

  // Afgemeld of een andere gebruiker: niets laten staan
  clear() {
    removeDevice('data', 'queue');
    this.own.set(EMPTY);
    this.waiting.set([]);
    this.example.set(null);
  }

  startExample(data: LedgerData) {
    this.example.set(data);
  }

  stopExample() {
    this.example.set(null);
  }

  private store(data: LedgerData) {
    writeDevice('data', data);
    this.own.set(data);
  }
}

// Zelfde volgorde als de API: eerst standaard, dan eigen, telkens op naam
export function sortCategories(list: Category[]) {
  return list.sort((a, b) => Number(b.isStandard) - Number(a.isStandard) || a.name.localeCompare(b.name, 'nl'));
}
