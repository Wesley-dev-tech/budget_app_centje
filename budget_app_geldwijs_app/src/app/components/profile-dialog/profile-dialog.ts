import { Component, OnDestroy, OnInit, computed, inject } from '@angular/core';
import { Router, RouterLink, RouterOutlet } from '@angular/router';
import { Modal } from '../../directives/modal';
import { Notices } from '../../services/notices';
import { ProfileDraft } from '../../services/profile-draft';
import { View } from '../../services/view';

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
  imports: [Modal, RouterLink, RouterOutlet],
  template: `
    <dialog class="venster" aria-labelledby="profile-title" [appModal]="notices.current() === null" (closed)="close()">
      <div class="venster-kop">
        <span class="vak"><i class="fa-solid" [class]="'fa-' + head().icon"></i></span>
        <div class="tekst">
          <h2 id="profile-title" tabindex="-1">{{ head().title }}</h2>
          <small role="status" [class.mis]="draft.errorMessage()">{{ draft.errorMessage() || head().text }}</small>
        </div>
        @if (step() === 'foto') {
          <button type="button" class="rond" aria-label="Terug" routerLink="/instellingen/gegevens"><i class="fa-solid fa-arrow-left"></i></button>
        }
        <button type="button" class="rond sluit" aria-label="Sluiten" (click)="close()"><i class="fa-solid fa-xmark"></i></button>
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
