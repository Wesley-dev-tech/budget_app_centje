import { Component, input } from '@angular/core';
import { FaIconComponent } from '@fortawesome/angular-fontawesome';
import { faUser } from '@fortawesome/free-solid-svg-icons';

// De profielfoto in een cirkel, of een icoon als er geen foto is
@Component({
  selector: 'app-face',
  imports: [FaIconComponent],
  host: { class: 'gezicht' },
  template: `@if (photo()) { <img [src]="photo()" alt="" /> } @else { <fa-icon [icon]="faUser" /> }`,
})
export class Face {
  photo = input.required<string>();

  faUser = faUser;

}
