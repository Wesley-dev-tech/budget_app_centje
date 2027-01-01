import { Component, computed, input, output } from '@angular/core';
import { Category } from '../../models/category';
import { euro } from '../../services/money';
import { Share } from '../../services/totals';

// De uitgaven per categorie in een pop-up: icoon, naam met een staaf, bedrag en percentage
@Component({
  selector: 'app-share-list',
  host: { style: 'display:contents' },
  template: `
    @for (share of shares(); track share.category!.id) {
      <button type="button" class="regel verdeel" (click)="chosen.emit(share.category!)">
        <span class="vak"><i class="fa-solid" [class]="'fa-' + share.category!.icon"></i></span>
        <span><b>{{ share.name }}</b><span class="staaf"><i [style.width.%]="width(share)"></i></span></span>
        <span class="geld">{{ euro(share.cents) }}<small>{{ share.percent }}</small></span>
      </button>
    }
  `,
})
export class ShareList {
  readonly shares = input.required<Share[]>();
  readonly chosen = output<Category>();
  private readonly largest = computed(() => this.shares()[0]?.cents ?? 1);
  protected readonly euro = euro;

  protected width(share: Share) {
    return Math.max(3, (share.cents / this.largest()) * 100);
  }
}
