import { Component, ElementRef, afterNextRender, computed, input, output, viewChild } from '@angular/core';
import { FaIconComponent } from '@fortawesome/angular-fontawesome';
import { faPlus, faTags } from '@fortawesome/free-solid-svg-icons';
import { Category } from '../../models/category';
import { iconOf } from '../../services/icons';

const COLUMNS = 3;
const MIN_ROWS = 3;   // zo is de indeling bij inkomsten en uitgaven gelijk
const MAX_ROWS = 4;   // zijn er meer, dan scroll je

// Alle categorieen onder elkaar, in de formulieren op een computer. Op de iPhone is het een strook waar je door veegt (category-strip).
@Component({
  selector: 'app-category-grid',
  imports: [FaIconComponent],
  host: { class: 'catkeuze', role: 'group', 'aria-labelledby': 'category-title', '[class.eigen]': 'own()', '[style.--rijen]': 'rows()' },
  template: `
    <div class="kopje">
      <h3 id="category-title" aria-live="polite" [class.mis]="error()">{{ error() || title() }}</h3>
      @if (!own()) {
        <button type="button" class="alles" (click)="created.emit()">Nieuwe<fa-icon [icon]="faPlus" /></button>
      }
    </div>
    @if (own() && !categories().length) {
      <div class="cattekst">
        <span class="vak"><fa-icon [icon]="faTags" /></span>
        <b>Nog geen eigen categorieën</b>
        <p>Wat je maakt, komt hier te staan. Klik erop om het te wijzigen of te verwijderen.</p>
      </div>
    } @else {
      <div class="catrol rolt schuift" #box>
        <div class="catrooster">
          @for (category of categories(); track category.id) {
            <button type="button" class="tegel" [attr.aria-pressed]="category.id === chosen()" (click)="picked.emit(category.id)">
              <fa-icon [icon]="iconOf(category.icon)" />
              <span>{{ category.name }}</span>
            </button>
          }
          @for (empty of fillers(); track $index) {
            <span class="tegel leeg"></span>
          }
        </div>
      </div>
    }
  `,
})
export class CategoryGrid {
  categories = input.required<Category[]>();
  chosen = input.required<string | null>();
  error = input('');
  own = input(false);   // de eigen categorieen om te wijzigen, in plaats van alle om uit te kiezen
  picked = output<string>();
  created = output<void>();
  private box = viewChild<ElementRef<HTMLElement>>('box');

  faPlus = faPlus;
  faTags = faTags;
  iconOf = iconOf;

  title = computed(() => (this.own() ? 'Eigen categorieën' : 'Categorie'));
  // Hoeveel rijen er tegelijk in beeld staan
  rows = computed(() => Math.min(MAX_ROWS, Math.max(MIN_ROWS, Math.ceil(this.categories().length / COLUMNS))));
  fillers = computed(() => Array.from({ length: Math.max(this.rows(), Math.ceil(this.categories().length / COLUMNS)) * COLUMNS - this.categories().length }));

  constructor() {
    // De gekozen categorie staat meteen in beeld
    afterNextRender(() => this.box()?.nativeElement.querySelector('[aria-pressed="true"]')?.scrollIntoView({ block: 'nearest' }));
  }
}
