import { Service, inject } from '@angular/core';
import { Router } from '@angular/router';
import { Category, TypeCode } from '../models/category';
import { Recurrence, Transaction } from '../models/transaction';
import { Clock } from './clock';
import { addDays, addMonths, dayOf, weekday } from './dates';
import { Ledger, sortCategories } from './ledger';

// Het voorbeeld voor wie nog niets invulde. Het staat apart van de eigen gegevens en wordt nooit bewaard.
@Service()
export class Example {
  private ledger = inject(Ledger);
  private clock = inject(Clock);
  private router = inject(Router);

  start() {
    const standard = this.ledger.ownData().categories.filter((c) => c.isStandard);
    this.ledger.startExample(makeExample(standard, this.clock.today()));
    this.router.navigate(['/home']);
  }

  stop() {
    this.ledger.stopExample();
  }
}

function makeExample(standard: Category[], today: string) {
  const pet: Category = { id: 'huisdier', typeCode: 'expense', name: 'Huisdier', icon: 'paw', archived: false, isStandard: false, isSavings: false };
  const categories = sortCategories([...standard, pet]);
  const transactions: Transaction[] = [];
  const months = Math.max(6, Number(today.slice(5, 7)));
  const start = addMonths(today.slice(0, 7), 1 - months);

  const put = (type: TypeCode, category: string, description: string, amount: number, date: string, frequencyCode: 'week' | 'month' | null = null) => {
    const found = categories.find((c) => c.typeCode === type && c.name === category);
    if (!found) {
      return;
    }
    const recurrence: Recurrence | null = frequencyCode && { frequencyCode: frequencyCode, dayOfMonth: frequencyCode === 'month' ? dayOf(date) : null, endDate: null };
    const id = 'voorbeeld-' + String(transactions.length).padStart(3, '0');
    transactions.push({ id: id, categoryId: found.id, amountCents: Math.round(amount * 100), description: description, date: date, recurrence: recurrence, createdAt: id });
  };

  put('income', 'Uitkering', '', 1650, start + '-04', 'month');
  put('expense', 'Sparen', 'Spaarrekening', 150, start + '-05', 'month');
  put('expense', 'Vervoer', 'Treinabonnement', 49, start + '-01', 'month');
  put('expense', 'Vrije tijd', 'Yogales', 9.5, start + '-02', 'week');
  const extraSavings: Record<number, number> = { [-5]: 50, [-3]: 75, [-2]: 40, 1: 25, 3: 75, 4: 100 };
  for (let i = 6 - months; i < 6; i++) {   // 5 is deze maand
    const month = addMonths(start, i + months - 6);
    const day = (n: number) => `${month}-${String(n).padStart(2, '0')}`;
    put('expense', 'Boodschappen', 'Supermarkt', 92.35 + i * 3.1, day(6));
    put('expense', 'Boodschappen', 'Supermarkt', 104.8 - i * 2.45, day(13));
    put('expense', 'Boodschappen', 'Bakker', 16.4, day(16));
    put('expense', 'Boodschappen', 'Supermarkt', 88.6 + i * 2, day(21));
    put('expense', 'Horeca', 'Lunch met vriendin', 27.5 + i, day(11));
    put('expense', 'Verzorging', i % 2 ? 'Kapper' : 'Make-up', i % 2 ? 58 : 34.95, day(18));
    put('expense', 'Huisdier', 'Kattenvoer', 31.2, day(9));
    if (extraSavings[i]) {
      put('expense', 'Sparen', 'Extra gespaard', extraSavings[i], day(8));
    }
    if (i % 2) {
      put('expense', 'Gezondheid', 'Apotheek', 18.75, day(12));
    }
    if (i === 2) {
      put('expense', 'Shoppen', 'Winterjas', 129.95, day(20));
    }
    if (i === 4) {
      put('expense', 'Shoppen', 'Nieuwe laptop', 899, day(24));
      put('income', 'Cadeau', 'Verjaardag', 100, day(17));
    }
    if (i === 5) {
      put('expense', 'Shoppen', 'Kerstcadeaus', 142.5, day(19));
      put('expense', 'Vrije tijd', 'Concert', 64, day(20));
      put('income', 'Terugbetaling', 'Tandarts', 38.2, day(15));
    }
  }
  // Vorige week en deze week: elke dag iets, van maandag tot zondag
  const monday = addDays(today, -weekday(today));
  const days: [string, string, number][][] = [
    [['Boodschappen', 'Supermarkt', 58.4]], [['Vervoer', 'Tanken', 46.2], ['Horeca', 'Koffie', 4.6]], [['Boodschappen', 'Bakker', 9.35]], [['Verzorging', 'Drogist', 17.9]],
    [['Horeca', 'Frietjes', 14.5]], [['Boodschappen', 'Markt', 32.1], ['Vrije tijd', 'Boek', 21.99]], [['Horeca', 'Pannenkoeken', 23.8]],
    [['Boodschappen', 'Supermarkt', 41.75], ['Huisdier', 'Kattenvoer', 12.6]], [['Vervoer', 'Tanken', 44.9]], [['Gezondheid', 'Apotheek', 13.2], ['Boodschappen', 'Bakker', 8.75]],
    [['Horeca', 'Lunch', 18.5]], [['Verzorging', 'Kapper', 38]], [['Boodschappen', 'Supermarkt', 56.3], ['Shoppen', 'Sjaal', 19.95]], [['Vrije tijd', 'Bioscoop', 24], ['Horeca', 'IJsje', 5.4]],
  ];
  days.forEach((list, i) => list.forEach(([category, description, amount]) => put('expense', category, description, amount, addDays(monday, i - 7))));
  return { categories: categories, transactions: transactions };
}
