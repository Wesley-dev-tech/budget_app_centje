import { Component, DestroyRef, ElementRef, afterNextRender, computed, inject, input, output, signal, viewChild } from '@angular/core';
import { FaIconComponent } from '@fortawesome/angular-fontawesome';
import { Occurrence } from '../../models/transaction';
import { Line } from '../../services/groups';
import { PageArrows } from '../page-arrows/page-arrows';
import { PageDots } from '../page-dots/page-dots';
import { iconOf } from '../../services/icons';

const COLUMNS = 3;
const TILE_HEIGHT = 58;   // zo hoog is een tegel minstens
const GAP = 7;

// De laatste verrichtingen als tegels van dezelfde grootte: 3 naast elkaar, voor oudere veeg je opzij of gebruik je de pijlen.
// De tegels zijn altijd even groot, ook als er nog maar een paar verrichtingen zijn.
@Component({
  selector: 'app-recent-tiles',
  imports: [FaIconComponent, PageArrows, PageDots],
  host: { class: 'recent' },
  template: `
    <div class="recentbladen rolt" #row (scroll)="update()">
      @for (tiles of pages(); track $index) {
        <div class="recentblad" [style.--rijen]="rows()">
          @for (line of tiles; track line.occurrence.id + line.occurrence.date) {
            <button type="button" class="tegel" (click)="chosen.emit(line.occurrence)">
              <small><fa-icon [icon]="iconOf(line.icon)" />{{ line.detail }}</small>
              <span>{{ line.title }}</span>
              <b [class.in]="line.occurrence.category.typeCode === 'income'">{{ line.amount }}</b>
            </button>
          }
        </div>
      }
    </div>
    <app-page-dots [count]="pages().length" [page]="page()" />
    <app-page-arrows [page]="page()" [count]="pages().length" name="verrichtingen" (moved)="turn($event)" />
  `,
})
export class RecentTiles {
  lines = input.required<Line[]>();
  chosen = output<Occurrence>();
  private row = viewChild.required<ElementRef<HTMLElement>>('row');

  iconOf = iconOf;

  page = signal(0);
  rows = signal(2);   // hoeveel rijen er in het kader passen

  pages = computed(() => {
    const size = this.rows() * COLUMNS;
    return Array.from({ length: Math.ceil(this.lines().length / size) }, (_, i) => this.lines().slice(i * size, (i + 1) * size));
  });

  constructor() {
    const host: HTMLElement = inject(ElementRef).nativeElement;
    const destroyRef = inject(DestroyRef);
    afterNextRender(() => {
      const measure = () => this.rows.set(Math.min(3, Math.max(1, Math.floor((host.clientHeight - 20 + GAP) / (TILE_HEIGHT + GAP)))));
      const observer = new ResizeObserver(measure);
      observer.observe(host);
      measure();
      destroyRef.onDestroy(() => observer.disconnect());
    });
  }

  update() {
    const row = this.row().nativeElement;
    this.page.set(Math.round(row.scrollLeft / row.clientWidth));
  }

  // Een blad verder of terug, met de pijlen op een computer
  turn(count: number) {
    const row = this.row().nativeElement;
    const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
    row.scrollTo({ left: (this.page() + count) * row.clientWidth, behavior: calm ? 'auto' : 'smooth' });
  }
}
