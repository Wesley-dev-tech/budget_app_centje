import { Component, input, output } from '@angular/core';
import { Occurrence } from '../../models/transaction';
import { Group } from '../../services/groups';

// Een lijst met verrichtingen, in groepen met een titel en een totaal (zie services/groups.ts).
// Het pijltje in een kring betekent dat het bedrag terugkomt.
@Component({
  selector: 'app-transaction-groups',
  host: { style: 'display:contents' },
  template: `
    @for (group of groups(); track group.key) {
      <section class="daggroep">
        <h3><span>{{ group.title }}</span>@if (group.total) { <b>{{ group.total }}</b> }</h3>
        @for (line of group.lines; track line.occurrence.id + line.occurrence.date) {
          <button type="button" class="regel" (click)="chosen.emit(line.occurrence)">
            <span class="vak" [class.in]="line.occurrence.category.typeCode === 'income'"><i class="fa-solid" [class]="'fa-' + line.icon"></i></span>
            <span><b>{{ line.title }}</b>
              @if (line.detail || line.occurrence.recurrence) {
                <small>{{ line.detail }}@if (line.occurrence.recurrence; as rule) { <i class="fa-solid fa-repeat" role="img" [attr.aria-label]="rule.frequencyCode === 'week' ? 'elke week' : 'elke maand'"></i> }</small>
              }
            </span>
            <span class="geld" [class.in]="line.occurrence.category.typeCode === 'income'">{{ line.amount }}</span>
          </button>
        }
      </section>
    }
  `,
})
export class TransactionGroups {
  readonly groups = input.required<Group[]>();
  readonly chosen = output<Occurrence>();
}
