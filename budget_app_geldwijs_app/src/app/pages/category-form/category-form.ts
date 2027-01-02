import { Component, ElementRef, afterNextRender, computed, inject, input, linkedSignal, signal, viewChild } from '@angular/core';
import { NgTemplateOutlet } from '@angular/common';
import { Router, RouterLink } from '@angular/router';
import { form, FormField, maxLength, validate } from '@angular/forms/signals';
import { FaIconComponent } from '@fortawesome/angular-fontawesome';
import { faCheck, faChevronLeft, faTags, faTrashCan, faXmark } from '@fortawesome/free-solid-svg-icons';
import { CategoryGrid } from '../../components/category-grid/category-grid';
import { CategoryStrip } from '../../components/category-strip/category-strip';
import { FormBackdrop } from '../../components/form-backdrop/form-backdrop';
import { IconPicker } from '../../components/icon-picker/icon-picker';
import { Modal } from '../../directives/modal';
import { Category, TypeCode } from '../../models/category';
import { Changes } from '../../services/changes';
import { Draft } from '../../services/draft';
import { firstError } from '../../services/form-errors';
import { ICONS, iconOf } from '../../services/icons';
import { Ledger } from '../../services/ledger';
import { Screen } from '../../services/screen';
import { NoticeText } from '../../services/notices';

// Een eigen categorie maken, wijzigen of verwijderen: de naam, de eigen categorieen en een icoon
@Component({
  selector: 'app-category-form',
  imports: [CategoryGrid, CategoryStrip, FaIconComponent, FormBackdrop, FormField, IconPicker, Modal, NgTemplateOutlet, RouterLink],
  host: { style: 'display:contents' },
  template: `
    @if (screen.isDesktop()) {
      <!-- Op een computer is het formulier een venster, met alles op 1 scherm -->
      <app-form-backdrop [url]="fromSettings() ? '/instellingen' : draft.returnTo()" />
      <dialog class="venster groot" aria-labelledby="form-title" [appModal]="true" [mustAnswer]="true" (keydown.escape)="back()">
        <div class="venster-kop">
          @if (editing() || !fromSettings()) {
            <button type="button" class="rond" aria-label="Terug" (click)="back()"><fa-icon [icon]="faChevronLeft" /></button>
          } @else {
            <span class="vak" [class.in]="type() === 'income'"><fa-icon [icon]="faTags" /></span>
          }
          <div class="tekst">
            <h2 id="form-title" tabindex="-1">Categorie {{ editing() ? 'wijzigen' : 'toevoegen' }}</h2>
            <small>Voor je {{ type() === 'income' ? 'inkomsten' : 'uitgaven' }}</small>
          </div>
          @if (fromSettings()) {
            <button type="button" class="rond sluit" aria-label="Sluiten" routerLink="/instellingen"><fa-icon [icon]="faXmark" /></button>
          }
        </div>
        <form class="grootvak" novalidate (submit)="save($event)">
          <div class="formkolom">
            <ng-container [ngTemplateOutlet]="name" />
            <app-category-grid [own]="true" [categories]="own()" [chosen]="editing()?.id ?? null" (picked)="toggle($event)" />
          </div>
          <div class="formkolom">
            <app-icon-picker [icons]="icons()" [chosen]="icon()" (picked)="icon.set($event)" />
            <ng-container [ngTemplateOutlet]="buttons" />
          </div>
        </form>
      </dialog>
    } @else {
      <form class="scherm invoer" novalidate (submit)="save($event)">
        <div class="maandbalk glas">
          <button type="button" aria-label="Terug" (click)="back()">
            <span class="gezicht"><fa-icon [icon]="faChevronLeft" /></span>
          </button>
          <h1>Categorie {{ editing() ? 'wijzigen' : 'toevoegen' }}</h1>
        </div>
        <ng-container [ngTemplateOutlet]="name" />
        <app-category-strip [own]="true" [categories]="own()" [chosen]="editing()?.id ?? null" (picked)="toggle($event)" />
        <app-icon-picker [icons]="icons()" [chosen]="icon()" (picked)="icon.set($event)" />
        <ng-container [ngTemplateOutlet]="buttons" />
      </form>
    }

    <ng-template #name>
      <label class="donker bedragtegel naamtegel">
        <fa-icon [icon]="iconOf(icon())" />
        <small id="name-error" aria-live="polite" [class.mis]="errorMessage()">{{ errorMessage() || 'Naam' }}</small>
        <span class="bedragveld">
          <input #nameInput autocomplete="off" enterkeyhint="done" placeholder="Tik om te typen" aria-label="Naam van de categorie"
                 aria-describedby="name-error" [formField]="categoryForm.name" (input)="errorMessage.set('')"
                 (keydown.enter)="finish($event)" />
          <button type="button" class="klaar" aria-label="Naam bevestigen"><fa-icon [icon]="faCheck" /></button>
        </span>
      </label>
    </ng-template>

    <ng-template #buttons>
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
    </ng-template>
  `,
})
export class CategoryForm {
  type = input.required<TypeCode>();   // uit de route
  fromSettings = input(false);          // uit de route: geopend vanuit Instellingen, of vanuit een bedrag

  ledger = inject(Ledger);
  draft = inject(Draft);
  screen = inject(Screen);
  private changes = inject(Changes);
  private router = inject(Router);
  private picker = viewChild.required(IconPicker);
  private strip = viewChild(CategoryStrip);   // enkel op de iPhone
  private nameInput = viewChild<ElementRef<HTMLInputElement>>('nameInput');

  faCheck = faCheck;
  faChevronLeft = faChevronLeft;
  faTags = faTags;
  faTrashCan = faTrashCan;
  faXmark = faXmark;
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

  constructor() {
    // Op een computer kan je meteen de naam typen. Op de iPhone zou dan het toetsenbord vanzelf openen.
    afterNextRender(() => {
      if (this.screen.isDesktop()) {
        this.nameInput()?.nativeElement.focus();
      }
    });
  }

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
      this.strip()?.showChosen();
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
