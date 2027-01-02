import { Component, ElementRef, afterNextRender, computed, input, output, signal, viewChild } from '@angular/core';
import { FaIconComponent } from '@fortawesome/angular-fontawesome';
import { faPlus } from '@fortawesome/free-solid-svg-icons';
import { Category } from '../../models/category';
import { PageArrows } from '../page-arrows/page-arrows';
import { PageDots } from '../page-dots/page-dots';
import { iconOf } from '../../services/icons';

const PER_PAGE = 3;

// Een strook met categorieen: altijd 3 tegels naast elkaar, voor de andere veeg je opzij of gebruik je de pijlen.
// De stippen tonen waar je bent. Zo blijven de tegels en het kader even groot, hoeveel categorieen er ook zijn.
@Component({
  selector: 'app-category-strip',
  imports: [FaIconComponent, PageArrows, PageDots],
  host: { class: 'kader glas strook', role: 'group', 'aria-labelledby': 'category-title', '(window:resize)': 'showChosen()' },
  template: `
    <div class="kopje">
      <h2 id="category-title" aria-live="polite" [class.mis]="error()">{{ error() || title() }}</h2>
      <app-page-arrows [page]="page()" [count]="pages()" name="categorieën" (moved)="turn($event)" />
      @if (own()) {
        <small>{{ categories().length || 'Nog geen' }} toegevoegd</small>
      } @else {
        <button type="button" class="alles" (click)="created.emit()">Nieuwe<fa-icon [icon]="faPlus" /></button>
      }
    </div>
    <div class="strooktegels rolt" #row (scroll)="update()">
      @for (category of categories(); track category.id) {
        <button type="button" class="tegel" [attr.aria-pressed]="category.id === chosen()" (click)="picked.emit(category.id)">
          <fa-icon [icon]="iconOf(category.icon)" />
          <span>{{ category.name }}</span>
        </button>
      } @empty {
        <p class="tegel leeg">Hier komen ze te staan</p>
      }
      @for (empty of fillers(); track $index) {
        <span class="tegel leeg"></span>
      }
    </div>
    <app-page-dots [count]="pages()" [page]="page()" />
  `,
})
export class CategoryStrip {
  categories = input.required<Category[]>();
  chosen = input.required<string | null>();
  error = input('');
  own = input(false);   // de eigen categorieen om te wijzigen, in plaats van alle om uit te kiezen
  picked = output<string>();
  created = output<void>();
  private row = viewChild.required<ElementRef<HTMLElement>>('row');

  faPlus = faPlus;
  iconOf = iconOf;

  title = computed(() => (this.own() ? 'Eigen categorieën' : 'Categorie'));
  fillers = computed(() => (this.categories().length ? Array(Math.max(0, PER_PAGE - this.categories().length)).fill(0) : []));
  pages = computed(() => Math.max(1, Math.ceil(this.categories().length / PER_PAGE)));
  page = signal(0);

  constructor() {
    afterNextRender(() => this.showChosen());
  }

  // De laatste bladzijde kan minder dan 3 nieuwe tegels tonen, daarom telt ook het einde van de strook
  update() {
    const row = this.row().nativeElement;
    const last = this.pages() - 1;
    const atEnd = row.scrollLeft >= row.scrollWidth - row.clientWidth - 2;
    this.page.set(atEnd ? last : Math.min(last, Math.round(row.scrollLeft / row.clientWidth)));
  }

  // Een bladzijde verder of terug, met de pijlen op een computer
  turn(count: number) {
    const row = this.row().nativeElement;
    const first = row.children[(this.page() + count) * PER_PAGE] as HTMLElement | undefined;
    row.scrollTo({ left: first?.offsetLeft ?? 0, behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' });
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
