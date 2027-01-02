import { Component, inject } from '@angular/core';
import { Router } from '@angular/router';
import { ProfileDraft } from '../../services/profile-draft';
import { Face } from '../face/face';

// De stap Je foto: een andere kiezen of ze wissen
@Component({
  selector: 'app-profile-picture',
  imports: [Face],
  host: { style: 'display: contents' },
  template: `
    <div class="donker fotovak"><app-face [photo]="draft.photo()" /></div>
    <div class="row g-2 venster-voet">
      <div class="col"><button type="button" class="knop licht" (click)="erase()"><i class="fa-solid fa-trash-can"></i>Foto wissen</button></div>
      <div class="col"><button type="button" class="knop framboos" (click)="file.click()"><i class="fa-solid fa-camera"></i>Andere foto</button></div>
    </div>
    <input type="file" accept="image/*" hidden #file (change)="choose(file)" />
  `
})
export class ProfilePicture {
  private router = inject(Router);
  draft = inject(ProfileDraft);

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
