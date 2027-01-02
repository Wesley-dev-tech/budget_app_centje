import { inject } from '@angular/core';
import { CanActivateFn, Router } from '@angular/router';
import { Lock } from '../services/lock';
import { LoginDraft } from '../services/login-draft';

// Een aanmeldscherm dat enkel na een vorige stap mag. Wat er nodig is, staat bij de route in data: { needs: '...' }.
// Tikt iemand zo'n adres zelf in, dan begint hij op het eerste scherm.
export const stepGuard: CanActivateFn = (route) => {
  const lock = inject(Lock);
  const draft = inject(LoginDraft);
  const router = inject(Router);

  const allowed: Record<string, boolean> = {
    email: draft.email() !== '',                  // het account is ingevuld, nu de code nog
    pin: lock.canOpen(),                          // openen met de pincode of Face ID
    password: lock.passwordChecked(),             // het wachtwoord klopte net
    recoveryCode: lock.recoveryCode() !== ''      // er is een herstelcode om te tonen
  };

  if (allowed[route.data['needs']]) {
    return true;
  }
  return router.createUrlTree([lock.unlocked() ? '/home' : lock.firstPage()]);
};
