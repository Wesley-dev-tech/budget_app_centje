import { Component, input } from '@angular/core';
import { Font, HEIGHT, Mark, Palette, Step, WIDTH } from '../../pdf/drawing';

const LOOK: Record<Font, { family: string; weight: number }> = { text: { family: 'Figtree', weight: 400 }, strong: { family: 'Figtree', weight: 600 }, title: { family: 'Quicksand', weight: 700 }, icon: { family: 'Geldwijs-Icons', weight: 400 } };

// Toont een pagina van de pdf in het klein. Het is dezelfde tekening als in het bestand zelf.
@Component({
  selector: 'app-pdf-page',
  host: { class: 'pdfblad', 'aria-hidden': 'true' },
  template: `
    <svg [attr.width]="WIDTH" [attr.height]="HEIGHT" [attr.viewBox]="'0 0 ' + WIDTH + ' ' + HEIGHT">
      @for (mark of marks(); track $index) {
        @if (mark.kind === 'text') {
          <text [attr.x]="mark.x" [attr.y]="mark.y" [attr.font-size]="mark.size" [style.font-family]="LOOK[mark.font].family" [style.font-weight]="LOOK[mark.font].weight" [style.fill]="palette()[mark.color]">{{ mark.text }}</text>
        } @else {
          <path [attr.d]="pathOf(mark.steps)" [attr.stroke-width]="mark.line" [attr.opacity]="mark.alpha" stroke-linecap="round" fill-rule="evenodd" [style.fill]="mark.line === null ? palette()[mark.color] : 'none'" [style.stroke]="mark.line === null ? 'none' : palette()[mark.color]" />
        }
      }
    </svg>
  `,
})
export class PdfPage {
  readonly marks = input.required<Mark[]>();
  readonly palette = input.required<Palette>();
  protected readonly LOOK = LOOK;
  protected readonly WIDTH = WIDTH;
  protected readonly HEIGHT = HEIGHT;

  protected pathOf(steps: Step[]) {
    return steps.map(([command, ...points]) => command + points.join(' ')).join('');
  }
}
