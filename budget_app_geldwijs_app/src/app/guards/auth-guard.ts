import { inject } from '@angular/core';
import { CanActivateFn, Router } from '@angular/router';
import { FaceId } from '../services/face-id';
import { Lock } from '../services/lock';

// Bewaakt de routes met de gegevens van de gebruiker: is de app op slot, dan eerst aanmelden of openen.
// Daarna gaat de app verder op de pagina die je vroeg.
export const authGuard: CanActivateFn = async (route, state) => {
  // Eerst alles opvragen met inject(), pas daarna await
  const lock = inject(Lock);
  const faceId = inject(FaceId);
  const router = inject(Router);

  if (lock.unlocked()) {
    return true;   // doorgaan naar de pagina
  }
  await faceId.check();   // kan dit toestel Face ID gebruiken?
  lock.returnTo = state.url;
  return router.createUrlTree([lock.firstPage()]);   // anders naar het eerste aanmeldscherm
};
