import { Service, computed, effect, inject, signal, untracked } from '@angular/core';
import { Category, TypeCode } from '../models/category';
import { Occurrence } from '../models/transaction';
import { Clock } from './clock';
import { addDays, addMonths, capitalize, dayOf, formatDate, weekNumber, weeksOf } from './dates';
import { Draft, Prefill } from './draft';
import { Group, byDay, byMonth, byType } from './groups';
import { Ledger } from './ledger';
import { euro } from './money';
import { Notices } from './notices';
import { Share, balance, breakdown, newestFirst, ofType, total } from './totals';
import { Period, View } from './view';

export interface SheetButton {
  type: TypeCode;
  label: string;
  prefill?: Prefill;
}
// Wat er in een pop-up staat: groepen met bedragen, of de verdeling per categorie
export interface SheetContent {
  icon: string;
  type?: TypeCode;
  title: string;
  subtitle: string;
  total: string;
  empty: string;
  groups?: Group[];
  shares?: Share[];
  period?: Period;
  step?: { name: string; go: (count: number) => void };   // naar de vorige of volgende dag of week
  buttons: SheetButton[];
}
interface Sheet {
  build: () => SheetContent;   // telkens opnieuw berekend, zodat de pop-up altijd klopt na een wijziging
  scroll: number;
}

// De pop-ups met details. Open je er een vanuit een andere, dan kan je terug: ze staan op een stapel.
@Service()
export class Sheets {
  private readonly ledger = inject(Ledger);
  private readonly clock = inject(Clock);
  private readonly view = inject(View);
  private readonly draft = inject(Draft);
  private readonly notices = inject(Notices);

  private readonly stack = signal<Sheet[]>([]);
  private parked: Sheet[] = [];   // de pop-ups van waaruit een formulier geopend is
  readonly isOpen = computed(() => this.stack().length > 0);
  readonly hasPrevious = computed(() => this.stack().length > 1);
  readonly content = computed(() => this.stack().at(-1)?.build() ?? null);
  readonly current = computed(() => this.stack().at(-1)?.build ?? null);   // verandert enkel bij een andere pop-up
  readonly scroll = computed(() => this.stack().at(-1)?.scroll ?? 0);

  constructor() {
    // Terug uit het formulier, en is de melding weg: dan staan de pop-ups van daarvoor er weer
    effect(() => {
      const onPage = ['home', 'maand', 'jaar'].includes(this.view.page());
      const quiet = this.notices.current() === null;
      untracked(() => {
        if (!onPage) return;
        if (this.view.page() !== this.draft.returnTo) this.parked = [];
        if (quiet && this.parked.length) {
          this.stack.set(this.parked);
          this.parked = [];
        }
      });
    });
  }

  rememberScroll(scroll: number) {
    this.stack.update((stack) => stack.map((s, i) => (i === stack.length - 1 ? { ...s, scroll } : s)));
  }

  close() {
    this.stack.set([]);
  }

  // Via de navigatie ergens anders naartoe: dan komt er niets meer terug
  forget() {
    this.parked = [];
    this.close();
  }

  back() {
    this.stack.update((stack) => stack.slice(0, -1));
  }

  // Het formulier openen vanuit een pop-up. Die sluit, maar komt daarna terug.
  enter(type: TypeCode, occurrence: Occurrence | null = null, prefill: Prefill = {}) {
    this.parked = this.stack();
    this.close();
    this.draft.open(type, occurrence, prefill);
  }

  private show(build: () => SheetContent) {
    this.stack.update((stack) => [...stack, { build, scroll: 0 }]);
  }

  // "Elke week" staat er niet bij vanaf Home
  private get rhythm() {
    return this.view.page() !== 'home';
  }

  private groups(list: Occurrence[], period: Period, category = false) {
    const newest = newestFirst(list);
    return period.wholeYear ? byMonth(newest, { category, rhythm: this.rhythm }) : byDay(newest, this.clock.today(), { category, rhythm: this.rhythm });
  }

  openCategory(category: Category, period: Period) {
    this.show(() => {
      const list = this.view.occurrences(period);
      const now = this.ledger.category(category.id) ?? category;
      const share = breakdown(list).find((s) => s.category?.id === category.id);
      return {
        icon: now.icon, title: now.name, subtitle: this.view.nameOf(period) + (share ? ', ' + share.percent : ''), total: euro(share?.cents ?? 0),
        empty: 'Geen uitgaven meer in deze categorie.', groups: this.groups(list.filter((o) => o.categoryId === category.id), period),
        buttons: [{ type: 'expense', label: 'Toevoegen', prefill: now.archived ? {} : { categoryId: category.id } }],
      };
    });
  }

  openAllCategories(period: Period) {
    this.show(() => {
      const shares = breakdown(this.view.occurrences(period));
      const count = `${shares.length} ${shares.length === 1 ? 'categorie' : 'categorieën'}`;
      return {
        icon: 'chart-pie', title: 'Waar gaat het geld naar?', subtitle: `${this.view.nameOf(period)}, ${count}`, total: euro(shares.reduce((t, s) => t + s.cents, 0)),
        empty: 'Nog geen uitgaven.', shares, period, buttons: [{ type: 'expense', label: 'Toevoegen' }],
      };
    });
  }

  openMonth(month: string) {
    const period = { month, wholeYear: false };
    this.show(() => {
      const list = this.view.occurrences(period);
      return {
        icon: 'list-ul', title: 'Alle verrichtingen', subtitle: `${this.view.nameOf(period)}, ${list.length} in totaal`, total: euro(balance(list)),
        empty: 'Nog niets deze maand.', groups: this.groups(list, period, true),
        buttons: [{ type: 'income', label: 'Inkomsten' }, { type: 'expense', label: 'Uitgaven' }],
      };
    });
  }

  openType(type: TypeCode, period: Period) {
    const name = type === 'income' ? 'Inkomsten' : 'Uitgaven';
    this.show(() => {
      const list = ofType(this.view.occurrences(period), type);
      return {
        icon: type === 'income' ? 'plus' : 'minus', type, title: name, subtitle: this.view.nameOf(period), total: euro(total(list, type)),
        empty: `Nog geen ${name.toLowerCase()}.`, groups: this.groups(list, period, true), buttons: [{ type, label: 'Toevoegen' }],
      };
    });
  }

  openDay(date: string) {
    const day = signal(date);
    this.show(() => {
      const list = this.ledger.occurrencesOf(day().slice(0, 7)).filter((o) => o.date === day());
      return {
        icon: 'calendar-day', title: capitalize(formatDate(day(), { weekday: 'long' })), subtitle: formatDate(day(), { day: 'numeric', month: 'long', year: 'numeric' }),
        total: euro(balance(list)), empty: 'Niets op deze dag.', groups: byType(newestFirst(list), { rhythm: this.rhythm }),
        step: { name: 'dag', go: (count) => day.update((d) => addDays(d, count)) },
        buttons: [{ type: 'income', label: 'Inkomsten', prefill: { date: day() } }, { type: 'expense', label: 'Uitgaven', prefill: { date: day() } }],
      };
    });
  }

  // De uitgaven van 1 week van een maand
  openWeek(month: string, index: number) {
    const at = signal({ month, index });
    const go = (count: number) => at.update(({ month, index }) => {
      const next = index + count;
      if (next < 0) return { month: addMonths(month, -1), index: weeksOf(addMonths(month, -1)).length - 1 };
      return next < weeksOf(month).length ? { month, index: next } : { month: addMonths(month, 1), index: 0 };
    });
    this.show(() => {
      const { from, to } = weeksOf(at().month)[at().index];
      const list = this.weekExpenses(from, to);
      const long = (date: string) => formatDate(date, { day: 'numeric', month: 'long' });
      const today = this.clock.today();
      return {
        icon: 'calendar-week', title: `Week ${weekNumber(from)}`, subtitle: from === to ? long(from) : `${dayOf(from)} tot ${long(to)}`, total: euro(total(list, 'expense')),
        empty: 'Geen uitgaven in deze week.', groups: byDay(newestFirst(list), today, { category: true, rhythm: this.rhythm }), step: { name: 'week', go },
        buttons: [{ type: 'expense', label: 'Toevoegen', prefill: { date: today >= from && today <= to ? today : from } }],
      };
    });
  }

  weekExpenses(from: string, to: string) {
    return ofType(this.ledger.occurrencesOf(from.slice(0, 7)), 'expense').filter((o) => o.date >= from && o.date <= to);
  }

  // Wat er dit jaar al gespaard is, tot en met vandaag
  savings(): Occurrence[] {
    const today = this.clock.today();
    return this.ledger.occurrencesOfYear(today.slice(0, 4)).filter((o) => o.category.isSavings && o.date <= today);
  }

  openSavings() {
    this.show(() => {
      const list = this.savings();
      const category = this.ledger.data().categories.find((c) => c.isSavings);
      return {
        icon: 'piggy-bank', title: 'Gespaard', subtitle: `In ${this.clock.today().slice(0, 4)}, tot vandaag`, total: euro(total(list, 'expense')),
        empty: 'Dit jaar nog niets gespaard. Zet een bedrag bij de categorie Sparen.', groups: byMonth(newestFirst(list), { withoutSign: true, rhythm: this.rhythm }),
        buttons: [{ type: 'expense', label: 'Toevoegen', prefill: { categoryId: category?.id } }],
      };
    });
  }
}
