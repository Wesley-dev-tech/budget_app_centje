import { Component, inject } from '@angular/core';
import { RouterOutlet } from '@angular/router';
import { AppHeader } from './components/app-header/app-header';
import { NoticeDialog } from './components/notice/notice';
import { PdfDialog } from './components/pdf-dialog/pdf-dialog';
import { Sheet } from './components/sheet/sheet';
import { Splash } from './components/splash/splash';
import { TabBar } from './components/tab-bar/tab-bar';
import { APP_NAME } from './services/brand';
import { Keyboard } from './services/keyboard';
import { Lock } from './services/lock';
import { Theme } from './services/theme';
import { View } from './services/view';

// De schil van de app: de kop, de pagina die de router kiest, de navigatie en onderaan de voet, met daarboven de pop-ups.
@Component({
  selector: 'app-root',
  imports: [AppHeader, NoticeDialog, PdfDialog, RouterOutlet, Sheet, Splash, TabBar],
  template: `
    <div class="app">
      <!-- De kop, de navigatie en de voet staan er enkel als de app open is: een aanmeldscherm vult zelf het hele scherm -->
      @if (lock.unlocked() && view.isAppPage()) {
        <header appHeader></header>
      }
      <main class="midden-vak"><router-outlet /></main>
      @if (lock.unlocked() && view.isAppPage()) {
        <nav appTabBar></nav>
        <footer class="voet">&copy; {{ year }} {{ APP_NAME }} &middot; Designed by Wesley Bogaerts</footer>
      }
    </div>
    @if (lock.unlocked()) {
      <app-sheet />
      <app-pdf-dialog />
    }
    <app-notice />
    <app-splash />
  `
})
export class App {
  lock = inject(Lock);
  view = inject(View);
  APP_NAME = APP_NAME;
  year = new Date().getFullYear();

  constructor() {
    inject(Theme);
    inject(Keyboard).start();
    // Vraagt de iPhone om de gegevens op het toestel niet zomaar op te ruimen
    navigator.storage?.persist?.().catch(() => {});
  }
}
