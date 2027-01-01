// Het overzicht van een maand of een jaar: wat er op elke pagina van de pdf staat
import { Occurrence } from '../models/transaction';
import { capitalize, formatDate, monthName } from './dates';
import { Column, Drawing, HEIGHT, LEFT, Mark, RIGHT, shorten } from './drawing';
import { euro } from './money';
import { Share, breakdown, total } from './totals';

export interface PdfInput {
  title: string;                                       // bv. December 2026 of 2026
  list: Occurrence[];
  months: { key: string; list: Occurrence[] }[];       // enkel bij een heel jaar
  today: string;
}

export function drawOverview({ title, list, months, today }: PdfInput): Mark[][] {
  const page = new Drawing(title);
  const income = total(list, 'income');
  const expense = total(list, 'expense');

  // De 3 bedragen bovenaan
  const width = (RIGHT - LEFT - 20) / 3;
  const totals: [string, number][] = [['Inkomsten', income], ['Uitgaven', expense], [income < expense ? 'Tekort' : 'Nog over', income - expense]];
  totals.forEach(([name, cents], i) => {
    const x = LEFT + i * (width + 10);
    const dark = i === 2;
    page.box(x, page.y, width, 52, dark ? 'wijn' : 'blos');
    page.text(name, x + width / 2, page.y + 19, { align: 'center', color: dark ? 'wit' : 'wijn' });
    page.text(euro(cents), x + width / 2, page.y + 40, { size: 16, bold: true, align: 'center', color: dark ? 'wit' : 'wijn' });
  });
  page.y += 62;

  if (months.length) {
    const columns: Column[] = [['Maand', LEFT + 8, 'left'], ['Inkomsten', 290, 'right'], ['Uitgaven', 420, 'right'], ['Saldo', RIGHT - 8, 'right']];
    page.table('Maand per maand', columns);
    months.forEach((month, i) => page.row(i, columns, (y) => {
      const incomeOfMonth = total(month.list, 'income');
      const expenseOfMonth = total(month.list, 'expense');
      page.text(capitalize(monthName(month.key)), LEFT + 8, y);
      page.text(euro(incomeOfMonth), 290, y, { align: 'right' });
      page.text(euro(expenseOfMonth), 420, y, { align: 'right' });
      page.text(euro(incomeOfMonth - expenseOfMonth), RIGHT - 8, y, { align: 'right', bold: true });
    }));
  }

  const shares: Share[] = breakdown(list);
  if (shares.length) {
    const columns: Column[] = [['Categorie', LEFT + 8, 'left'], ['Bedrag', RIGHT - 60, 'right'], ['Deel', RIGHT - 8, 'right']];
    page.table('Verdeling uitgaven', columns);
    shares.forEach((share, i) => page.row(i, columns, (y) => {
      page.text(shorten(share.name, 10, 150), LEFT + 8, y);
      page.box(210, y - 7, 200, 6, 'blos');
      page.box(210, y - 7, Math.max(1, (share.cents / shares[0].cents) * 200), 6, 'framboos');
      page.text(euro(share.cents), RIGHT - 60, y, { align: 'right' });
      page.text(share.percent, RIGHT - 8, y, { align: 'right' });
    }));
  }

  if (list.length) {
    const columns: Column[] = [['Datum', LEFT + 8, 'left'], ['Omschrijving', 110, 'left'], ['Categorie', 320, 'left'], ['Bedrag', RIGHT - 8, 'right']];
    page.table('Alle bedragen', columns);
    const oldestFirst = [...list].sort((a, b) => a.date.localeCompare(b.date) || a.createdAt.localeCompare(b.createdAt) || a.id.localeCompare(b.id));
    oldestFirst.forEach(({ date, description, category, amountCents }, i) => page.row(i, columns, (y) => {
      const isIncome = category.typeCode === 'income';
      page.text(date.split('-').reverse().join('/'), LEFT + 8, y);
      page.text(shorten(description || category.name, 10, 200), 110, y);
      page.text(shorten(category.name, 10, 130), 320, y);
      page.text((isIncome ? '+ ' : '- ') + euro(amountCents), RIGHT - 8, y, { align: 'right', bold: isIncome, color: isIncome ? 'framboos' : 'wijn' });
    }));
  }

  // Onderaan elke pagina
  page.pages.forEach((marks, i) => {
    page.select(marks);
    page.text('Gemaakt op ' + formatDate(today, { day: 'numeric', month: 'long', year: 'numeric' }), LEFT, HEIGHT - 24, { size: 9 });
    page.text(`Pagina ${i + 1} van ${page.pages.length}`, RIGHT, HEIGHT - 24, { size: 9, align: 'right' });
  });
  return page.pages;
}
