import { Service, effect, inject, signal, untracked } from '@angular/core';
import { Category } from '../models/category';
import { Transaction } from '../models/transaction';
import { Account } from './account';
import { ApiError, api, sendJson } from './api';
import { readDevice, writeDevice } from './device';
import { Ledger } from './ledger';
import { Notices } from './notices';

type Item = { kind: string; id: string };
const BATCH = 200;

// Houdt het toestel en de database gelijk. Eerst gaat naar boven wat hier gewijzigd is, daarna komt alles terug naar beneden.
// Zonder internet blijft alles in de wachtrij staan, tot er weer verbinding is.
@Service()
export class Sync {
  private ledger = inject(Ledger);
  private account = inject(Account);
  private notices = inject(Notices);

  private running: Promise<void> | null = null;
  private next: Promise<void> | null = null;
  private timer: ReturnType<typeof setTimeout> | undefined;
  lastSync = signal<number>(readDevice('synced', 0));
  // Gaat de aanmelding verloren, dan doet lock.ts de app op slot
  sessionLost = signal(0);

  constructor() {
    // Elke wijziging gaat kort daarna naar de API
    effect(() => {
      if (this.ledger.queue().length && untracked(this.account.signedIn)) {
        this.soon();
      }
    });
    addEventListener('online', () => this.soon());
    document.addEventListener('visibilitychange', () => {
      if (!document.hidden) {
        this.soon();
      }
    });
  }

  soon() {
    clearTimeout(this.timer);
    this.timer = setTimeout(() => {
      if (this.account.signedIn()) {
        this.run().catch(() => {});
      }
    }, 400);
  }

  // Loopt er al een, dan volgt er daarna nog 1: zo is ook wat intussen gewijzigd is zeker mee
  run(): Promise<void> {
    if (this.running) {
      return (this.next ??= this.running.catch(() => {}).then(() => {
        this.next = null;
        return this.run();
      }));
    }
    return (this.running = this.exchange().finally(() => {
      this.running = null;
    }));
  }

  private async exchange() {
    try {
      await this.push();
      const [categories, transactions] = await Promise.all([
        api<Category[]>('/categories'), api<Transaction[]>('/transactions'), this.account.loadProfile(),
      ]);
      this.pull(categories, transactions);
      this.lastSync.set(Date.now());
      writeDevice('synced', this.lastSync());
    } catch (error) {
      // De aanmelding is verlopen: opnieuw aanmelden. Wat nog niet online staat, blijft op het toestel.
      if (error instanceof ApiError && error.status === 401 && this.account.signedIn()) {
        this.account.update({ signedIn: false });
        this.sessionLost.update((n) => n + 1);
      }
      throw error;
    }
  }

  private async push() {
    const items: Item[] = this.ledger.queue().map((key) => ({ kind: key.slice(0, key.indexOf(':')), id: key.slice(key.indexOf(':') + 1) }));
    // Categorieen eerst: een verrichting kan er al een gebruiken die nog niet online staat
    items.sort((a, b) => a.kind.localeCompare(b.kind));
    for (let start = 0; start < items.length; start += BATCH) {
      const batch = items.slice(start, start + BATCH);
      try {
        await this.send(batch);
      } catch (error) {
        const refused = error instanceof ApiError && [400, 404, 409].includes(error.status);
        if (!refused) {
          throw error;
        }
        await this.sendOneByOne(batch);
      }
    }
  }

  private async send(batch: Item[]) {
    const data = this.ledger.ownData();
    const sent = batch.map((item) => ({
      ...item,
      value: item.kind === 'category' ? data.categories.find((c) => c.id === item.id) ?? null : data.transactions.find((t) => t.id === item.id) ?? null,
    }));
    await sendJson('POST', '/changes', {
      categories: sent.filter((s) => s.kind === 'category').map((s) => ({ id: s.id, category: s.value })),
      transactions: sent.filter((s) => s.kind === 'transaction').map((s) => ({ id: s.id, transaction: s.value })),
    });
    // Is iets intussen opnieuw gewijzigd, dan blijft het in de wachtrij
    const now = this.ledger.ownData();
    const finished = new Set(sent
      .filter((s) => ((s.kind === 'category' ? now.categories : now.transactions) as { id: string }[]).find((x) => x.id === s.id) === (s.value ?? undefined))
      .map((s) => `${s.kind}:${s.id}`));
    this.ledger.setQueue(this.ledger.queue().filter((key) => !finished.has(key)));
  }

  // De API weigerde de groep, bv. omdat een ander toestel dezelfde categorie maakte. Dan gaat alles apart,
  // zodat 1 foute wijziging de rest niet tegenhoudt. Wat geweigerd blijft, wordt daarna vervangen door wat online staat.
  private async sendOneByOne(batch: Item[]) {
    let refused = 0;
    for (const item of batch) {
      try {
        await this.send([item]);
      } catch (error) {
        if (!(error instanceof ApiError) || ![400, 404, 409].includes(error.status)) {
          throw error;
        }
        refused++;
        this.ledger.setQueue(this.ledger.queue().filter((key) => key !== `${item.kind}:${item.id}`));
      }
    }
    if (refused) {
      this.notices.error('Niet alles is bewaard', { lines: [`${refused} ${refused === 1 ? 'wijziging is' : 'wijzigingen zijn'} geweigerd.`, 'Kijk je laatste bedragen na.'] });
    }
  }

  // Wat online staat, met daarover wat hier nog in de wachtrij zit
  private pull(categories: Category[], transactions: Transaction[]) {
    const waiting = new Set(this.ledger.queue());
    const own = this.ledger.ownData();
    const merge = <T extends { id: string }>(kind: string, online: T[], here: T[]) => [
      ...online.filter((x) => !waiting.has(`${kind}:${x.id}`)),
      ...here.filter((x) => waiting.has(`${kind}:${x.id}`)),
    ];
    this.ledger.replace({
      categories: merge('category', categories, own.categories),
      transactions: merge('transaction', transactions, own.transactions),
    });
  }
}
