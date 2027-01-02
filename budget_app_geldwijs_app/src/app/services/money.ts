// Bedragen zijn overal hele centen, zo zijn er geen afrondingsfouten
const format = new Intl.NumberFormat('nl-BE', { minimumFractionDigits: 2, maximumFractionDigits: 2, useGrouping: true });

// Zonder teken en zonder euro, bv. 1.234,56
export const plain = (cents: number) => format.format(Math.abs(cents) / 100);
// Met euroteken, en een minteken als het negatief is. De spaties breken nooit af.
export const euro = (cents: number) => (cents < 0 ? '-\u00a0' : '') + '€\u00a0' + plain(cents);
// Met plus of min ervoor, voor het totaal van een groep
export const signed = (cents: number) => `${cents < 0 ? '-' : '+'} ${plain(cents)}`;

export function percent(value: number) {
  const text = value > 0 && value < 1 ? '< 1' : value > 99 && value < 100 ? '> 99' : String(Math.round(value));
  return text + ' %';
}

// "1.234,56", "12,5" en "12.50" mogen. Geeft centen terug, of null als het geen geldig bedrag is.
export function parseAmount(input: string) {
  let text = input.replace(/[\s€]/g, '');
  if (text.includes(',')) {
    if (!/^(\d+|\d{1,3}(\.\d{3})+),\d{0,2}$/.test(text)) {
      return null;
    }
    text = text.replace(/\./g, '').replace(',', '.');
  } else if (/^\d{1,3}(\.\d{3})+$/.test(text)) {
    text = text.replace(/\./g, '');
  }
  if (!/^\d+(\.\d{0,2})?$/.test(text)) {
    return null;
  }
  const [whole, rest = ''] = text.split('.');
  const cents = Number(whole) * 100 + Number((rest + '00').slice(0, 2));
  return cents > 0 && cents <= 999999999 ? cents : null;
}
