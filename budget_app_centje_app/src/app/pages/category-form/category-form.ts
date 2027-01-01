import { Component, ElementRef, afterNextRender, computed, inject, signal, viewChild } from '@angular/core';
import { ScrollHint, scrollToChosen } from '../../directives/scroll-hint';
import { Category } from '../../models/category';
import { Changes } from '../../services/changes';
import { Draft } from '../../services/draft';
import { ICONS } from '../../services/icons';
import { Ledger } from '../../services/ledger';
import { View } from '../../services/view';

// Een eigen categorie maken, wijzigen of verwijderen: de naam, een icoon, en daaronder de eigen categorieen
@Component({
  selector: 'app-category-form',
  imports: [ScrollHint],
  host: { style: 'display:contents', '(window:resize)': 'fitIcons()' },
  template: `
    <form class="scherm drieluik" novalidate (submit)="save($event)">
      <section class="kader glas">
        <div class="titelrij"><button type="button" class="pijl" aria-label="Terug" (click)="back()"><i class="fa-solid fa-chevron-left"></i></button><h1>{{ editing() ? 'Categorie wijzigen' : type() === 'income' ? 'Categorie voor inkomsten' : 'Categorie voor uitgaven' }}</h1></div>
        <label class="lijstkader veldrij naamrij"><span class="vak in"><i class="fa-solid" [class]="'fa-' + icon()"></i></span><input maxlength="14" autocomplete="off" enterkeyhint="done" placeholder="Naam van de categorie" aria-label="Naam van de categorie" aria-describedby="name-error" [value]="name()" (input)="name.set($any($event.target).value); error.set('')" (keydown.enter)="finish($event)"></label>
        <div class="fout" id="name-error" role="alert">{{ error() }}</div>
      </section>
      <section class="kader glas smal groot"><fieldset class="iconenvak" aria-label="Icoon"><div class="iconen" appScrollHint #iconBox>
        @for (option of icons(); track option) {
          <input type="radio" class="btn-check" name="icon" [id]="'icon-' + option" [checked]="option === icon()" (change)="icon.set(option)"><label class="tegel" [attr.for]="'icon-' + option" [attr.aria-label]="'Icoon ' + ($index + 1)"><i class="fa-solid" [class]="'fa-' + option"></i></label>
        }
      </div></fieldset></section>
      <section class="kader glas">
        <div class="eigen"><div class="kopje"><span>Eigen categorieën</span><small>{{ own().length ? 'Tik om te wijzigen' : 'Nog geen toegevoegd' }}</small></div><div class="eigen-lijst" appScrollHint #ownBox>
          @for (category of own(); track category.id) {
            <button type="button" class="tegel" [attr.aria-pressed]="category.id === editing()?.id" [attr.aria-label]="category.name + ' wijzigen'" (click)="open(category.id === editing()?.id ? null : category)"><i class="fa-solid" [class]="'fa-' + category.icon"></i><span>{{ category.name }}</span></button>
          }
          @for (empty of fillers(); track $index) { <span class="tegel leeg"></span> }
        </div></div>
        <div class="row g-2">
          @if (editing()) { <div class="col-6"><button type="button" class="knop licht" (click)="remove()"><i class="fa-solid fa-trash-can"></i>Verwijderen</button></div> }
          <div class="col"><button type="submit" class="knop framboos" [disabled]="!ledger.isReady()"><i class="fa-solid" [class]="editing() ? 'fa-check' : 'fa-plus'"></i>{{ editing() ? 'Bewaren' : 'Categorie toevoegen' }}</button></div>
        </div>
      </section>
    </form>
  `,
})
export class CategoryForm {
  protected readonly ledger = inject(Ledger);
  private readonly draft = inject(Draft);
  private readonly changes = inject(Changes);
  private readonly view = inject(View);
  private readonly iconBox = viewChild.required<ElementRef<HTMLElement>>('iconBox');
  private readonly ownBox = viewChild.required<ElementRef<HTMLElement>>('ownBox');

  protected readonly type = this.draft.type;
  protected readonly icons = computed(() => ICONS[this.type()]);
  protected readonly own = computed(() => this.ledger.ownCategoriesOf(this.type()));
  protected readonly fillers = computed(() => Array(Math.max(6, Math.ceil(this.own().length / 3) * 3) - this.own().length).fill(0));

  protected readonly editing = signal<Category | null>(null);   // null = een nieuwe
  protected readonly name = signal('');
  protected readonly icon = signal(ICONS[this.type()][0]);
  protected readonly error = signal('');

  constructor() {
    afterNextRender(() => this.fitIcons());
  }

  // Het kader ligt vast: de rijen verdelen de hoogte, zo staat er nooit een half icoon
  protected fitIcons() {
    const box = this.iconBox().nativeElement;
    const frame = box.parentElement!;
    const width = (frame.clientWidth - 35) / 6;
    const height = frame.clientHeight + 7;
    box.style.setProperty('--rij', height / Math.max(2, Math.round(height / (width + 7))) - 7 + 'px');
    scrollToChosen(box);
  }

  protected open(category: Category | null) {
    this.editing.set(category);
    this.name.set(category?.name ?? '');
    this.icon.set(category?.icon ?? this.icons()[0]);
    this.error.set('');
    // Even wachten tot het nieuwe icoon aangeduid is
    setTimeout(() => {
      scrollToChosen(this.iconBox().nativeElement);
      scrollToChosen(this.ownBox().nativeElement);
    });
  }

  protected finish(event: Event) {
    event.preventDefault();
    (event.target as HTMLElement).blur();
  }

  protected back() {
    if (this.editing()) return this.open(null);
    this.view.go(this.draft.categoryFrom === 'settings' ? 'instellingen' : this.type() === 'income' ? 'inkomsten' : 'uitgaven');
  }

  protected save(event: Event) {
    event.preventDefault();
    if (!this.ledger.isReady()) return;
    (document.activeElement as HTMLElement | null)?.blur();
    const name = this.name().trim();
    const old = this.editing();
    const exists = this.ledger.categoriesOf(this.type()).some((c) => c.id !== old?.id && c.name.toLowerCase() === name.toLowerCase());
    this.error.set(!name ? 'Geef een naam' : exists ? 'Deze categorie bestaat al' : '');
    if (this.error()) return;

    const category: Category = old
      ? { ...old, name, icon: this.icon() }
      : { id: crypto.randomUUID(), typeCode: this.type(), name, icon: this.icon(), archived: false, isStandard: false, isSavings: false };
    const change = { kind: 'category' as const, id: category.id, from: old, to: category };
    if (!old && this.draft.categoryFrom === 'form') {
      // Vanuit het formulier: meteen terug, met de nieuwe categorie gekozen
      if (!this.changes.perform([change])) return;
      this.draft.categoryId.set(category.id);
      this.back();
    } else if (this.changes.perform([change], old ? 'Wijziging bewaard' : 'Categorie toegevoegd', this.summary(name))) {
      this.open(null);
    }
  }

  // Gebruiken er nog bedragen deze categorie, dan wordt ze enkel verborgen: oude bedragen houden zo hun naam (ledger.ts)
  protected remove() {
    const old = this.editing()!;
    if (this.changes.perform([{ kind: 'category', id: old.id, from: old, to: { ...old, archived: true } }], 'Categorie verwijderd', this.summary(old.name))) {
      if (this.draft.categoryId() === old.id && !this.draft.editing()) this.draft.categoryId.set(null);
      this.open(null);
    }
  }

  private summary(name: string): [string, string][] {
    return [['Categorie', name], ['Soort', this.type() === 'income' ? 'Inkomsten' : 'Uitgaven']];
  }
}
