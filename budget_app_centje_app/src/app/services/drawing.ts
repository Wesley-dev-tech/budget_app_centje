// Tekent pagina's op A4 en maakt er een pdf van, zonder externe bibliotheek en ook zonder internet.
// Een pdf is een tekstbestand met genummerde objecten. De letters (Helvetica) zitten in elke pdf-lezer.

// De breedte van elk teken in duizendsten, om netjes uit te lijnen
const DIGITS = Array(10).fill(556);
const REGULAR = [278, 278, 355, 556, 556, 889, 667, 191, 333, 333, 389, 584, 278, 333, 278, 278, ...DIGITS, 278, 278, 584, 584, 584, 556, 1015, 667, 667, 722, 722, 667, 611, 778, 722, 278, 500, 667, 556, 833, 722, 778, 667, 778, 722, 667, 611, 722, 667, 944, 667, 667, 611, 278, 278, 278, 469, 556, 333, 556, 556, 500, 556, 556, 278, 556, 556, 222, 222, 500, 222, 833, 556, 556, 556, 556, 333, 500, 278, 556, 500, 722, 500, 500, 500, 334, 260, 334, 584];
const BOLD = [278, 333, 474, 556, 556, 889, 722, 238, 333, 333, 389, 584, 278, 333, 278, 278, ...DIGITS, 333, 333, 584, 584, 584, 611, 975, 722, 722, 722, 722, 667, 611, 778, 722, 278, 556, 722, 611, 833, 722, 778, 667, 778, 722, 667, 611, 722, 667, 944, 667, 667, 611, 333, 278, 333, 584, 556, 333, 556, 611, 556, 611, 556, 333, 611, 611, 278, 278, 556, 278, 889, 611, 611, 611, 611, 389, 556, 333, 611, 556, 778, 556, 556, 500, 389, 280, 389, 584];

// Het palet van de app, als rood, groen en blauw van 0 tot 1
const COLORS = { wijn: '.29 .071 .188', framboos: '.71 .188 .373', roos: '.89 .561 .682', blos: '.969 .851 .89', poeder: '.992 .953 .965', wit: '1 1 1' };
export type Color = keyof typeof COLORS;
type Align = 'left' | 'right' | 'center';
export type Column = [title: string, x: number, align: Align];

// Een A4 in punten, met de marges links en rechts
export const WIDTH = 595;
export const HEIGHT = 842;
export const LEFT = 40;
export const RIGHT = WIDTH - 40;
const ROW = 20;
const BOTTOM = HEIGHT - 50;

// Alles wat op een pagina staat. De pop-up toont het als voorbeeld, toPdf() maakt er het bestand van.
export type Mark =
  | { kind: 'box'; x: number; y: number; width: number; height: number; color: Color }
  | { kind: 'text'; x: number; y: number; text: string; size: number; bold: boolean; color: Color }
  | { kind: 'path'; steps: [command: 'M' | 'C', ...points: number[]][]; line: number | null; color: Color };   // zonder lijndikte is de vorm gevuld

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

export function shorten(text: string, size: number, max: number) {
  let short = clean(text);
  if (widthOf(short, size, false) <= max) return short;
  while (short && widthOf(short + '...', size, false) > max) short = short.slice(0, -1);
  return short.trimEnd() + '...';
}

// Tekent op de pagina's. y telt van boven naar onder.
export class Drawing {
  readonly pages: Mark[][] = [];
  private marks: Mark[] = [];
  y = 0;

  constructor(private readonly title: string) {
    this.addPage();
  }

  select(page: Mark[]) {
    this.marks = page;
  }

  addPage() {
    this.marks = [];
    this.pages.push(this.marks);
    this.box(0, 0, WIDTH, 74, 'roos');
    this.logo(LEFT - 4, 15, 44);
    this.text('Centje', LEFT + 48, 45, { size: 22, bold: true });
    this.text(this.title, RIGHT, 44, { size: 16, bold: true, align: 'right' });
    this.y = 100;
  }

  box(x: number, y: number, width: number, height: number, color: Color) {
    this.marks.push({ kind: 'box', x, y, width, height, color });
  }

  text(text: string, x: number, y: number, { size = 10, bold = false, color = 'wijn' as Color, align = 'left' as Align } = {}) {
    const width = widthOf(text, size, bold);
    const start = align === 'right' ? x - width : align === 'center' ? x - width / 2 : x;
    this.marks.push({ kind: 'text', x: start, y, text: clean(text), size, bold, color });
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
    const place = (points: number[]) => points.map((value, i) => round((i % 2 ? y : x) + value * scale));
    const step = Math.PI / 4;
    const pull = (4 / 3) * Math.tan(step / 4) * 75;
    const on = (angle: number) => [100 + 75 * Math.cos(angle), 100 + 75 * Math.sin(angle)];
    const arc: number[][] = [];
    for (let i = 0, from = -step; i < 6; i++, from -= step) {
      const to = from - step;
      const [x1, y1] = on(from);
      const [x2, y2] = on(to);
      arc.push([x1 + pull * Math.sin(from), y1 - pull * Math.cos(from), x2 - pull * Math.sin(to), y2 + pull * Math.cos(to), x2, y2]);
    }
    const heart = [[96, 120, 80, 108, 80, 90], [80, 77, 90, 69, 101, 69], [109, 69, 115, 73, 118, 80], [121, 73, 127, 69, 135, 69], [146, 69, 156, 77, 156, 90], [156, 108, 140, 120, 118, 136]];
    const path = (start: number[], curves: number[][], line: number | null, color: Color) =>
      this.marks.push({ kind: 'path', steps: [['M', ...place(start)], ...curves.map((c): ['C', ...number[]] => ['C', ...place(c)])], line, color });
    path([153.033, 46.967], arc, round(30 * scale), 'wijn');
    path([118, 136], heart, null, 'wit');
  }
}

// Een onderdeel van de pagina in de taal van een pdf. Die telt y van onder naar boven.
function operator(mark: Mark): string {
  const color = COLORS[mark.color];
  if (mark.kind === 'box') return `${color} rg ${round(mark.x)} ${round(HEIGHT - mark.y - mark.height)} ${round(mark.width)} ${round(mark.height)} re f`;
  if (mark.kind === 'text') return `BT /${mark.bold ? 'V' : 'G'} ${mark.size} Tf ${color} rg ${round(mark.x)} ${round(HEIGHT - mark.y)} Td (${escape(mark.text)}) Tj ET`;
  const path = mark.steps.map(([command, ...points]) => `${points.map((value, i) => round(i % 2 ? HEIGHT - value : value)).join(' ')} ${command === 'M' ? 'm' : 'c'}`).join(' ');
  return mark.line === null ? `${color} rg ${path} f` : `${color} RG ${mark.line} w 1 J ${path} S`;
}

// Het bestand zelf: 1 catalogus, 2 lijst van pagina's, 3 en 4 letters, 5 info, en daarna 2 objecten per pagina
export function toPdf(pages: Mark[][], title: string): Blob {
  const font = (name: string) => `<< /Type /Font /Subtype /Type1 /BaseFont /${name} /Encoding /WinAnsiEncoding >>`;
  const objects = [
    '<< /Type /Catalog /Pages 2 0 R /Lang (nl-BE) >>',
    `<< /Type /Pages /Count ${pages.length} /Kids [${pages.map((_, i) => `${6 + i * 2} 0 R`).join(' ')}] >>`,
    font('Helvetica'), font('Helvetica-Bold'), `<< /Title (${escape(title)}) /Producer (Centje) >>`,
  ];
  pages.forEach((marks, i) => {
    const content = marks.map(operator).join('\n');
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
