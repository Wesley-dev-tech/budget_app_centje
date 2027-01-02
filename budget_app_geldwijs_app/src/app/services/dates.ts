// Rekenen met datums. Een datum is altijd tekst als JJJJ-MM-DD en een maand als JJJJ-MM, in lokale tijd.
// Zo verschuift er nooit een dag door een tijdzone.
const two = (n: number) => String(n).padStart(2, '0');
const parts = (date: string) => date.split('-').map(Number);
const toText = (date: Date) => `${date.getFullYear()}-${two(date.getMonth() + 1)}-${two(date.getDate())}`;

export const todayText = () => toText(new Date());
export const monthOf = (date: string) => date.slice(0, 7);
export const dayOf = (date: string) => Number(date.slice(8));

export function addMonths(month: string, count: number) {
  const [y, m] = parts(month);
  const total = y * 12 + m - 1 + count;
  return `${Math.floor(total / 12)}-${two((total % 12) + 1)}`;
}

export function addDays(date: string, count: number) {
  const [y, m, d] = parts(date);
  return toText(new Date(y, m - 1, d + count));
}

export const daysBetween = (from: string, to: string) => Math.round((Date.parse(to) - Date.parse(from)) / 864e5);

export function daysInMonth(month: string) {
  const [y, m] = parts(month);
  return new Date(y, m, 0).getDate();
}

// De datum van een dag in een maand. Dag 31 in een kortere maand wordt de laatste dag van die maand.
export const dayInMonth = (month: string, day: number) => `${month}-${two(Math.min(day, daysInMonth(month)))}`;

// 0 = maandag ... 6 = zondag
export function weekday(date: string) {
  const [y, m, d] = parts(date);
  return (new Date(y, m - 1, d).getDay() + 6) % 7;
}

export const monthsOfYear = (year: string) => Array.from({ length: 12 }, (_, i) => `${year}-${two(i + 1)}`);

// De weken van een maand, van maandag tot zondag en nooit buiten de maand
export function weeksOf(month: string) {
  const end = dayInMonth(month, 31);
  const weeks: { from: string; to: string }[] = [];
  for (let from = month + '-01'; from <= end;) {
    const sunday = addDays(from, 6 - weekday(from));
    const to = sunday < end ? sunday : end;
    weeks.push({ from: from, to: to });
    from = addDays(to, 1);
  }
  return weeks;
}

// Zoals op de kalender: week 1 is de week met de eerste donderdag
export function weekNumber(date: string) {
  const thursday = addDays(date, 3 - weekday(date));
  return Math.ceil((daysBetween(thursday.slice(0, 4) + '-01-01', thursday) + 1) / 7);
}

// Een datum of maand in het Nederlands, bv. formatDate('2027-01-05', { day: 'numeric', month: 'long' })
export function formatDate(date: string, options: Intl.DateTimeFormatOptions) {
  const [y, m, d] = parts(date);
  return new Date(y, m - 1, d || 1).toLocaleDateString('nl-BE', options);
}

export const capitalize = (text: string) => text.charAt(0).toUpperCase() + text.slice(1);
// Zonder puntjes, bv. Vr 4 dec
export const shortDate = (date: string, options: Intl.DateTimeFormatOptions) => capitalize(formatDate(date, options).replaceAll('.', ''));
export const monthName = (month: string) => formatDate(month, { month: 'long' });
export const monthAndYear = (month: string) => formatDate(month, { month: 'long', year: 'numeric' });
export const dayName = (date: string) => formatDate(date, { weekday: 'long', day: 'numeric', month: 'long' });
