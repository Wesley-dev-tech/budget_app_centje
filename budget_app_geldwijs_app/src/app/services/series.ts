// Een vaste verrichting (elke week of elke maand) is 1 rij met een startdatum en eventueel een einddatum.
// Hier staat hoe je er een wijzigt of verwijdert: voor 1 keer, vanaf een bepaalde keer of voor de hele reeks.
import { Change } from '../models/change';
import { Occurrence, Recurrence, Transaction } from '../models/transaction';
import { addDays, addMonths, dayInMonth, daysBetween, monthOf } from './dates';

export type Scope = 'one' | 'from' | 'all';

// Op welke dagen van een maand komt iets voor? start is de eerste keer.
export function datesIn(month: string, start: string, rule: Recurrence | null): string[] {
  if (monthOf(start) > month) {
    return [];
  }
  if (!rule) {
    return monthOf(start) === month ? [start] : [];
  }
  const dates: string[] = [];
  if (rule.frequencyCode === 'week') {
    const weeks = Math.max(0, Math.ceil(daysBetween(start, month + '-01') / 7));
    for (let date = addDays(start, 7 * weeks); monthOf(date) === month; date = addDays(date, 7)) {
      dates.push(date);
    }
  } else {
    dates.push(dayInMonth(month, rule.dayOfMonth!));
  }
  return dates.filter((date) => !rule.endDate || date <= rule.endDate);
}

// Een nieuwe rij krijgt altijd een eigen id en een eigen tijdstip
export function newTransaction(values: Omit<Transaction, 'id' | 'createdAt'>): Transaction {
  const { categoryId, amountCents, description, date, recurrence } = values;
  return { id: crypto.randomUUID(), createdAt: new Date().toISOString(), categoryId: categoryId, amountCents: amountCents, description: description, date: date, recurrence: recurrence };
}

const add = (transaction: Transaction): Change => ({ kind: 'transaction', id: transaction.id, from: null, to: transaction });

// occurrence = de keer waarop getikt is, old = de bewaarde reeks, next = de nieuwe waarden of null om te verwijderen
export function changeSeries(occurrence: Occurrence, old: Transaction, next: Omit<Transaction, 'id' | 'createdAt'> | null, scope: Scope): Change[] {
  const rule = old.recurrence!;
  const weekly = rule.frequencyCode === 'week';
  const change = (to: Transaction | null): Change => ({ kind: 'transaction', id: old.id, from: old, to: to });
  // De reeks laten stoppen op een dag. Ligt die voor de eerste keer, dan blijft er niets over.
  const stopAt = (end: string) => (end >= old.date ? { ...old, recurrence: { ...rule, endDate: end } } : null);
  // Een aangepaste reeks houdt haar einddatum, tenzij ze daardoor voor haar begin zou stoppen
  const keepEnd = (t: typeof next & object) => ({
    ...t, recurrence: t.recurrence && { ...t.recurrence, endDate: rule.endDate && rule.endDate >= t.date ? rule.endDate : null },
  });
  // De laatste dag voor deze keer: bij elke week de vorige keer, bij elke maand het einde van de vorige maand
  const endBefore = (date: string) => (weekly ? addDays(date, -7) : dayInMonth(addMonths(monthOf(date), -1), 31));

  if (scope === 'all') {
    if (!next) {
      return [change(null)];
    }
    let values = next;
    if (next.recurrence) {
      const sameRhythm = (next.recurrence.frequencyCode === 'week') === weekly;
      if (next.recurrence.frequencyCode === 'week') {
        const moved = daysBetween(occurrence.date, next.date);
        if (moved === 0) {
          values = { ...next, date: old.date };
        } else if (sameRhythm && Math.abs(moved) < 7) {
          values = { ...next, date: addDays(old.date, moved) };
        }
      } else if (monthOf(next.date) === monthOf(occurrence.date)) {
        values = { ...next, date: dayInMonth(monthOf(old.date), next.recurrence.dayOfMonth!) };
      }
      values = keepEnd(values);
    }
    return [change({ ...values, id: old.id, createdAt: old.createdAt })];
  }

  if (scope === 'from') {
    let end = endBefore(occurrence.date);
    if (!next) {
      return [change(stopAt(end))];
    }
    const before = weekly ? addDays(next.date, -1) : dayInMonth(addMonths(monthOf(next.date), -1), 31);
    if (before < end) {
      end = before;
    }
    return [change(stopAt(end)), add(newTransaction(next.recurrence ? keepEnd(next) : next))];
  }

  // Alleen deze keer: de reeks splitsen rond deze week of maand
  const changes = [change(stopAt(endBefore(occurrence.date)))];
  const following = weekly ? addDays(occurrence.date, 7) : dayInMonth(addMonths(monthOf(occurrence.date), 1), rule.dayOfMonth!);
  if (!rule.endDate || rule.endDate >= following) {
    changes.push(add(newTransaction({ ...old, date: following })));
  }
  if (next) {
    changes.push(add(newTransaction({ ...next, recurrence: null })));
  }
  return changes;
}
