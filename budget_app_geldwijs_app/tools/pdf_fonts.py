"""Maakt de lettertypes voor de pdf: de letters van de app en de iconen van de categorieen, zo klein mogelijk.

Enkel nodig als er een icoon bijkomt in src/app/services/icons.ts of in database.sql:
  pip install fonttools brotli
  python3 tools/pdf_fonts.py
"""
import re
from pathlib import Path

from fontTools import subset
from fontTools.ttLib import TTFont
from fontTools.ttLib.tables._c_m_a_p import CmapSubtable
from fontTools.varLib import instancer

APP = Path(__file__).resolve().parent.parent
OUT = APP / 'src/app/pdf'
ICONS = APP / 'node_modules/@fortawesome/fontawesome-free'

# De tekens die een pdf met 1 byte kan aanduiden (WinAnsiEncoding), van spatie tot y met trema
CODES = range(32, 256)
CHARS = [bytes([code]).decode('cp1252', 'replace') for code in CODES]


def keep(font, unicodes):
    options = subset.Options(hinting=False, layout_features=[], name_IDs=[1, 2, 4, 6], notdef_outline=True)
    options.drop_tables += ['GSUB', 'GPOS', 'GDEF', 'STAT', 'gasp']
    subsetter = subset.Subsetter(options)
    subsetter.populate(unicodes=unicodes)
    subsetter.subset(font)


def widths(font, chars):
    cmap, metrics, units = font.getBestCmap(), font['hmtx'], font['head'].unitsPerEm
    return [round(metrics[cmap[ord(c)]][0] * 1000 / units) if ord(c) in cmap else 0 for c in chars]


def equal_digits(font):
    """Elk cijfer even breed, zo staan bedragen onder elkaar netjes uitgelijnd."""
    gsub = font['GSUB'].table
    lookups = {i for f in gsub.FeatureList.FeatureRecord if f.FeatureTag == 'tnum' for i in f.Feature.LookupListIndex}
    for i in lookups:
        for table in gsub.LookupList.Lookup[i].SubTable:
            swap = getattr(table, 'ExtSubTable', table).mapping
            for part in font['cmap'].tables:
                part.cmap = {code: swap.get(name, name) for code, name in part.cmap.items()}


def rename(font, name):
    for record in font['name'].names:
        record.string = name


def letters(source, weight, target):
    font = TTFont(APP / 'public/fonts' / source)
    font.flavor = None
    font = instancer.instantiateVariableFont(font, {'wght': weight})
    equal_digits(font)
    keep(font, [ord(c) for c in CHARS if c != '\ufffd'])
    rename(font, 'Geldwijs-' + target.split('.')[0].capitalize())
    font.save(OUT / target)
    return widths(font, CHARS)


def icons(target):
    names = set(re.findall(r"'([a-z0-9-]+)'", (APP / 'src/app/services/icons.ts').read_text().split('ICONS', 1)[1]))
    sql = (APP.parent / 'budget_app_geldwijs_api/database.sql').read_text()
    names |= set(re.findall(r"\('(?:income|expense)', '[^']+', '([a-z0-9-]+)'", sql)) | {'ellipsis'}
    css = (ICONS / 'css/fontawesome.css').read_text()
    code = {name: int(value, 16) for rule, value in re.findall(r'((?:\.fa-[a-z0-9-]+,?\s*)+)\{\s*--fa: "\\([0-9a-f]+)"', css) for name in re.findall(r'\.fa-([a-z0-9-]+)', rule)}
    names = sorted(names)
    font = TTFont(ICONS / 'webfonts/fa-solid-900.ttf')
    keep(font, [code[name] for name in names])
    # Elk icoon krijgt een gewoon teken, zo werkt het lettertype in de pdf zoals de andere
    places = [c for c in (*range(0x21, 0x7F), *range(0xA1, 0x100)) if c not in (0x28, 0x29, 0x5C, 0xAD)][:len(names)]
    assert len(places) == len(names), 'Te veel iconen voor 1 lettertype'
    cmap = font.getBestCmap()
    table = CmapSubtable.newSubtable(4)
    table.platformID, table.platEncID, table.language = 3, 1, 0
    table.cmap = {place: cmap[code[name]] for place, name in zip(places, names)}
    font['cmap'].tables = [table]
    rename(font, 'Geldwijs-Icons')
    font.save(OUT / target)
    return dict(zip(names, map(chr, places))), {name: widths(font, [chr(place)])[0] for place, name in zip(places, names)}


def rows(values, size=24):
    return '\n'.join('  ' + ', '.join(map(str, values[i:i + size])) + ',' for i in range(0, len(values), size))


text, strong = letters('figtree.woff2', 400, 'text.ttf'), letters('figtree.woff2', 600, 'strong.ttf')
title = letters('quicksand.woff2', 700, 'title.ttf')
chars, sizes = icons('icons.ttf')
quote = lambda c: '"\'"' if c == "'" else f"'{c}'"
(OUT / 'metrics.ts').write_text(f'''// Gemaakt met tools/pdf_fonts.py, niet zelf wijzigen.
// De breedte van elk teken in duizendsten, van teken 32 tot 255, om netjes uit te lijnen
export const TEXT = [
{rows(text)}
];
export const STRONG = [
{rows(strong)}
];
export const TITLE = [
{rows(title)}
];

// Het teken en de breedte van elk icoon in icons.ttf
export const ICON: Record<string, [char: string, width: number]> = {{
''' + '\n'.join(f"  '{name}': [{quote(char)}, {sizes[name]}]," for name, char in chars.items()) + '\n};\n')
for name in ('text.ttf', 'strong.ttf', 'title.ttf', 'icons.ttf'):
    print(name, (OUT / name).stat().st_size)
print(len(chars), 'iconen')
