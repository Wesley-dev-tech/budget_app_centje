import { Routes } from '@angular/router';
import { CategoryForm } from './pages/category-form/category-form';
import { Home } from './pages/home/home';
import { Month } from './pages/month/month';
import { Settings } from './pages/settings/settings';
import { TransactionForm } from './pages/transaction-form/transaction-form';
import { Year } from './pages/year/year';

// Alle routes van de app. Er zijn geen guards: zolang de gebruiker niet aangemeld is en de app niet geopend heeft,
// ligt het slot over elke pagina (services/lock.ts) en geeft de API geen gegevens.
export const routes: Routes = [
  { path: '', redirectTo: 'home', pathMatch: 'full' },
  { path: 'home', component: Home },
  { path: 'maand', component: Month },
  { path: 'jaar', component: Year },
  { path: 'instellingen', component: Settings },
  { path: 'inkomsten', component: TransactionForm, data: { type: 'income' } },
  { path: 'uitgaven', component: TransactionForm, data: { type: 'expense' } },
  { path: 'categorie', component: CategoryForm },
  { path: '**', redirectTo: 'home' },
];
