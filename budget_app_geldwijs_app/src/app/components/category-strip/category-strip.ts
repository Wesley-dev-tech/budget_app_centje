import { Component, ElementRef, afterNextRender, computed, input, output, signal, viewChild } from '@angular/core';
import { Category } from '../../models/category';
import { PageDots } from '../page-dots/page-dots';

const PER_PAGE = 3;

// Een strook met categorieen: altijd 3 tegels naast elkaar, voor de andere veeg je opzij.
// De stippen tonen waar je bent. Zo blijven de tegels en het kader even groot, hoeveel categorieen er ook zijn.
@Component({
  selector: 'app-category-strip',
  imports: [PageDots],
  host: { class: 'kader glas strook', role: 'group', 'aria-labelledby': 'category-title', '(window:resize)': 'showChosen()' },
  template: `
    <div class="kopje"><h2 id="category-title" aria-live="polite" [class.mis]="error()">{{ error() || title() }}</h2>
      @if (own()) { <small>{{ categories().length || 'Nog geen' }} toegevoegd</small> } @else { <button type="button" class="alles" (click)="created.emit()">Nieuwe<i class="fa-solid fa-plus"></i></button> }
    </div>
    <div class="strooktegels rolt" #row (scroll)="update()">
      @for (category of categories(); track category.id) {
        <button type="button" class="tegel" [attr.aria-pressed]="category.id === chosen()" (click)="picked.emit(category.id)"><i class="fa-solid" [class]="'fa-' + category.icon"></i><span>{{ category.name }}</span></button>
      } @empty { <p class="tegel leeg">Hier komen ze te staan</p> }
      @for (empty of fillers(); track $index) { <span class="tegel leeg"></span> }
    </div>
    <app-page-dots [count]="pages()" [page]="page()" />
  `,
})
export class CategoryStrip {
  readonly categories = input.required<Category[]>();
  readonly chosen = input.required<string | null>();
  readonly error = input('');
  readonly own = input(false);   // de eigen categorieen om te wijzigen, in plaats van alle om uit te kiezen
  readonly picked = output<string>();
  readonly created = output<void>();
  private readonly row = viewChild.required<ElementRef<HTMLElement>>('row');

  protected readonly title = computed(() => (this.own() ? 'Eigen categorieën' : 'Categorie'));
  protected readonly fillers = computed(() => (this.categories().length ? Array(Math.max(0, PER_PAGE - this.categories().length)).fill(0) : []));
  protected readonly pages = computed(() => Math.max(1, Math.ceil(this.categories().length / PER_PAGE)));
  protected readonly page = signal(0);

  constructor() {
    afterNextRender(() => this.showChosen());
  }

  // De laatste bladzijde kan minder dan 3 nieuwe tegels tonen, daarom telt ook het einde van de strook
  protected update() {
    const row = this.row().nativeElement;
    const last = this.pages() - 1;
    const atEnd = row.scrollLeft >= row.scrollWidth - row.clientWidth - 2;
    this.page.set(atEnd ? last : Math.min(last, Math.round(row.scrollLeft / row.clientWidth)));
  }

  // Zorgt dat de gekozen categorie in beeld staat
  showChosen() {
    const index = this.categories().findIndex((c) => c.id === this.chosen());
    const row = this.row().nativeElement;
    const first = row.children[Math.max(0, Math.floor(index / PER_PAGE) * PER_PAGE)] as HTMLElement | undefined;
    row.scrollLeft = first?.offsetLeft ?? 0;
    this.update();
  }
}
