import { Component, inject } from '@angular/core';
import { Router } from '@angular/router';
import { FaIconComponent } from '@fortawesome/angular-fontawesome';
import { faCamera, faTrashCan } from '@fortawesome/free-solid-svg-icons';
import { ProfileDraft } from '../../services/profile-draft';
import { Face } from '../face/face';

// De stap Je foto: een andere kiezen of ze wissen
@Component({
  selector: 'app-profile-picture',
  imports: [FaIconComponent, Face],
  host: { style: 'display: contents' },
  template: `
    <div class="donker fotovak"><app-face [photo]="draft.photo()" /></div>
    <div class="row g-2 venster-voet">
      <div class="col"><button type="button" class="knop licht" (click)="erase()"><fa-icon [icon]="faTrashCan" />Foto wissen</button></div>
      <div class="col"><button type="button" class="knop framboos" (click)="file.click()"><fa-icon [icon]="faCamera" />Andere foto</button></div>
    </div>
    <input type="file" accept="image/*" hidden #file (change)="choose(file)" />
  `
})
export class ProfilePicture {
  private router = inject(Router);
  draft = inject(ProfileDraft);

  faCamera = faCamera;
  faTrashCan = faTrashCan;

  async choose(file: HTMLInputElement) {
    if (await this.draft.choosePhoto(file)) {
      this.back();
    }
  }

  erase() {
    this.draft.photo.set('');
    this.back();
  }

  private back() {
    this.router.navigate(['/instellingen/gegevens']);
  }
}
