import * as fs from 'fs';
import * as path from 'path';
import { getConsumerDir, generateFontSource, runNode } from '../support/consumer';
import { ICONS_DIR, ICON_NAMES } from '../support/fixtures';
import { glyphToSvg, overlap, render, type IGlyph } from '../support/raster';

// eslint-disable-next-line @typescript-eslint/no-require-imports
const opentype = require('opentype.js');

const consumerDir = getConsumerDir();
const outputDir = path.join(consumerDir, 'out-visual');

const MIN_OVERLAP = 0.98;

describe('glyphs look like their source icons', () => {
  let font: {
    ascender: number;
    charToGlyph(char: string): IGlyph;
    descender: number;
  };
  let unicodeMap: Record<string, number>;

  beforeAll(() => {
    runNode(consumerDir, 'generate-visual.mjs', generateFontSource('esm', outputDir));

    const buffer = fs.readFileSync(path.join(outputDir, 'Icons.otf'));
    font = opentype.parse(buffer.buffer.slice(buffer.byteOffset, buffer.byteOffset + buffer.byteLength));
    unicodeMap = Object.fromEntries(JSON.parse(fs.readFileSync(path.join(outputDir, 'Icons.json'), 'utf-8')).map(({ name, unicode }: { name: string; unicode: string }) => [name, parseInt(unicode, 16)]));
  });

  it.each(ICON_NAMES)('%s', (name) => {
    const glyph = font.charToGlyph(String.fromCodePoint(unicodeMap[name]));

    expect(glyph.name).toBe(name);

    const source = render(fs.readFileSync(path.join(ICONS_DIR, `${name}.svg`), 'utf-8'));
    const rendered = render(glyphToSvg(glyph, font.ascender, font.descender));

    expect({ height: rendered.height, width: rendered.width }).toEqual({ height: source.height, width: source.width });
    expect(overlap(source.mask, rendered.mask)).toBeGreaterThanOrEqual(MIN_OVERLAP);
  });
});
