import { Component, computed, inject, signal, viewChild } from '@angular/core';
import { CategoryStrip } from '../../components/category-strip/category-strip';
import { IconPicker } from '../../components/icon-picker/icon-picker';
import { Category } from '../../models/category';
import { Changes } from '../../services/changes';
import { Clock } from '../../services/clock';
import { Draft } from '../../services/draft';
import { ICONS } from '../../services/icons';
import { Ledger } from '../../services/ledger';
import { euro } from '../../services/money';
import { Card } from '../../services/notices';
import { View } from '../../services/view';

// Een eigen categorie maken, wijzigen of verwijderen: de naam, de eigen categorieen en een icoon
@Component({
  selector: 'app-category-form',
  imports: [CategoryStrip, IconPicker],
  host: { style: 'display:contents' },
  template: `
    <form class="scherm invoer" novalidate (submit)="save($event)">
      <div class="maandbalk glas"><button type="button" aria-label="Terug" (click)="back()"><span class="gezicht"><i class="fa-solid fa-chevron-left"></i></span></button><h1>Categorie {{ editing() ? 'wijzigen' : 'toevoegen' }}</h1></div>
      <label class="donker bedragtegel naamtegel"><i class="fa-solid" [class]="'fa-' + icon()"></i><small id="name-error" aria-live="polite" [class.mis]="error()">{{ error() || 'Naam' }}</small>
        <span class="bedragveld"><input maxlength="14" autocomplete="off" enterkeyhint="done" placeholder="Tik om te typen" aria-label="Naam van de categorie" aria-describedby="name-error" [value]="name()" (input)="name.set($any($event.target).value); error.set('')" (keydown.enter)="finish($event)"><button type="button" class="klaar" aria-label="Naam bevestigen"><i class="fa-solid fa-check"></i></button></span>
      </label>
      <app-category-strip [own]="true" [categories]="own()" [chosen]="editing()?.id ?? null" (picked)="toggle($event)" />
      <app-icon-picker [icons]="icons()" [chosen]="icon()" (picked)="icon.set($event)" />
      <div class="knoppen">
        @if (editing()) { <button type="button" class="knop licht" [disabled]="!ledger.isReady()" (click)="remove()"><i class="fa-solid fa-trash-can"></i>Verwijderen</button> }
        <button type="submit" class="knop framboos" [disabled]="!ledger.isReady()"><i class="fa-solid fa-check"></i>Bewaren</button>
      </div>
    </form>
  `,
})
export class CategoryForm {
  protected readonly ledger = inject(Ledger);
  private readonly draft = inject(Draft);
  private readonly changes = inject(Changes);
  private readonly view = inject(View);
  private readonly clock = inject(Clock);
  private readonly picker = viewChild.required(IconPicker);
  private readonly strip = viewChild.required(CategoryStrip);

  protected readonly type = this.draft.type;
  protected readonly icons = computed(() => ICONS[this.type()]);
  protected readonly own = computed(() => this.ledger.ownCategoriesOf(this.type()));

  protected readonly editing = signal<Category | null>(null);   // null = een nieuwe
  protected readonly name = signal('');
  protected readonly icon = signal(ICONS[this.type()][0]);
  protected readonly error = signal('');

  // Nog eens op dezelfde tegel tikken: terug naar een nieuwe categorie
  protected toggle(id: string) {
    this.open(id === this.editing()?.id ? null : this.own().find((c) => c.id === id)!);
  }

  private open(category: Category | null) {
    this.editing.set(category);
    this.name.set(category?.name ?? '');
    this.icon.set(category?.icon ?? this.icons()[0]);
    this.error.set('');
    // Even wachten tot de nieuwe keuze aangeduid is
    setTimeout(() => {
      this.picker().showChosen();
      this.strip().showChosen();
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
    } else if (this.changes.perform([change], old ? 'Wijziging bewaard' : 'Categorie toegevoegd', () => this.summary(category))) {
      this.open(null);
    }
  }

  // Gebruiken er nog bedragen deze categorie, dan wordt ze enkel verborgen: oude bedragen houden zo hun naam (ledger.ts)
  protected remove() {
    const old = this.editing()!;
    if (this.changes.perform([{ kind: 'category', id: old.id, from: old, to: { ...old, archived: true } }], 'Categorie verwijderd', () => this.summary(old))) {
      if (this.draft.categoryId() === old.id && !this.draft.editing()) this.draft.categoryId.set(null);
      this.open(null);
    }
  }

  // De categorie zoals ze er na de wijziging uitziet, met wat ermee gebeurd is
  private summary(category: Category): Card {
    const { name, icon } = this.ledger.category(category.id) ?? category;
    const { count, amountCents } = this.ledger.usageOf(category.id, this.clock.today());
    const isIncome = category.typeCode === 'income';
    return {
      icon, name, label: 'Categorie',
      tiles: [
        { icon: isIncome ? 'plus' : 'minus', label: 'Soort', value: isIncome ? 'Inkomsten' : 'Uitgaven' },
        { icon: 'list-ul', label: 'Categorieën', value: `${this.own().length} eigen` },
        { icon: 'repeat', label: 'Gebruikt', value: count ? `${count} keer` : 'Nog niet' },
        { icon: 'coins', label: 'Totaal', value: euro(amountCents) },
      ],
    };
  }
}
