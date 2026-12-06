import * as fs from 'fs';
import * as path from 'path';
import { getConsumerDir, generateFontSource, runNode, runTsc } from '../support/consumer';
import { ICON_NAMES, OUTPUT_FILES } from '../support/fixtures';

const consumerDir = getConsumerDir();
const esmOutput = path.join(consumerDir, 'out-esm');
const cjsOutput = path.join(consumerDir, 'out-cjs');

describe('packed package', () => {
  beforeAll(() => {
    runNode(consumerDir, 'generate.mjs', generateFontSource('esm', esmOutput));
    runNode(consumerDir, 'generate.cjs', generateFontSource('cjs', cjsOutput));
  });

  it('should only publish the build output, license, readme and manifest', () => {
    const packageDir = path.join(consumerDir, 'node_modules', 'iconfontlibrary');

    expect(fs.readdirSync(packageDir).sort()).toEqual(['LICENSE', 'README.md', 'dist', 'package.json']);
  });

  it.each([
    ['ESM', esmOutput],
    ['CommonJS', cjsOutput]
  ])('should write every output file through the %s entry', (_format, outputDir) => {
    expect(fs.readdirSync(outputDir).sort()).toEqual(OUTPUT_FILES);
  });

  it('should write the same files through both entries', () => {
    for (const file of OUTPUT_FILES) {
      expect(fs.readFileSync(path.join(cjsOutput, file)), file).toEqual(fs.readFileSync(path.join(esmOutput, file)));
    }
  });

  it('should write JavaScript and JSON files that load and agree with each other', () => {
    const result = runNode(
      consumerDir,
      'load-outputs.mjs',
      `import { createRequire } from 'module';
import { readFileSync } from 'fs';
const esm = await import(${JSON.stringify(path.join(esmOutput, 'Icons.mjs'))});
const cjs = createRequire(import.meta.url)(${JSON.stringify(path.join(esmOutput, 'Icons.cjs'))});
const json = JSON.parse(readFileSync(${JSON.stringify(path.join(esmOutput, 'Icons.json'))}, 'utf-8'));
console.log(JSON.stringify({ esm: { ...esm }, cjs, json }));
`
    );
    const { esm, cjs, json } = JSON.parse(result);
    const expectedMap = Object.fromEntries(ICON_NAMES.map((name, index) => [name, String.fromCodePoint(0xe000 + index)]));

    expect(esm.iconNames).toEqual(ICON_NAMES);
    expect(esm.iconMap).toEqual(expectedMap);
    expect(cjs).toEqual({ iconMap: expectedMap, iconNames: ICON_NAMES });
    expect(json).toEqual(ICON_NAMES.map((name, index) => ({ name, unicode: (0xe000 + index).toString(16) })));
  });

  it('should write a TypeScript module that compiles', () => {
    const { exitCode, output } = runTsc(consumerDir, ['--noEmit', '--strict', path.join(esmOutput, 'Icons.ts')]);

    expect(output).toBe('');
    expect(exitCode).toBe(0);
  });

  it.each(['nodenext', 'bundler'])('should ship type declarations that resolve with moduleResolution %s', (moduleResolution) => {
    fs.writeFileSync(
      path.join(consumerDir, 'consumer.ts'),
      `import { IconFontLibrary, SvgOpentypeTransformer, vitePlugin, type IIconFontLibraryOptions } from 'iconfontlibrary';

const options: IIconFontLibraryOptions = { familyName: 'Icons', outputDirectory: 'out', svgDirectories: ['icons'] };
const result = new IconFontLibrary(options).generate();
const names: string[] = result.glyphNames;
const font = new SvgOpentypeTransformer().createFont([], [], { ascender: 800, descender: -200, familyName: 'Icons', styleName: 'Regular', unitsPerEm: 1000 });
const unitsPerEm: number = font.unitsPerEm;
const plugin = vitePlugin(options);

// @ts-expect-error unitsPerEm is a number
const wrongType: string = font.unitsPerEm;
// @ts-expect-error familyName is required
new IconFontLibrary({ outputDirectory: 'out', svgDirectories: [] });

export { names, unitsPerEm, plugin, wrongType };
`
    );

    const module = moduleResolution === 'bundler' ? 'esnext' : 'nodenext';
    const { output } = runTsc(consumerDir, ['--noEmit', '--strict', '--types', 'node', '--module', module, '--moduleResolution', moduleResolution, 'consumer.ts']);

    const relevantErrors = output.split('\n').filter((line) => /error TS/.test(line) && !/(^|\/)node_modules\/(?!iconfontlibrary\/)/.test(line));

    expect(relevantErrors).toEqual([]);
  });
});
