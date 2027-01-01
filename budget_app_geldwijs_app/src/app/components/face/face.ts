import { Component, input } from '@angular/core';

// De profielfoto in een cirkel, of een icoon als er geen foto is
@Component({
  selector: 'app-face',
  host: { class: 'gezicht' },
  template: `@if (photo()) { <img [src]="photo()" alt="" /> } @else { <i class="fa-solid fa-user"></i> }`,
})
export class Face {
  readonly photo = input.required<string>();
}
