import { Component, OnDestroy, OnInit, computed, inject } from '@angular/core';
import { Router, RouterLink, RouterOutlet } from '@angular/router';
import { FaIconComponent } from '@fortawesome/angular-fontawesome';
import { faArrowLeft, faXmark } from '@fortawesome/free-solid-svg-icons';
import { Modal } from '../../directives/modal';
import { Notices } from '../../services/notices';
import { ProfileDraft } from '../../services/profile-draft';
import { View } from '../../services/view';
import { iconOf } from '../../services/icons';

// De kop bij elke stap in het adres: gegevens, gegevens/foto, gegevens/naam en gegevens/email
const HEADS: Record<string, { icon: string; title: string; text: string }> = {
  foto: { icon: 'camera', title: 'Je foto', text: 'Kies een andere of wis ze' },
  naam: { icon: 'pen', title: 'Naam', text: 'Hoe mogen we je noemen?' },
  email: { icon: 'envelope', title: 'E-mailadres', text: 'Waarmee je je aanmeldt' }
};
const OVERVIEW = { icon: 'user', title: 'Mijn gegevens', text: 'Tik op een tegel om te wijzigen' };

// Het venster Mijn gegevens: je foto, naam, e-mailadres en thema. Hier staat enkel de kop.
// Elke stap eronder is een eigen component met een eigen route (zie app.routes.ts).
@Component({
  selector: 'app-profile-dialog',
  imports: [FaIconComponent, Modal, RouterLink, RouterOutlet],
  template: `
    <dialog class="venster" aria-labelledby="profile-title" [appModal]="notices.current() === null" (closed)="close()">
      <div class="venster-kop">
        <span class="vak"><fa-icon [icon]="iconOf(head().icon)" /></span>
        <div class="tekst">
          <h2 id="profile-title" tabindex="-1">{{ head().title }}</h2>
          <small role="status" [class.mis]="draft.errorMessage()">{{ draft.errorMessage() || head().text }}</small>
        </div>
        @if (step() === 'foto') {
          <button type="button" class="rond" aria-label="Terug" routerLink="/instellingen/gegevens"><fa-icon [icon]="faArrowLeft" /></button>
        }
        <button type="button" class="rond sluit" aria-label="Sluiten" (click)="close()"><fa-icon [icon]="faXmark" /></button>
      </div>
      <router-outlet />
    </dialog>
  `
})
export class ProfileDialog implements OnInit, OnDestroy {
  private router = inject(Router);
  private view = inject(View);
  draft = inject(ProfileDraft);
  notices = inject(Notices);

  faArrowLeft = faArrowLeft;
  faXmark = faXmark;
  iconOf = iconOf;

  step = computed(() => this.view.url().split('/')[3] ?? '');
  head = computed(() => HEADS[this.step()] ?? OVERVIEW);

  ngOnInit() {
    this.draft.start();
  }

  ngOnDestroy() {
    this.draft.stop();
  }

  close() {
    this.router.navigate(['/instellingen']);
  }
}
