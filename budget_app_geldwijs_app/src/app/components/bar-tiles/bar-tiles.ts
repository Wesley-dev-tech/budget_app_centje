import { Component, input, output } from '@angular/core';
import { plain } from '../../services/money';

export interface BarTile {
  key: string;
  name: string;
  cents: number;
  label: string;       // voor wie het scherm laat voorlezen
  isNow: boolean;      // deze maand
  bars: { height: number; isIncome: boolean }[];
}

// Twaalf tegels van dezelfde grootte, drie op een rij, elk met een naam, een bedrag en staven
@Component({
  selector: 'app-bar-tiles',
  host: { class: 'tegelrooster' },
  template: `
    @for (tile of tiles(); track tile.key) {
      <button type="button" class="staaftegel glas" [class.nu]="tile.isNow" [attr.aria-label]="tile.label" (click)="chosen.emit(tile.key)">
        <small>{{ tile.name }}</small><b>{{ tile.cents < 0 ? '- ' : '' }}{{ plain(tile.cents) }}</b>
        <span class="staven">@for (bar of tile.bars; track $index) {<i [class.in]="bar.isIncome" [style.height.%]="bar.height"></i>}</span>
      </button>
    }
  `,
})
export class BarTiles {
  readonly tiles = input.required<BarTile[]>();
  readonly chosen = output<string>();
  protected readonly plain = plain;
}
