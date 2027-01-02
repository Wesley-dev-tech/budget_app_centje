// De vaste indeling van elke lijst met verrichtingen: groepen met een titel en een totaal, met daaronder de bedragen.
//   byDay   een maand of korter: de dag staat er 1 keer boven
//   byMonth een heel jaar: de dag staat dan bij het bedrag zelf
//   byType  1 dag: eerst inkomsten en dan uitgaven
import { Occurrence } from '../models/transaction';
import { addDays, capitalize, dayName, formatDate, monthName, monthOf, shortDate } from './dates';
import { plain, signed } from './money';
import { balance, ofType } from './totals';

export interface Line {
  occurrence: Occurrence;
  icon: string;
  title: string;
  detail: string;
  amount: string;
}
export interface Group {
  key: string;
  title: string;
  total: string;
  lines: Line[];
}
interface Options {
  category?: boolean;     // de categorie eronder, als er ook een omschrijving is
  day?: boolean;          // de dag eronder
  withoutSign?: boolean;  // geen plus of min
  rhythm?: boolean;       // "Elke week" of "Elke maand" als er verder niets onder staat
}

function toLine(occurrence: Occurrence, options: Options): Line {
  const { category, description, recurrence, amountCents } = occurrence;
  const day = options.day ? formatDate(occurrence.date, { weekday: 'short', day: 'numeric', month: 'long' }).replace('.', '') : '';
  const detail = [day, options.category && description ? category.name : ''].filter(Boolean).join(', ');
  const rhythm = recurrence && options.rhythm ? (recurrence.frequencyCode === 'week' ? 'Elke week' : 'Elke maand') : '';
  const sign = options.withoutSign ? '' : category.typeCode === 'income' ? '+ ' : '- ';
  return { occurrence: occurrence, icon: category.icon, title: description || category.name, detail: detail || rhythm, amount: sign + plain(amountCents) };
}

function group(list: Occurrence[], keyOf: (o: Occurrence) => string, titleOf: (key: string) => string, totalOf: (list: Occurrence[]) => string, options: Options): Group[] {
  const groups = new Map<string, Occurrence[]>();
  for (const o of list) {
    groups.set(keyOf(o), [...(groups.get(keyOf(o)) ?? []), o]);
  }
  return [...groups].map(([key, items]) => ({ key: key, title: titleOf(key), total: totalOf(items), lines: items.map((o) => toLine(o, options)) }));
}

// Bij 1 bedrag is een totaal overbodig
const totalIfMore = (list: Occurrence[]) => (list.length > 1 ? signed(balance(list)) : '');

const nearDay = (date: string, today: string, other: string) => (date === today ? 'Vandaag' : date === addDays(today, -1) ? 'Gisteren' : other);

export function byDay(list: Occurrence[], today: string, options: Options = {}) {
  return group(list, (o) => o.date, (date) => nearDay(date, today, capitalize(dayName(date))), totalIfMore, options);
}

// Losse tegels zonder groep: de dag staat op de tegel zelf
export function perTile(list: Occurrence[], today: string): Line[] {
  return list.map((o) => ({ ...toLine(o, {}), detail: nearDay(o.date, today, shortDate(o.date, { weekday: 'short', day: 'numeric', month: 'short' })) }));
}

export function byMonth(list: Occurrence[], options: Options = {}) {
  const sum = (items: Occurrence[]) => (options.withoutSign ? plain(balance(items)) : signed(balance(items)));
  return group(list, (o) => monthOf(o.date), (month) => capitalize(monthName(month)), sum, { day: true, ...options });
}

export function byType(list: Occurrence[], options: Options = {}) {
  const title = (type: string) => (type === 'income' ? 'Inkomsten' : 'Uitgaven');
  return group([...ofType(list, 'income'), ...ofType(list, 'expense')], (o) => o.category.typeCode, title, totalIfMore, { category: true, ...options });
}
