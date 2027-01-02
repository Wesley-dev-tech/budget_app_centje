import { Component, computed, input, output } from '@angular/core';
import { FaIconComponent } from '@fortawesome/angular-fontawesome';
import { Category } from '../../models/category';
import { euro } from '../../services/money';
import { Share } from '../../services/totals';
import { iconOf } from '../../services/icons';

// De uitgaven per categorie in een pop-up: icoon, naam met een staaf, bedrag en percentage
@Component({
  selector: 'app-share-list',
  imports: [FaIconComponent],
  host: { style: 'display:contents' },
  template: `
    @for (share of shares(); track share.category!.id) {
      <button type="button" class="regel verdeel" (click)="chosen.emit(share.category!)">
        <span class="vak"><fa-icon [icon]="iconOf(share.category!.icon)" /></span>
        <span><b>{{ share.name }}</b><span class="staaf"><i [style.width.%]="width(share)"></i></span></span>
        <span class="geld">{{ euro(share.cents) }}<small>{{ share.percent }}</small></span>
      </button>
    }
  `,
})
export class ShareList {
  shares = input.required<Share[]>();
  chosen = output<Category>();

  iconOf = iconOf;

  private largest = computed(() => this.shares()[0]?.cents ?? 1);
  euro = euro;

  width(share: Share) {
    return Math.max(3, (share.cents / this.largest()) * 100);
  }
}
