import { Resvg } from '@resvg/resvg-js';

const RENDER_HEIGHT = 240;

export interface IGlyph {
  readonly advanceWidth: number;
  readonly name: string;
  readonly path: { readonly commands: IGlyphCommand[] };
}

export interface IGlyphCommand {
  readonly type: 'M' | 'L' | 'Q' | 'C' | 'Z';
  readonly x?: number;
  readonly x1?: number;
  readonly x2?: number;
  readonly y?: number;
  readonly y1?: number;
  readonly y2?: number;
}

function toPathData(commands: IGlyphCommand[]): string {
  return commands
    .map(({ type, x, x1, x2, y, y1, y2 }) => {
      switch (type) {
        case 'M':
        case 'L':
          return `${type}${x} ${y}`;
        case 'Q':
          return `Q${x1} ${y1} ${x} ${y}`;
        case 'C':
          return `C${x1} ${y1} ${x2} ${y2} ${x} ${y}`;
        case 'Z':
          return 'Z';
      }
    })
    .join('');
}

export function render(svg: string): { height: number; mask: boolean[]; width: number } {
  const image = new Resvg(svg, { fitTo: { mode: 'height', value: RENDER_HEIGHT }, font: { loadSystemFonts: false } }).render();
  // `pixels` is a getter that copies the whole image on every access.
  const pixels = image.pixels;
  const mask: boolean[] = [];

  for (let i = 3; i < pixels.length; i += 4) {
    mask.push(pixels[i] >= 128);
  }

  return { height: image.height, mask, width: image.width };
}

export function overlap(a: boolean[], b: boolean[]): number {
  let intersection = 0;
  let union = 0;

  for (let i = 0; i < a.length; i++) {
    intersection += a[i] && b[i] ? 1 : 0;
    union += a[i] || b[i] ? 1 : 0;
  }

  return union === 0 ? 1 : intersection / union;
}

export function glyphToSvg(glyph: IGlyph, ascender: number, descender: number): string {
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 ${-ascender} ${glyph.advanceWidth} ${ascender - descender}"><path transform="scale(1 -1)" d="${toPathData(glyph.path.commands)}"/></svg>`;
}
