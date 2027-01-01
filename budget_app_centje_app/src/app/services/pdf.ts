// Maakt het overzicht als pdf, zonder externe bibliotheek en ook zonder internet.
// Een pdf is een tekstbestand met genummerde objecten. De letters (Helvetica) zitten in elke pdf-lezer.
import { Occurrence } from '../models/transaction';
import { capitalize, formatDate, monthName } from './dates';
import { euro } from './money';
import { Share, breakdown, total } from './totals';

// De breedte van elk teken in duizendsten, om netjes uit te lijnen
const DIGITS = Array(10).fill(556);
const REGULAR = [278, 278, 355, 556, 556, 889, 667, 191, 333, 333, 389, 584, 278, 333, 278, 278, ...DIGITS, 278, 278, 584, 584, 584, 556, 1015, 667, 667, 722, 722, 667, 611, 778, 722, 278, 500, 667, 556, 833, 722, 778, 667, 778, 722, 667, 611, 722, 667, 944, 667, 667, 611, 278, 278, 278, 469, 556, 333, 556, 556, 500, 556, 556, 278, 556, 556, 222, 222, 500, 222, 833, 556, 556, 556, 556, 333, 500, 278, 556, 500, 722, 500, 500, 500, 334, 260, 334, 584];
const BOLD = [278, 333, 474, 556, 556, 889, 722, 238, 333, 333, 389, 584, 278, 333, 278, 278, ...DIGITS, 333, 333, 584, 584, 584, 611, 975, 722, 722, 722, 722, 667, 611, 778, 722, 278, 556, 722, 611, 833, 722, 778, 667, 778, 722, 667, 611, 722, 667, 944, 667, 667, 611, 333, 278, 333, 584, 556, 333, 556, 611, 556, 611, 556, 333, 611, 611, 278, 278, 556, 278, 889, 611, 611, 611, 611, 389, 556, 333, 611, 556, 778, 556, 556, 500, 389, 280, 389, 584];

// Het palet van de app, als rood, groen en blauw van 0 tot 1
const COLORS = { wijn: '.29 .071 .188', framboos: '.71 .188 .373', roos: '.89 .561 .682', blos: '.969 .851 .89', poeder: '.992 .953 .965', wit: '1 1 1' };
type Color = keyof typeof COLORS;
type Align = 'left' | 'right' | 'center';
type Column = [title: string, x: number, align: Align];

// Een A4 in punten, met de marges links en rechts
const WIDTH = 595;
const HEIGHT = 842;
const LEFT = 40;
const RIGHT = WIDTH - 40;
const ROW = 20;
const BOTTOM = HEIGHT - 50;

// Tekens die de letters van een pdf niet kennen, zoals emoji, vallen weg
const clean = (text: string) => [...text.normalize('NFC').replace(/\u00a0/g, ' ').replace(/[\u2018\u2019]/g, "'").replace(/[\u201c\u201d]/g, '"')]
  .filter((c) => c === '€' || (c >= ' ' && c <= '~') || (c >= '\u00a1' && c <= '\u00ff')).join('');
const escape = (text: string) => clean(text).replace(/€/g, '\x80').replace(/[\\()]/g, '\\$&');
const round = (value: number) => +value.toFixed(2);

// Een letter met een accent is even breed als dezelfde letter zonder
function widthOf(text: string, size: number, bold: boolean) {
  const table = bold ? BOLD : REGULAR;
  return [...clean(text)].reduce((sum, c) => sum + (table[(c === '€' ? 48 : c.normalize('NFD').charCodeAt(0)) - 32] ?? 556), 0) * size / 1000;
}

function shorten(text: string, size: number, max: number) {
  let short = clean(text);
  if (widthOf(short, size, false) <= max) return short;
  while (short && widthOf(short + '...', size, false) > max) short = short.slice(0, -1);
  return short.trimEnd() + '...';
}

// Tekent op de pagina's. y telt van boven naar onder, een pdf zelf telt omgekeerd.
class Drawing {
  readonly pages: string[][] = [];
  private lines: string[] = [];
  y = 0;

  constructor(private readonly title: string) {
    this.addPage();
  }

  select(page: string[]) {
    this.lines = page;
  }

  addPage() {
    this.lines = [];
    this.pages.push(this.lines);
    this.box(0, 0, WIDTH, 74, 'roos');
    this.logo(LEFT - 4, 15, 44);
    this.text('Centje', LEFT + 48, 45, { size: 22, bold: true });
    this.text(this.title, RIGHT, 44, { size: 16, bold: true, align: 'right' });
    this.y = 100;
  }

  box(x: number, y: number, width: number, height: number, color: Color) {
    this.lines.push(`${COLORS[color]} rg ${round(x)} ${round(HEIGHT - y - height)} ${round(width)} ${round(height)} re f`);
  }

  text(text: string, x: number, y: number, { size = 10, bold = false, color = 'wijn' as Color, align = 'left' as Align } = {}) {
    const width = widthOf(text, size, bold);
    const start = align === 'right' ? x - width : align === 'center' ? x - width / 2 : x;
    this.lines.push(`BT /${bold ? 'V' : 'G'} ${size} Tf ${COLORS[color]} rg ${round(start)} ${round(HEIGHT - y)} Td (${escape(text)}) Tj ET`);
  }

  // Een titel met daaronder de namen van de kolommen
  table(title: string, columns: Column[]) {
    if (this.y + 44 + ROW > BOTTOM) this.addPage();
    this.text(title, LEFT, this.y + 20, { size: 14, bold: true });
    this.y += 32;
    this.head(columns);
  }

  row(index: number, columns: Column[], draw: (y: number) => void) {
    if (this.y + ROW > BOTTOM) {
      this.addPage();
      this.head(columns);
    }
    if (index % 2) this.box(LEFT, this.y, RIGHT - LEFT, ROW, 'poeder');
    draw(this.y + 14);
    this.y += ROW;
  }

  private head(columns: Column[]) {
    this.box(LEFT, this.y, RIGHT - LEFT, ROW, 'blos');
    for (const [title, x, align] of columns) this.text(title, x, this.y + 14, { size: 9, bold: true, align });
    this.y += ROW;
  }

  // De C en het hartje van het logo, met bogen zoals in het SVG-bestand
  private logo(x: number, y: number, size: number) {
    const scale = size / 200;
    const point = (a: number, b: number) => `${round(x + a * scale)} ${round(HEIGHT - y - b * scale)}`;
    const step = Math.PI / 4;
    const pull = (4 / 3) * Math.tan(step / 4) * 75;
    const on = (angle: number) => [100 + 75 * Math.cos(angle), 100 + 75 * Math.sin(angle)];
    let path = `${point(153.033, 46.967)} m `;
    for (let i = 0, from = -step; i < 6; i++, from -= step) {
      const to = from - step;
      const [x1, y1] = on(from);
      const [x2, y2] = on(to);
      path += `${point(x1 + pull * Math.sin(from), y1 - pull * Math.cos(from))} ${point(x2 - pull * Math.sin(to), y2 + pull * Math.cos(to))} ${point(x2, y2)} c `;
    }
    this.lines.push(`${COLORS.wijn} RG ${round(30 * scale)} w 1 J ${path}S`);
    const curves = [[96, 120, 80, 108, 80, 90], [80, 77, 90, 69, 101, 69], [109, 69, 115, 73, 118, 80], [121, 73, 127, 69, 135, 69], [146, 69, 156, 77, 156, 90], [156, 108, 140, 120, 118, 136]];
    this.lines.push(`${COLORS.wit} rg ${point(118, 136)} m ` + curves.map((c) => `${point(c[0], c[1])} ${point(c[2], c[3])} ${point(c[4], c[5])} c`).join(' ') + ' f');
  }
}

export interface PdfInput {
  title: string;                                       // bv. December 2026 of 2026
  list: Occurrence[];
  months: { key: string; list: Occurrence[] }[];       // enkel bij een heel jaar
  today: string;
}

export function makePdf({ title, list, months, today }: PdfInput): Blob {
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
  page.pages.forEach((lines, i) => {
    page.select(lines);
    page.text('Gemaakt op ' + formatDate(today, { day: 'numeric', month: 'long', year: 'numeric' }), LEFT, HEIGHT - 24, { size: 9 });
    page.text(`Pagina ${i + 1} van ${page.pages.length}`, RIGHT, HEIGHT - 24, { size: 9, align: 'right' });
  });
  return toFile(page.pages, 'Centje ' + title);
}

// Het bestand zelf: 1 catalogus, 2 lijst van pagina's, 3 en 4 letters, 5 info, en daarna 2 objecten per pagina
function toFile(pages: string[][], title: string): Blob {
  const font = (name: string) => `<< /Type /Font /Subtype /Type1 /BaseFont /${name} /Encoding /WinAnsiEncoding >>`;
  const objects = [
    '<< /Type /Catalog /Pages 2 0 R /Lang (nl-BE) >>',
    `<< /Type /Pages /Count ${pages.length} /Kids [${pages.map((_, i) => `${6 + i * 2} 0 R`).join(' ')}] >>`,
    font('Helvetica'), font('Helvetica-Bold'), `<< /Title (${escape(title)}) /Producer (Centje) >>`,
  ];
  pages.forEach((lines, i) => {
    const content = lines.join('\n');
    objects.push(
      `<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${WIDTH} ${HEIGHT}] /Resources << /Font << /G 3 0 R /V 4 0 R >> >> /Contents ${7 + i * 2} 0 R >>`,
      `<< /Length ${content.length} >>\nstream\n${content}\nendstream`,
    );
  });
  let file = '%PDF-1.4\n%\xe2\xe3\xcf\xd3\n';
  const places = objects.map((object, i) => {
    const place = file.length;
    file += `${i + 1} 0 obj\n${object}\nendobj\n`;
    return place;
  });
  const start = file.length;
  const table = places.map((place) => String(place).padStart(10, '0') + ' 00000 n \n').join('');
  file += `xref\n0 ${objects.length + 1}\n0000000000 65535 f \n${table}trailer\n<< /Size ${objects.length + 1} /Root 1 0 R /Info 5 0 R >>\nstartxref\n${start}\n%%EOF`;
  return new Blob([Uint8Array.from(file, (c) => c.charCodeAt(0))], { type: 'application/pdf' });
}
