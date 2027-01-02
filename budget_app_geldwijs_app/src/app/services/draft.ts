import { Service, computed, inject, signal } from '@angular/core';
import { Router } from '@angular/router';
import { form, maxLength, validate } from '@angular/forms/signals';
import { TypeCode } from '../models/category';
import { DraftModel } from '../models/draft-model';
import { FrequencyCode, Occurrence, Recurrence } from '../models/transaction';
import { Clock } from './clock';
import { dayOf, monthOf } from './dates';
import { parseAmount, plain } from './money';
import { datesIn } from './series';

export const MAX_DESCRIPTION = 60;

// Wat er al ingevuld is als het formulier opent, bv. de dag waarop getikt is
export interface Prefill {
  date?: string;
  categoryId?: string;
  rhythm?: FrequencyCode;
}

// Het formulier voor inkomsten en uitgaven dat nu open staat. Het staat in een service en niet in de pagina:
// zo blijft alles ingevuld als je tussendoor een categorie maakt.
@Service()
export class Draft {
  private clock = inject(Clock);
  private router = inject(Router);

  type = signal<TypeCode>('expense');
  editing = signal<Occurrence | null>(null);   // null = iets nieuws
  model = signal<DraftModel>(this.emptyModel());

  draftForm = form(this.model, (field) => {
    validate(field.amount, ({ value }) => (parseAmount(value()) ? null : { kind: 'amount', message: 'Vul een bedrag in, bijvoorbeeld 12,50' }));
    validate(field.categoryId, ({ value }) => (value() === null ? { kind: 'category', message: 'Kies een categorie' } : null));
    maxLength(field.description, MAX_DESCRIPTION);
  });

  // Is dit een latere keer van een reeks? Dan kan je ook vanaf deze keer wijzigen.
  isLater = computed(() => {
    const occurrence = this.editing();
    if (!occurrence?.recurrence) {
      return false;
    }
    return occurrence.recurrence.frequencyCode === 'week' ? occurrence.date > occurrence.start : monthOf(occurrence.date) > monthOf(occurrence.start);
  });

  returnTo = signal('/home');   // de pagina waar je vandaan komt, met het venster dat er open stond
  formUrl = '';         // het adres van het formulier, om er vanuit een categorie naar terug te keren

  private emptyModel(): DraftModel {
    return { amount: '', categoryId: null, date: this.clock.today(), description: '', rhythm: null };
  }

  // Het formulier openen: leeg om iets toe te voegen, of met een bedrag dat er al staat
  open(type: TypeCode, editing: Occurrence | null = null, prefill: Prefill = {}) {
    this.fill(type, editing, prefill);
    this.returnTo.set(this.router.url);
    const page = ['/maand', type === 'income' ? 'inkomsten' : 'uitgaven'];
    this.router.navigate(editing ? [...page, editing.id, editing.date] : page);
  }

  fill(type: TypeCode, editing: Occurrence | null = null, prefill: Prefill = {}) {
    this.type.set(type);
    this.editing.set(editing);
    this.model.set({
      amount: editing ? plain(editing.amountCents) : '',
      categoryId: prefill.categoryId ?? editing?.categoryId ?? null,
      date: prefill.date ?? editing?.date ?? this.clock.today(),
      description: editing?.description ?? '',
      rhythm: editing?.recurrence?.frequencyCode ?? prefill.rhythm ?? null
    });
  }

  // Dag 31 blijft dag 31, ook als je een keer wijzigt die op de 28ste viel
  private dayOfMonth = computed(() => {
    const old = this.editing();
    const date = this.model().date;
    return old?.recurrence?.dayOfMonth && old.date === date ? old.recurrence.dayOfMonth : dayOf(date);
  });

  // De herhaling zoals ze in de database komt, of null als het bedrag niet terugkomt
  recurrence(frequencyCode: FrequencyCode | null): Recurrence | null {
    if (frequencyCode === null) {
      return null;
    }
    return { frequencyCode: frequencyCode, dayOfMonth: frequencyCode === 'month' ? this.dayOfMonth() : null, endDate: null };
  }

  // De dagen van een maand waarop het bedrag met deze herhaling terugkomt
  datesOf(frequencyCode: FrequencyCode | null): (month: string) => string[] {
    const recurrence = this.recurrence(frequencyCode);
    return (month) => datesIn(month, this.model().date, recurrence);
  }

  // Een of meer velden wijzigen
  change(values: Partial<DraftModel>) {
    this.model.update((model) => ({ ...model, ...values }));
  }
}
