import { inject } from '@angular/core';
import { CanActivateFn, Router } from '@angular/router';
import { RoleCode } from '../models/user';
import { Account } from '../services/account';

// Staat bij een venster van Instellingen: authGuard van die pagina heeft dan al gekeken of de app open is.
// De toegelaten rollen staan bij de route in data: { roles: [...] }. De API kijkt de rol bij elke vraag zelf nog eens na.
export const roleGuard: CanActivateFn = (route) => {
  const account = inject(Account);
  const router = inject(Router);

  const roles = route.data['roles'] as RoleCode[];

  if (account.hasRole(...roles)) {
    return true;
  }
  return router.createUrlTree(['/instellingen']);
};
