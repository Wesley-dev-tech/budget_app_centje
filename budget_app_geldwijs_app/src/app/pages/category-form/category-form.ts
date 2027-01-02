import { Component, computed, inject, input, linkedSignal, signal, viewChild } from '@angular/core';
import { Router } from '@angular/router';
import { form, FormField, maxLength, validate } from '@angular/forms/signals';
import { FaIconComponent } from '@fortawesome/angular-fontawesome';
import { faCheck, faChevronLeft, faTrashCan } from '@fortawesome/free-solid-svg-icons';
import { CategoryStrip } from '../../components/category-strip/category-strip';
import { IconPicker } from '../../components/icon-picker/icon-picker';
import { Category, TypeCode } from '../../models/category';
import { Changes } from '../../services/changes';
import { Draft } from '../../services/draft';
import { firstError } from '../../services/form-errors';
import { ICONS, iconOf } from '../../services/icons';
import { Ledger } from '../../services/ledger';
import { NoticeText } from '../../services/notices';

// Een eigen categorie maken, wijzigen of verwijderen: de naam, de eigen categorieen en een icoon
@Component({
  selector: 'app-category-form',
  imports: [CategoryStrip, FaIconComponent, FormField, IconPicker],
  host: { style: 'display:contents' },
  template: `
    <form class="scherm invoer" novalidate (submit)="save($event)">
      <div class="maandbalk glas">
        <button type="button" aria-label="Terug" (click)="back()">
          <span class="gezicht"><fa-icon [icon]="faChevronLeft" /></span>
        </button>
        <h1>Categorie {{ editing() ? 'wijzigen' : 'toevoegen' }}</h1>
      </div>
      <label class="donker bedragtegel naamtegel">
        <fa-icon [icon]="iconOf(icon())" />
        <small id="name-error" aria-live="polite" [class.mis]="errorMessage()">{{ errorMessage() || 'Naam' }}</small>
        <span class="bedragveld">
          <input autocomplete="off" enterkeyhint="done" placeholder="Tik om te typen" aria-label="Naam van de categorie"
                 aria-describedby="name-error" [formField]="categoryForm.name" (input)="errorMessage.set('')"
                 (keydown.enter)="finish($event)" />
          <button type="button" class="klaar" aria-label="Naam bevestigen"><fa-icon [icon]="faCheck" /></button>
        </span>
      </label>
      <app-category-strip [own]="true" [categories]="own()" [chosen]="editing()?.id ?? null" (picked)="toggle($event)" />
      <app-icon-picker [icons]="icons()" [chosen]="icon()" (picked)="icon.set($event)" />
      <div class="knoppen">
        @if (editing()) {
          <button type="button" class="knop licht" [disabled]="!ledger.isReady()" (click)="remove()">
            <fa-icon [icon]="faTrashCan" />
            Verwijderen
          </button>
        }
        <button type="submit" class="knop framboos" [disabled]="!ledger.isReady()">
          <fa-icon [icon]="faCheck" />
          Bewaren
        </button>
      </div>
    </form>
  `,
})
export class CategoryForm {
  type = input.required<TypeCode>();   // uit de route
  fromSettings = input(false);          // uit de route: geopend vanuit Instellingen, of vanuit een bedrag

  ledger = inject(Ledger);
  private draft = inject(Draft);
  private changes = inject(Changes);
  private router = inject(Router);
  private picker = viewChild.required(IconPicker);
  private strip = viewChild.required(CategoryStrip);

  faCheck = faCheck;
  faChevronLeft = faChevronLeft;
  faTrashCan = faTrashCan;
  iconOf = iconOf;

  icons = computed(() => ICONS[this.type()]);
  own = computed(() => this.ledger.ownCategoriesOf(this.type()));

  editing = signal<Category | null>(null);   // null = een nieuwe
  icon = linkedSignal(() => ICONS[this.type()][0]);

  categoryModel = signal({ name: '' });

  categoryForm = form(this.categoryModel, (field) => {
    maxLength(field.name, 14);
    validate(field.name, ({ value }) => {
      const name = value().trim();
      if (name === '') {
        return { kind: 'filled', message: 'Geef een naam' };
      }
      return this.exists(name) ? { kind: 'unique', message: 'Deze categorie bestaat al' } : null;
    });
  });
  errorMessage = signal('');

  // Is er al een andere categorie met deze naam?
  private exists(name: string) {
    return this.ledger.categoriesOf(this.type()).some((c) => c.id !== this.editing()?.id && c.name.toLowerCase() === name.toLowerCase());
  }

  // Nog eens op dezelfde tegel tikken: terug naar een nieuwe categorie
  toggle(id: string) {
    this.open(id === this.editing()?.id ? null : this.own().find((c) => c.id === id)!);
  }

  private open(category: Category | null) {
    this.editing.set(category);
    this.categoryModel.set({ name: category?.name ?? '' });
    this.icon.set(category?.icon ?? this.icons()[0]);
    this.errorMessage.set('');
    // Even wachten tot de nieuwe keuze aangeduid is
    setTimeout(() => {
      this.picker().showChosen();
      this.strip().showChosen();
    });
  }

  finish(event: Event) {
    event.preventDefault();
    (event.target as HTMLElement).blur();
  }

  back() {
    if (this.editing()) {
      this.open(null);
    } else if (this.fromSettings()) {
      this.router.navigate(['/instellingen']);
    } else {
      this.router.navigateByUrl(this.draft.formUrl || (this.type() === 'income' ? '/maand/inkomsten' : '/maand/uitgaven'));
    }
  }

  save(event: Event) {
    event.preventDefault();
    if (!this.ledger.isReady()) {
      return;
    }
    (document.activeElement as HTMLElement | null)?.blur();

    if (this.categoryForm().invalid()) {
      this.errorMessage.set(firstError(this.categoryForm));
      return;
    }

    const name = this.categoryModel().name.trim();
    const old = this.editing();
    const category: Category = old
      ? { ...old, name: name, icon: this.icon() }
      : { id: crypto.randomUUID(), typeCode: this.type(), name: name, icon: this.icon(), archived: false, isStandard: false, isSavings: false };
    const change = { kind: 'category' as const, id: category.id, from: old, to: category };
    if (!old && !this.fromSettings()) {
      // Vanuit het formulier: meteen terug, met de nieuwe categorie gekozen
      if (!this.changes.perform([change])) {
        return;
      }
      this.draft.change({ categoryId: category.id });
      this.back();
    } else if (this.changes.perform([change], old ? 'Wijziging bewaard' : 'Categorie toegevoegd', () => this.summary(category))) {
      this.open(null);
    }
  }

  // Gebruiken er nog bedragen deze categorie, dan wordt ze enkel verborgen: oude bedragen houden zo hun naam (ledger.ts)
  remove() {
    const old = this.editing()!;
    if (this.changes.perform([{ kind: 'category', id: old.id, from: old, to: { ...old, archived: true } }], 'Categorie verwijderd', () => this.summary(old))) {
      if (this.draft.model().categoryId === old.id && !this.draft.editing()) {
        this.draft.change({ categoryId: null });
      }
      this.open(null);
    }
  }

  // Wat er na de wijziging met de categorie is, ook als ze ongedaan gemaakt wordt
  private summary(category: Category): NoticeText {
    const current = this.ledger.category(category.id);
    const list = category.typeCode === 'income' ? 'inkomsten' : 'uitgaven';
    if (current && !current.archived) {
      return { lines: [`${current.name} staat bij je ${list}.`] };
    }
    return { lines: [`${category.name} staat niet meer bij je ${list}.`, ...(current ? ['Je oude bedragen blijven bewaard.'] : [])] };
  }
}
