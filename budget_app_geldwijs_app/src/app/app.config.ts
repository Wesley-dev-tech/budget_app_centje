import { ApplicationConfig, inject, isDevMode, provideAppInitializer, provideBrowserGlobalErrorListeners } from '@angular/core';
import { provideRouter, withComponentInputBinding, withHashLocation } from '@angular/router';
import { provideServiceWorker } from '@angular/service-worker';
import { routes } from './app.routes';
import { DEMO } from './platform/platform';
import { AppUpdates } from './services/app-updates';

// De instellingen waarmee de app start: onverwachte fouten melden, de router met onze routes gebruiken
// en de service worker van de PWA (enkel in een productiebuild, ng serve blijft gewoon)
export const appConfig: ApplicationConfig = {
  providers: [
    provideBrowserGlobalErrorListeners(),
    provideRouter(routes, withComponentInputBinding(), ...(DEMO ? [withHashLocation()] : [])),
    // PWA: te installeren, start snel en ook zonder internet. De API gaat nooit door de cache van de service worker (ngsw-config.json).
    provideServiceWorker('ngsw-worker.js', {
      enabled: !isDevMode() && !DEMO,
      registrationStrategy: 'registerWhenStable:30000',
      // De browser vraagt ngsw-worker.js altijd aan de server, nooit aan zijn eigen cache
      updateViaCache: 'none',
    }),
    // Geïnstalleerde app: nieuwe versies zelf binnenhalen en erop overstappen (services/app-updates.ts)
    provideAppInitializer(() => inject(AppUpdates).start()),
  ]
};
