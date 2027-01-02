import { Component, ElementRef, afterNextRender, computed, input, output, signal, viewChild } from '@angular/core';
import { FaIconComponent } from '@fortawesome/angular-fontawesome';
import { CalendarBar } from '../calendar-bar/calendar-bar';
import { PageDots } from '../page-dots/page-dots';
import { iconOf } from '../../services/icons';

const PER_PAGE = 20;   // 4 rijen van 5

// Een icoon kiezen: telkens 20 tegels, voor de andere veeg je opzij of gebruik je de pijlen
@Component({
  selector: 'app-icon-picker',
  imports: [CalendarBar, FaIconComponent, PageDots],
  host: { class: 'kader glas iconenkader', role: 'group', 'aria-label': 'Icoon', '(window:resize)': 'showChosen()' },
  template: `
    <app-calendar-bar title="Icoon" unit="iconen" [atStart]="page() === 0" [atEnd]="page() === pages().length - 1" (moved)="move($event)" />
    <div class="iconenbladen rolt" #row (scroll)="update()">
      @for (icons of pages(); track $index; let sheet = $index) {
        <div class="iconenblad" [attr.inert]="sheet === page() ? null : ''">
          @for (icon of icons; track icon) {
            <button type="button" class="tegel" [attr.aria-pressed]="icon === chosen()"
                    [attr.aria-label]="'Icoon ' + (sheet * PER_PAGE + $index + 1)" (click)="picked.emit(icon)">
              <fa-icon [icon]="iconOf(icon)" />
            </button>
          }
        </div>
      }
    </div>
    <app-page-dots [count]="pages().length" [page]="page()" />
  `,
})
export class IconPicker {
  icons = input.required<string[]>();
  chosen = input.required<string>();
  picked = output<string>();
  PER_PAGE = PER_PAGE;
  private row = viewChild.required<ElementRef<HTMLElement>>('row');

  iconOf = iconOf;

  pages = computed(() => Array.from({ length: Math.ceil(this.icons().length / PER_PAGE) }, (_, i) => this.icons().slice(i * PER_PAGE, (i + 1) * PER_PAGE)));
  page = signal(0);

  constructor() {
    afterNextRender(() => this.showChosen());
  }

  update() {
    const row = this.row().nativeElement;
    this.page.set(Math.round(row.scrollLeft / row.clientWidth));
  }

  move(count: number) {
    const row = this.row().nativeElement;
    row.scrollTo({ left: (this.page() + count) * row.clientWidth, behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' });
  }

  // Zorgt dat het gekozen icoon in beeld staat
  showChosen() {
    const row = this.row().nativeElement;
    row.scrollLeft = Math.floor(Math.max(0, this.icons().indexOf(this.chosen())) / PER_PAGE) * row.clientWidth;
    this.update();
  }
}
