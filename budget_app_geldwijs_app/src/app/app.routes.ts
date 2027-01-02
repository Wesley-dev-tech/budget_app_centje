import { Routes } from '@angular/router';
import { authGuard } from './guards/auth-guard';
import { guestGuard } from './guards/guest-guard';
import { roleGuard } from './guards/role-guard';
import { stepGuard } from './guards/step-guard';
import { CategoryForm } from './pages/category-form/category-form';
import { ChooseLock } from './pages/choose-lock/choose-lock';
import { ForgotPassword } from './pages/forgot-password/forgot-password';
import { Home } from './pages/home/home';
import { Login } from './pages/login/login';
import { Month } from './pages/month/month';
import { NewPin } from './pages/new-pin/new-pin';
import { RecoveryCode } from './pages/recovery-code/recovery-code';
import { Register } from './pages/register/register';
import { RegisterCode } from './pages/register-code/register-code';
import { Settings } from './pages/settings/settings';
import { TransactionForm } from './pages/transaction-form/transaction-form';
import { Unlock } from './pages/unlock/unlock';
import { Welcome } from './pages/welcome/welcome';
import { Year } from './pages/year/year';
import { DeleteDialog } from './components/delete-dialog/delete-dialog';
import { FixedDialog } from './components/fixed-dialog/fixed-dialog';
import { PasswordDialog } from './components/password-dialog/password-dialog';
import { PinDialog } from './components/pin-dialog/pin-dialog';
import { ProfileDialog } from './components/profile-dialog/profile-dialog';
import { ProfileEmail } from './components/profile-email/profile-email';
import { ProfileName } from './components/profile-name/profile-name';
import { ProfileOverview } from './components/profile-overview/profile-overview';
import { ProfilePicture } from './components/profile-picture/profile-picture';
import { UserCode } from './components/user-code/user-code';
import { UserInvitation } from './components/user-invitation/user-invitation';
import { UserInvite } from './components/user-invite/user-invite';
import { UserList } from './components/user-list/user-list';
import { UserRescue } from './components/user-rescue/user-rescue';
import { UserRole } from './components/user-role/user-role';
import { UsersDialog } from './components/users-dialog/users-dialog';

// Alle routes van de app; de guards bepalen wie op welke pagina mag
export const routes: Routes = [
  { path: '', redirectTo: 'home', pathMatch: 'full' },

  // Aanmelden en openen: enkel zolang de app op slot is
  { path: 'welkom', component: Welcome, canActivate: [guestGuard] },
  { path: 'registreren', component: Register, canActivate: [guestGuard] },
  { path: 'registreren/code', component: RegisterCode, canActivate: [guestGuard, stepGuard], data: { needs: 'email' } },
  { path: 'login', component: Login, canActivate: [guestGuard] },
  { path: 'openen', component: Unlock, canActivate: [guestGuard, stepGuard], data: { needs: 'pin' } },
  // Hoe je de app voortaan opent: enkel net na het juiste wachtwoord, anders koos iedereen zelf een nieuwe pincode
  { path: 'beveiligen', component: ChooseLock, canActivate: [guestGuard, stepGuard], data: { needs: 'password' } },
  { path: 'beveiligen/pincode', component: NewPin, canActivate: [guestGuard, stepGuard], data: { needs: 'password' } },
  // Deze twee kan je ook openen vanuit Instellingen, dus zonder guestGuard
  { path: 'wachtwoord-vergeten', component: ForgotPassword },
  { path: 'herstelcode', component: RecoveryCode, canActivate: [stepGuard], data: { needs: 'recoveryCode' } },

  // De 4 tabs
  { path: 'home', component: Home, canActivate: [authGuard] },
  { path: 'maand', component: Month, canActivate: [authGuard] },
  { path: 'jaar', component: Year, canActivate: [authGuard] },
  // De vensters van Instellingen liggen boven de pagina: elk venster heeft een eigen route
  {
    path: 'instellingen', component: Settings, canActivate: [authGuard], children: [
      {
        path: 'gegevens', component: ProfileDialog, children: [
          { path: '', component: ProfileOverview },
          { path: 'foto', component: ProfilePicture },
          { path: 'naam', component: ProfileName },
          { path: 'email', component: ProfileEmail }
        ]
      },
      { path: 'pincode', component: PinDialog },
      { path: 'wachtwoord', component: PasswordDialog },
      { path: 'vaste-bedragen', component: FixedDialog },
      { path: 'verwijderen', component: DeleteDialog },
      // Gebruikers: enkel voor een superadmin. De vaste paden staan voor :id, anders leest de router ze als een id.
      { path: 'gebruikers/:id/verwijderen', component: DeleteDialog, canActivate: [roleGuard], data: { roles: ['superadmin'] } },
      {
        path: 'gebruikers', component: UsersDialog, canActivate: [roleGuard], data: { roles: ['superadmin'] }, children: [
          { path: '', component: UserList },
          { path: 'nieuw', component: UserInvite },
          { path: 'code', component: UserCode },
          { path: 'uitnodiging', component: UserInvitation },
          { path: ':id', component: UserRole },
          { path: ':id/herstellen', component: UserRescue }
        ]
      }
    ]
  },

  // Inkomsten en uitgaven horen bij Maand, zo blijft die tab aangeduid. Met een id en een datum wijzig je wat er al staat.
  { path: 'maand/inkomsten', component: TransactionForm, canActivate: [authGuard], data: { type: 'income' } },
  { path: 'maand/uitgaven', component: TransactionForm, canActivate: [authGuard], data: { type: 'expense' } },
  { path: 'maand/inkomsten/categorie', component: CategoryForm, canActivate: [authGuard], data: { type: 'income' } },
  { path: 'maand/uitgaven/categorie', component: CategoryForm, canActivate: [authGuard], data: { type: 'expense' } },
  { path: 'maand/inkomsten/:id/:date', component: TransactionForm, canActivate: [authGuard], data: { type: 'income' } },
  { path: 'maand/uitgaven/:id/:date', component: TransactionForm, canActivate: [authGuard], data: { type: 'expense' } },
  { path: 'instellingen/categorieen/inkomsten', component: CategoryForm, canActivate: [authGuard], data: { type: 'income', fromSettings: true } },
  { path: 'instellingen/categorieen/uitgaven', component: CategoryForm, canActivate: [authGuard], data: { type: 'expense', fromSettings: true } },

  { path: '**', redirectTo: 'home' }   // een adres dat niet bestaat
];
