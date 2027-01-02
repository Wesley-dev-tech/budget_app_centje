import { Component, ElementRef, afterRenderEffect, computed, input, output, viewChild } from '@angular/core';
import { FaIconComponent } from '@fortawesome/angular-fontawesome';
import { ScrollHint } from '../../directives/scroll-hint';
import { Category } from '../../models/category';
import { euro, plain } from '../../services/money';
import { iconOf } from '../../services/icons';

export interface CategoryRow {
  category: Category;
  cents: number;
  percent: string;
}
const MIN_ROW = 38;   // zo hoog is een regel minstens, in pixels

// De uitgaven per categorie in een kader: icoon, naam, balk, bedrag en percentage, met onderaan het totaal.
// De regels vullen samen het kader. Passen ze er niet allemaal in, dan scrolt de lijst en staat er nooit een halve regel.
@Component({
  selector: 'app-category-table',
  imports: [FaIconComponent, ScrollHint],
  host: { class: 'kader glas cattabel', '(window:resize)': 'fit()' },
  template: `
    <div class="kopje">
      <h2>Uitgaven per categorie</h2>
      <small>{{ rows().length }} {{ rows().length === 1 ? 'categorie' : 'categorieën' }}</small>
    </div>
    <div class="catlijst" appScrollHint #list>
      @for (row of rows(); track row.category.id) {
        <button type="button" class="catrij" [attr.aria-label]="row.category.name + ': ' + euro(row.cents) + ', ' + row.percent"
                (click)="chosen.emit(row.category)">
          <span class="vak"><fa-icon [icon]="iconOf(row.category.icon)" /></span>
          <span>{{ row.category.name }}</span>
          <span class="staaf"><i [style.width.%]="width(row)"></i></span>
          <b>{{ plain(row.cents) }}</b>
          <small>{{ row.percent }}</small>
        </button>
      }
    </div>
    <div class="catsom">
      <span>Totaal</span>
      <strong>{{ euro(sum()) }}</strong>
    </div>
  `,
})
export class CategoryTable {
  rows = input.required<CategoryRow[]>();   // grootste eerst
  chosen = output<Category>();
  private list = viewChild.required<ElementRef<HTMLElement>>('list');

  iconOf = iconOf;

  sum = computed(() => this.rows().reduce((sum, row) => sum + row.cents, 0));
  euro = euro;
  plain = plain;

  constructor() {
    afterRenderEffect(() => {
      this.rows();
      this.fit();
      this.list().nativeElement.scrollTop = 0;   // een ander jaar begint bovenaan
    });
  }

  width(row: CategoryRow) {
    return row.cents ? Math.max(3, (row.cents / this.rows()[0].cents) * 100) : 0;
  }

  // De regels verdelen de hoogte van het kader
  fit() {
    const list = this.list().nativeElement;
    const visible = Math.min(this.rows().length, Math.floor(list.clientHeight / MIN_ROW));
    list.style.setProperty('--rij', list.clientHeight / Math.max(1, visible) + 'px');
  }
}
