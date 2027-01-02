// Tekent op pagina's van A4. Een pagina is een lijst van vlakken, letters en lijnen:
// de pop-up toont die als voorbeeld (components/pdf-page) en file.ts maakt er het bestand van.
import { RING } from '../services/brand';
import { ICON, STRONG, TEXT, TITLE } from './metrics';

// Het palet van het thema (services/theme.ts)
export type Color = 'wijn' | 'framboos' | 'roos' | 'blos' | 'lijn' | 'wit';
export type Palette = Record<Color, string>;
export type Letters = 'text' | 'strong' | 'title';
export type Font = Letters | 'icon';
export type Step = [command: 'M' | 'L' | 'C', ...points: number[]];

export type Mark =
  | { kind: 'text'; x: number; y: number; text: string; size: number; font: Font; color: Color }
  // Zonder lijndikte is de vorm gevuld. alpha: hoe dekkend, van 0 tot 1. Met 2 vormen in elkaar blijft de binnenste leeg.
  | { kind: 'path'; steps: Step[]; line: number | null; color: Color; alpha: number };

// Een A4 in de pixels van het scherm (96 per duim): zo zijn alle maten dezelfde als in de app
export const WIDTH = 794;
export const HEIGHT = 1123;

const round = (value: number) => +value.toFixed(2);

// Tekens die de letters van de pdf niet kennen, zoals emoji, vallen weg
export const clean = (text: string) => [...text.normalize('NFC').replace(/\u00a0/g, ' ').replace(/[\u2018\u2019]/g, "'").replace(/[\u201c\u201d]/g, '"')]
  .filter((c) => c === '€' || (c >= ' ' && c <= '~') || (c >= '\u00a1' && c <= '\u00ff')).join('').trim();

const WIDTHS: Record<Letters, number[]> = { text: TEXT, strong: STRONG, title: TITLE };

export function widthOf(text: string, size: number, font: Letters = 'text') {
  return [...clean(text)].reduce((sum, c) => sum + WIDTHS[font][(c === '€' ? 128 : c.charCodeAt(0)) - 32], 0) * size / 1000;
}

// Verdeelt een tekst over zoveel regels als nodig. Een woord dat te lang is, gaat verder op de volgende regel.
export function wrap(text: string, size: number, font: Letters, max: number): string[] {
  const lines = [''];
  for (const word of clean(text).split(' ')) {
    const line = lines.at(-1) ? `${lines.at(-1)} ${word}` : word;
    if (widthOf(line, size, font) <= max) {
      lines[lines.length - 1] = line;
      continue;
    }
    if (lines.at(-1)) {
      lines.push('');
    }
    for (const c of word) {
      if (widthOf(lines.at(-1) + c, size, font) > max) {
        lines.push('');
      }
      lines[lines.length - 1] += c;
    }
  }
  return lines;
}

type Corners = [topLeft: number, topRight: number, bottomRight: number, bottomLeft: number];
interface BoxStyle { color: Color; radius?: number | Corners; line?: number; alpha?: number }
interface TextStyle { size?: number; font?: Letters; color?: Color; align?: 'left' | 'center' | 'right'; max?: number }

// De ring van het logo, in 6 even grote bochten
const RADIUS = 70;
const ring = (angle: number, turn = 0) => [100 + RADIUS * (Math.cos(angle) + turn * Math.sin(angle)), 100 + RADIUS * (Math.sin(angle) - turn * Math.cos(angle))];
const RING_START = RING.start * Math.PI / 180;
const RING_CURVES = Array.from({ length: 6 }, (_, i) => {
  const bend = RING.sweep * Math.PI / 180 / 6;
  const pull = (4 / 3) * Math.tan(-bend / 4);
  const [from, to] = [RING_START + i * bend, RING_START + (i + 1) * bend];
  return [...ring(from, pull), ...ring(to, -pull), ...ring(to)];
});

// De omtrek van een rechthoek met ronde hoeken
function outline(x: number, y: number, width: number, height: number, radius: number | Corners): Step[] {
  const most = Math.min(width, height) / 2;
  const [a, b, c, d] = (typeof radius === 'number' ? [radius, radius, radius, radius] : radius).map((r) => Math.min(r, most));
  const right = x + width;
  const bottom = y + height;
  const k = 0.4477;   // zo ver van de hoek liggen de hulppunten van een kwartcirkel
  return [
    ['M', x + a, y], ['L', right - b, y], ['C', right - b * k, y, right, y + b * k, right, y + b],
    ['L', right, bottom - c], ['C', right, bottom - c * k, right - c * k, bottom, right - c, bottom],
    ['L', x + d, bottom], ['C', x + d * k, bottom, x, bottom - d * k, x, bottom - d],
    ['L', x, y + a], ['C', x, y + a * k, x + a * k, y, x + a, y],
  ];
}

// y telt van boven naar onder
export class Drawing {
  pages: Mark[][] = [];
  private marks: Mark[] = [];

  select(page: Mark[]) {
    this.marks = page;
  }

  addPage() {
    this.marks = [];
    this.pages.push(this.marks);
  }

  // Een vlak, of met een lijndikte enkel de rand ervan
  box(x: number, y: number, width: number, height: number, { color, radius = 0, line, alpha }: BoxStyle) {
    this.path(outline(x, y, width, height, radius), color, line ?? null, alpha);
  }

  circle(x: number, y: number, radius: number, color: Color) {
    this.box(x - radius, y - radius, 2 * radius, 2 * radius, { color: color, radius: radius });
  }

  // Een zachte schaduw rond een vlak: een paar doorschijnende randen over elkaar
  shadow(x: number, y: number, width: number, height: number, radius: number, size: number, alpha: number) {
    const layers = 6;
    for (let i = 1; i <= layers; i++) {
      const spread = (i / layers - 0.35) * size;
      this.path([...outline(x - spread, y - spread + size * 0.4, width + 2 * spread, height + 2 * spread, radius + Math.max(0, spread)), ...outline(x, y, width, height, radius)], 'wijn', null, alpha / layers);
    }
  }

  line(x: number, y: number, width: number, color: Color, line = 1) {
    this.path([['M', x, y], ['L', x + width, y]], color, line);
  }

  // Is een tekst breder dan max, dan worden de letters kleiner
  text(text: string, x: number, y: number, { size = 15, font = 'text', color = 'wijn', align = 'left', max = Infinity }: TextStyle = {}) {
    const fitted = Math.min(size, Math.floor(size * max / widthOf(text, size, font) * 10) / 10);
    const width = widthOf(text, fitted, font);
    this.marks.push({ kind: 'text', x: round(align === 'right' ? x - width : align === 'center' ? x - width / 2 : x), y: round(y), text: clean(text), size: fitted, font: font, color: color });
  }

  // Een icoon in het midden van een vakje van size op size
  icon(name: string, x: number, y: number, box: number, size: number, color: Color) {
    const [char, width] = ICON[name] ?? ICON['ellipsis'];
    this.marks.push({ kind: 'text', x: round(x + (box - width * size / 1000) / 2), y: round(y + box / 2 + size * 0.375), text: char, size: size, font: 'icon', color: color });
  }

  // De G met de wijzer
  logo(x: number, y: number, size: number) {
    const scale = size / 200;
    const place = (points: number[]) => points.map((value, i) => (i % 2 ? y : x) + value * scale);
    this.path([['M', ...place([100, 100])], ['L', ...place([164, 100])]], 'framboos', 27 * scale);
    this.circle(x + 100 * scale, y + 100 * scale, 20 * scale, 'framboos');
    this.path([['M', ...place(ring(RING_START))], ...RING_CURVES.map((curve): Step => ['C', ...place(curve)])], 'wijn', 31 * scale);
  }

  private path(steps: Step[], color: Color, line: number | null = null, alpha = 1) {
    this.marks.push({ kind: 'path', steps: steps.map(([command, ...points]): Step => [command, ...points.map(round)]), line: line && round(line), color: color, alpha: +alpha.toFixed(3) });
  }
}
