import { Routes } from '@angular/router';
import { READY } from './ready';
import { CategoryForm } from './pages/category-form/category-form';
import { ComingSoon } from './pages/coming-soon/coming-soon';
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
  { path: 'jaar', component: READY.year ? Year : ComingSoon, data: { title: 'Jaar' } },
  { path: 'instellingen', component: READY.settings ? Settings : ComingSoon, data: { title: 'Instellingen' } },
  { path: 'inkomsten', component: READY.form ? TransactionForm : ComingSoon, data: { type: 'income', title: 'Inkomsten' } },
  { path: 'uitgaven', component: READY.form ? TransactionForm : ComingSoon, data: { type: 'expense', title: 'Uitgaven' } },
  { path: 'categorie', component: READY.form ? CategoryForm : ComingSoon, data: { title: 'Categorieën' } },
  { path: '**', redirectTo: 'home' },
];
