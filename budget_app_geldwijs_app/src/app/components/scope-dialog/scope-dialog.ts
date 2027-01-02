import { Component, computed, inject, input, linkedSignal, output } from '@angular/core';
import { monthName, shortDate } from '../../services/dates';
import { Draft } from '../../services/draft';
import { Scope, datesIn } from '../../services/series';
import { Choice, ChoiceDialog } from '../choice-dialog/choice-dialog';
import { MonthCalendar } from '../month-calendar/month-calendar';
import { YearMonths } from '../year-months/year-months';

// Het venster bij het wijzigen of verwijderen van iets dat terugkomt: voor welke weken of maanden geldt het?
// De kalender eronder toont meteen welke dagen of maanden dat zijn.
@Component({
  selector: 'app-scope-dialog',
  imports: [ChoiceDialog, MonthCalendar, YearMonths],
  template: `
    <app-choice-dialog [icon]="isDelete() ? 'trash-can' : 'pen'" [title]="name() + (isDelete() ? ' verwijderen' : ' wijzigen')" [subtitle]="question()"
                       [button]="isDelete() ? 'Verwijderen' : 'Bewaren'" [buttonIcon]="isDelete() ? 'trash-can' : 'check'" [open]="open()"
                       [choices]="choices()" [(chosen)]="scope" (confirmed)="confirmed.emit(scope())" (closed)="closed.emit()">
      @if (draft.editing(); as occurrence) {
        @if (isWeekly()) {
          <app-month-calendar [date]="occurrence.date" [marked]="affected()" [readOnly]="true" />
        } @else {
          <app-year-months [date]="occurrence.date" [marked]="affected()" />
        }
      }
    </app-choice-dialog>
  `
})
export class ScopeDialog {
  open = input.required<boolean>();
  name = input.required<string>();         // Inkomsten of Uitgaven
  isDelete = input.required<boolean>();
  confirmed = output<Scope>();
  closed = output<void>();

  draft = inject(Draft);

  // De keuze in het venster. Ze begint bij elk openen opnieuw bij enkel deze keer.
  scope = linkedSignal<boolean, Scope>({ source: this.open, computation: () => 'one' });

  isWeekly = computed(() => this.draft.editing()?.recurrence?.frequencyCode === 'week');
  question = computed(() => {
    const periods = this.isWeekly() ? 'weken' : 'maanden';
    return this.isDelete() ? `Welke ${periods} wil je verwijderen?` : `Voor welke ${periods} geldt dit?`;
  });

  choices = computed<Choice<Scope>[]>(() => {
    const occurrence = this.draft.editing();
    if (!occurrence?.recurrence) {
      return [];
    }
    const when = this.isWeekly() ? shortDate(occurrence.date, { day: 'numeric', month: 'short' }) : monthName(occurrence.date);
    const one: Choice<Scope> = { value: 'one', icon: 'calendar-day', name: 'Alleen ' + when };
    const later = { icon: 'forward', name: 'Vanaf ' + when };
    if (!this.draft.isLater()) {
      return [one, { ...later, value: 'all' }];
    }
    return [one, { ...later, value: 'from' }, { value: 'all', icon: 'layer-group', name: this.isWeekly() ? 'Alle weken' : 'Alle maanden' }];
  });

  // De dagen waarvoor de keuze geldt
  affected = computed(() => {
    const occurrence = this.draft.editing()!;
    const scope = this.scope();
    return (month: string) => datesIn(month, occurrence.start, occurrence.recurrence)
      .filter((date) => scope === 'all' || (scope === 'from' ? date >= occurrence.date : date === occurrence.date));
  });
}
