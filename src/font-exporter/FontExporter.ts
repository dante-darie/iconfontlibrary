import path from 'path';
import { writeFileSync } from 'fs';
import type { TemplateDelegate } from 'handlebars';
import type { IFontExporterOptions } from './FontExporter.types';
import cjsTemplate from './templates/cjs.hbs';
import cssTemplate from './templates/css.hbs';
import esmTemplate from './templates/esm.hbs';
import jsonTemplate from './templates/json.hbs';
import scssTemplate from './templates/scss.hbs';
import typescriptTemplate from './templates/typescript.hbs';

interface ITemplateEntry {
  readonly cssName: string;
  readonly cssUnicode: string;
  readonly jsName: string;
  readonly jsUnicode: string;
  readonly jsonName: string;
  readonly unicode: string;
}

interface ITemplateContext {
  readonly cssClassName: string;
  readonly cssFamilyName: string;
  readonly entries: ITemplateEntry[];
}

interface ITemplateFile {
  readonly extension: string;
  readonly template: TemplateDelegate<ITemplateContext>;
}

const TEMPLATES: ITemplateFile[] = [
  { extension: '.cjs', template: cjsTemplate },
  { extension: '.css', template: cssTemplate },
  { extension: '.mjs', template: esmTemplate },
  { extension: '.json', template: jsonTemplate },
  { extension: '.module.scss', template: scssTemplate },
  { extension: '.ts', template: typescriptTemplate }
];

function escapeQuotedString(value: string): string {
  return value.replace(/[\\']/g, '\\$&');
}

function escapeJsCodePoint(unicode: string): string {
  return unicode.length <= 4 ? `\\u${unicode.padStart(4, '0')}` : `\\u{${unicode}}`;
}

function escapeCssIdentifier(value: string): string {
  let result = '';

  for (let i = 0; i < value.length; i++) {
    const char = value[i];
    const startsWithDigit = /\d/.test(char) && (i === 0 || (i === 1 && value[0] === '-'));

    if (startsWithDigit) {
      result += `\\${char.charCodeAt(0).toString(16)} `;
    } else if (/[\w-]/.test(char) || char.charCodeAt(0) >= 0x80) {
      result += char;
    } else {
      result += `\\${char}`;
    }
  }

  return value === '-' ? '\\-' : result;
}

export class FontExporter {
  private readonly context: ITemplateContext;
  private readonly familyName: string;

  constructor(options: IFontExporterOptions) {
    const entries = Object.keys(options.unicodeMap)
      .sort()
      .map((name) => {
        const unicode = options.unicodeMap[name].toString(16);

        return {
          cssName: escapeCssIdentifier(name),
          cssUnicode: `\\${unicode}`,
          jsName: escapeQuotedString(name),
          jsUnicode: escapeJsCodePoint(unicode),
          jsonName: JSON.stringify(name),
          unicode
        };
      });

    this.familyName = options.familyName;
    this.context = {
      cssClassName: escapeCssIdentifier(options.className ?? options.familyName),
      cssFamilyName: escapeQuotedString(options.familyName),
      entries
    };
  }

  public exportToDirectory(outputDirectory: string): void {
    for (const { extension, template } of TEMPLATES) {
      writeFileSync(path.join(outputDirectory, `${this.familyName}${extension}`), template(this.context));
    }
  }
}
