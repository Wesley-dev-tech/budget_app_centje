import { Component, inject } from '@angular/core';
import { RouterOutlet } from '@angular/router';
import { AppHeader } from './components/app-header/app-header';
import { DeleteDialog } from './components/delete-dialog/delete-dialog';
import { FixedDialog } from './components/fixed-dialog/fixed-dialog';
import { LockScreenView } from './components/lock-screen/lock-screen';
import { NoticeDialog } from './components/notice/notice';
import { PasswordDialog } from './components/password-dialog/password-dialog';
import { PdfDialog } from './components/pdf-dialog/pdf-dialog';
import { PinDialog } from './components/pin-dialog/pin-dialog';
import { ProfileDialog } from './components/profile-dialog/profile-dialog';
import { Sheet } from './components/sheet/sheet';
import { Splash } from './components/splash/splash';
import { TabBar } from './components/tab-bar/tab-bar';
import { UsersDialog } from './components/users-dialog/users-dialog';
import { APP_NAME } from './services/brand';
import { FaceId } from './services/face-id';
import { Keyboard } from './services/keyboard';
import { Lock } from './services/lock';
import { Theme } from './services/theme';

// Het skelet van de app: header, het scherm van de route, de navigatie en helemaal onderaan de footer, met daarover de pop-ups en het slot.
// Zolang de app op slot is, is alles eronder verborgen en niet te bedienen.
@Component({
  selector: 'app-root',
  imports: [AppHeader, DeleteDialog, FixedDialog, UsersDialog, LockScreenView, NoticeDialog, PasswordDialog, PdfDialog, PinDialog, ProfileDialog, RouterOutlet, Sheet, Splash, TabBar],
  host: { '[class.dicht]': 'lock.visible()' },
  template: `
    <div class="app" [attr.inert]="lock.visible() ? '' : null">
      <header appHeader></header>
      <main class="midden-vak"><router-outlet /></main>
      <nav appTabBar></nav>
      <footer class="voet">&copy; {{ year }} {{ APP_NAME }} &middot; Designed by Wesley Bogaerts</footer>
    </div>
    <app-sheet /><app-pdf-dialog /><app-profile-dialog /><app-password-dialog /><app-pin-dialog /><app-delete-dialog /><app-fixed-dialog /><app-users-dialog /><app-notice />
    <app-lock-screen />
    <app-splash />
  `,
})
export class App {
  protected readonly lock = inject(Lock);
  protected readonly APP_NAME = APP_NAME;
  protected readonly year = new Date().getFullYear();

  constructor() {
    inject(Theme);
    inject(Keyboard).start();
    // Vraagt de iPhone om de gegevens op het toestel niet zomaar op te ruimen
    navigator.storage?.persist?.().catch(() => {});
    inject(FaceId).check().then(() => this.lock.showFirst());
  }
}
