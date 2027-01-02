// Maakt van de getekende pagina's een pdf, zonder externe bibliotheek en ook zonder internet.
// Een pdf is een tekstbestand met genummerde objecten. De lettertypes zitten er zelf in.
import { APP_NAME } from '../services/brand';
import { Font, HEIGHT, Mark, Palette, WIDTH } from './drawing';
import iconFont from './icons.ttf';
import { ICON, STRONG, TEXT, TITLE } from './metrics';
import strongFont from './strong.ttf';
import textFont from './text.ttf';
import titleFont from './title.ttf';

// De breedte van de iconen op de plaats van hun teken, van teken 32 tot 255
const iconWidths = () => {
  const widths: number[] = Array(224).fill(0);
  for (const [char, width] of Object.values(ICON)) {
    widths[char.charCodeAt(0) - 32] = width;
  }
  return widths;
};
const FONTS: { key: Font; name: string; bytes: Uint8Array; widths: () => number[] }[] = [
  { key: 'text', name: 'Geldwijs-Text', bytes: textFont, widths: () => TEXT },
  { key: 'strong', name: 'Geldwijs-Strong', bytes: strongFont, widths: () => STRONG },
  { key: 'title', name: 'Geldwijs-Title', bytes: titleFont, widths: () => TITLE },
  { key: 'icon', name: 'Geldwijs-Icons', bytes: iconFont, widths: iconWidths },
];

// Het voorbeeld in de pop-up gebruikt dezelfde iconen als het bestand
document.fonts.add(new FontFace('Geldwijs-Icons', iconFont as Uint8Array<ArrayBuffer>));

const escape = (text: string) => text.replace(/€/g, '\x80').replace(/[\\()]/g, '\\$&');
const round = (value: number) => +value.toFixed(2);
// #b5305f wordt .71 .188 .373: rood, groen en blauw van 0 tot 1
const inPdf = (hex: string) => [1, 3, 5].map((i) => +(parseInt(hex.slice(i, i + 2), 16) / 255).toFixed(3)).join(' ');
const SCALE = 72 / 96;   // een pdf meet in punten: 72 per duim, een scherm 96

// Een onderdeel van de pagina in de taal van een pdf. Die telt y van onder naar boven.
function operator(mark: Mark, palette: Palette): string {
  const color = inPdf(palette[mark.color]);
  if (mark.kind === 'text') {
    const text = `BT /${mark.font} ${mark.size} Tf ${color} rg ${mark.x} ${round(HEIGHT - mark.y)} Td (${escape(mark.text)}) Tj ET`;
    return mark.font === 'icon' ? `/Artifact BMC ${text} EMC` : text;   // een icoon is versiering: het telt niet mee als tekst
  }
  const path = mark.steps.map(([command, ...points]) => `${points.map((value, i) => round(i % 2 ? HEIGHT - value : value)).join(' ')} ${command.toLowerCase()}`).join(' ');
  const paint = mark.line === null ? `${color} rg ${path} f*` : `${color} RG ${mark.line} w 1 J ${path} S`;
  return mark.alpha === 1 ? paint : `q /${alphaName(mark.alpha)} gs ${paint} Q`;
}
const alphaName = (alpha: number) => 'a' + Math.round(alpha * 1000);

function binary(bytes: Uint8Array) {
  let text = '';
  for (let i = 0; i < bytes.length; i += 8192) {
    text += String.fromCharCode(...bytes.subarray(i, i + 8192));
  }
  return text;
}
const stream = (content: string, extra = '') => `<< /Length ${content.length}${extra} >>\nstream\n${content}\nendstream`;

export function toPdf(pages: Mark[][], title: string, palette: Palette): Blob {
  const firstFont = 4;                              // 1 catalogus, 2 lijst van pagina's, 3 info, dan 3 objecten per lettertype
  const firstPage = firstFont + FONTS.length * 3;   // dan 2 objecten per pagina
  const objects = [
    '<< /Type /Catalog /Pages 2 0 R /Lang (nl-BE) /ViewerPreferences << /DisplayDocTitle true >> >>',
    `<< /Type /Pages /Count ${pages.length} /Kids [${pages.map((_, i) => `${firstPage + i * 2} 0 R`).join(' ')}] >>`,
    `<< /Title (${escape(title)}) /Producer (${APP_NAME}) >>`,
  ];
  FONTS.forEach(({ name, bytes, widths }, i) => {
    const number = firstFont + i * 3;
    objects.push(
      `<< /Type /Font /Subtype /TrueType /BaseFont /${name} /Encoding /WinAnsiEncoding /FirstChar 32 /LastChar 255 /Widths [${widths().join(' ')}] /FontDescriptor ${number + 1} 0 R >>`,
      `<< /Type /FontDescriptor /FontName /${name} /Flags 32 /FontBBox [-200 -250 1300 1000] /ItalicAngle 0 /Ascent 950 /Descent -250 /CapHeight 700 /StemV 90 /FontFile2 ${number + 2} 0 R >>`,
      stream(binary(bytes), ` /Length1 ${bytes.length}`),
    );
  });
  const fonts = FONTS.map(({ key }, i) => `/${key} ${firstFont + i * 3} 0 R`).join(' ');
  const alphas = [...new Set(pages.flat().map((mark) => (mark.kind === 'path' ? mark.alpha : 1)))].map((alpha) => `/${alphaName(alpha)} << /ca ${alpha} /CA ${alpha} >>`).join(' ');
  pages.forEach((marks, i) => objects.push(
    `<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${WIDTH * SCALE} ${HEIGHT * SCALE}] /Group << /S /Transparency /CS /DeviceRGB >> /Resources << /Font << ${fonts} >> /ExtGState << ${alphas} >> >> /Contents ${firstPage + i * 2 + 1} 0 R >>`,
    stream(`${SCALE} 0 0 ${SCALE} 0 0 cm\n${marks.map((mark) => operator(mark, palette)).join('\n')}`),
  ));

  let file = '%PDF-1.4\n%\xe2\xe3\xcf\xd3\n';
  const places = objects.map((object, i) => {
    const place = file.length;
    file += `${i + 1} 0 obj\n${object}\nendobj\n`;
    return place;
  });
  const start = file.length;
  const table = places.map((place) => String(place).padStart(10, '0') + ' 00000 n \n').join('');
  file += `xref\n0 ${objects.length + 1}\n0000000000 65535 f \n${table}trailer\n<< /Size ${objects.length + 1} /Root 1 0 R /Info 3 0 R >>\nstartxref\n${start}\n%%EOF`;
  return new Blob([Uint8Array.from(file, (c) => c.charCodeAt(0))], { type: 'application/pdf' });
}
