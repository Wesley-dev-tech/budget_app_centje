import { Component, computed, input } from '@angular/core';

// De stippen onder iets waar je door veegt: hoeveel bladzijden zijn er, en waar ben je?
@Component({
  selector: 'app-page-dots',
  host: { class: 'bladstippen', 'aria-hidden': 'true' },
  template: `@for (dot of dots(); track dot) { <i [class.aan]="dot === page()"></i> }`,
})
export class PageDots {
  readonly count = input.required<number>();
  readonly page = input.required<number>();
  protected readonly dots = computed(() => Array.from({ length: this.count() }, (_, i) => i));
}
