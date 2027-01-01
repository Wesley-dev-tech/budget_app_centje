import { Service, computed, inject, signal } from '@angular/core';
import { TypeCode } from '../models/category';
import { FrequencyCode, Occurrence } from '../models/transaction';
import { Clock } from './clock';
import { monthOf } from './dates';
import { plain } from './money';
import { Scope } from './series';
import { View } from './view';

// Wat er al ingevuld is als het formulier opent, bv. de dag waarop getikt is
export interface Prefill {
  date?: string;
  categoryId?: string;
}

// Het formulier voor inkomsten en uitgaven dat nu open staat. Het staat in een service en niet in de pagina:
// zo blijft alles ingevuld als je tussendoor een categorie maakt.
@Service()
export class Draft {
  private readonly view = inject(View);
  private readonly clock = inject(Clock);

  readonly type = signal<TypeCode>('expense');
  readonly editing = signal<Occurrence | null>(null);   // null = iets nieuws
  readonly amount = signal('');
  readonly description = signal('');
  readonly date = signal(this.clock.today());
  readonly categoryId = signal<string | null>(null);
  readonly rhythm = signal<FrequencyCode | null>(null);
  readonly scope = signal<Scope>('all');

  // Is dit een latere keer van een reeks? Dan kan je ook vanaf deze keer wijzigen.
  readonly isLater = computed(() => {
    const o = this.editing();
    if (!o?.recurrence) return false;
    return o.recurrence.frequencyCode === 'week' ? o.date > o.start : monthOf(o.date) > monthOf(o.start);
  });

  returnTo = 'home';                                     // de pagina waar je vandaan komt
  categoryFrom: 'form' | 'settings' = 'form';            // van waar je de categorieen opende

  open(type: TypeCode, editing: Occurrence | null = null, prefill: Prefill = {}) {
    this.fill(type, editing, prefill);
    this.returnTo = ['home', 'maand', 'jaar'].includes(this.view.page()) ? this.view.page() : 'home';
    this.view.go(type === 'income' ? 'inkomsten' : 'uitgaven');
  }

  fill(type: TypeCode, editing: Occurrence | null = null, prefill: Prefill = {}) {
    this.type.set(type);
    this.editing.set(editing);
    this.amount.set(editing ? plain(editing.amountCents) : '');
    this.description.set(editing?.description ?? '');
    this.date.set(prefill.date ?? editing?.date ?? this.clock.today());
    this.categoryId.set(prefill.categoryId ?? editing?.categoryId ?? null);
    this.rhythm.set(editing?.recurrence?.frequencyCode ?? null);
    this.scope.set(this.isLater() ? 'from' : 'all');
  }
}
