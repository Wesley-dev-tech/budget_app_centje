import { Component, input, output } from '@angular/core';
import { FaIconComponent } from '@fortawesome/angular-fontawesome';
import { faRepeat } from '@fortawesome/free-solid-svg-icons';
import { Occurrence } from '../../models/transaction';
import { Group } from '../../services/groups';
import { iconOf } from '../../services/icons';

// Een lijst met verrichtingen, in groepen met een titel en een totaal (zie services/groups.ts).
// Het pijltje in een kring betekent dat het bedrag terugkomt.
@Component({
  selector: 'app-transaction-groups',
  imports: [FaIconComponent],
  host: { style: 'display:contents' },
  template: `
    @for (group of groups(); track group.key) {
      <section class="daggroep">
        <h3>
          <span>{{ group.title }}</span>
          @if (group.total) {
            <b>{{ group.total }}</b>
          }
        </h3>
        @for (line of group.lines; track line.occurrence.id + line.occurrence.date) {
          <button type="button" class="regel" (click)="chosen.emit(line.occurrence)">
            <span class="vak" [class.in]="line.occurrence.category.typeCode === 'income'"><fa-icon [icon]="iconOf(line.icon)" /></span>
            <span>
              <b>{{ line.title }}</b>
              @if (line.detail || line.occurrence.recurrence) {
                <small>
                  {{ line.detail }}
                  @if (line.occurrence.recurrence; as rule) {
                    <fa-icon [icon]="faRepeat" role="img" [attr.aria-label]="rule.frequencyCode === 'week' ? 'elke week' : 'elke maand'" />
                  }
                </small>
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
  groups = input.required<Group[]>();
  chosen = output<Occurrence>();

  faRepeat = faRepeat;
  iconOf = iconOf;

}
