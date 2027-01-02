import { Component, computed, inject, input, linkedSignal, output } from '@angular/core';
import { FrequencyCode } from '../../models/transaction';
import { Draft } from '../../services/draft';
import { datesIn } from '../../services/series';
import { Choice, ChoiceDialog } from '../choice-dialog/choice-dialog';
import { MonthCalendar } from '../month-calendar/month-calendar';

// Hoe het heet als een bedrag terugkomt
export const RHYTHM = { never: 'Nooit', week: 'Elke week', month: 'Elke maand' };

// Het venster Herhalen: hoe vaak komt het bedrag terug? De kalender toont meteen op welke dagen.
@Component({
  selector: 'app-rhythm-dialog',
  imports: [ChoiceDialog, MonthCalendar],
  template: `
    <app-choice-dialog icon="repeat" title="Herhalen" subtitle="Hoe vaak komt dit bedrag terug?" [open]="open()"
                       [choices]="choices" [(chosen)]="rhythm" (confirmed)="confirm()" (closed)="closed.emit()">
      <app-month-calendar [date]="draft.model().date" [marked]="repeated()" [readOnly]="true" />
    </app-choice-dialog>
  `
})
export class RhythmDialog {
  open = input.required<boolean>();
  closed = output<void>();

  draft = inject(Draft);

  choices: Choice<FrequencyCode | null>[] = [
    { value: null, icon: 'calendar-day', name: RHYTHM.never },
    { value: 'week', icon: 'calendar-week', name: RHYTHM.week },
    { value: 'month', icon: 'calendar', name: RHYTHM.month }
  ];

  // De keuze in het venster. Ze begint bij elk openen opnieuw met wat er in het formulier staat.
  rhythm = linkedSignal<boolean, FrequencyCode | null>({ source: this.open, computation: () => this.draft.model().rhythm });

  // De dagen waarop het bedrag met deze keuze terugkomt
  repeated = computed(() => {
    const recurrence = this.draft.recurrence(this.rhythm());
    return (month: string) => datesIn(month, this.draft.model().date, recurrence);
  });

  confirm() {
    this.draft.change({ rhythm: this.rhythm() });
    this.closed.emit();
  }
}
