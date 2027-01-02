import { inject } from '@angular/core';
import { CanActivateFn, Router } from '@angular/router';
import { FaceId } from '../services/face-id';
import { Lock } from '../services/lock';

// Het omgekeerde van authGuard: wie al binnen is, hoeft de aanmeldschermen niet meer te zien
export const guestGuard: CanActivateFn = async (route, state) => {
  // Eerst alles opvragen met inject(), pas daarna await
  const lock = inject(Lock);
  const faceId = inject(FaceId);
  const router = inject(Router);

  if (lock.unlocked()) {
    return router.createUrlTree(['/home']);
  }
  // De app start net: dan kiest ze zelf het juiste scherm, ook als de browser een ander adres onthield
  if (router.lastSuccessfulNavigation() === null) {
    await faceId.check();
    const first = lock.firstPage();
    return state.url === first ? true : router.createUrlTree([first]);
  }
  return true;
};
