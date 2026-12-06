import { execFileSync } from 'child_process';
import * as fs from 'fs';
import * as path from 'path';
import { getConsumerDir } from '../support/consumer';
import { ICONS_DIR, ICON_NAMES, OUTPUT_FILES, VITE_APP_DIR } from '../support/fixtures';

const consumerDir = getConsumerDir();
const appDir = path.join(consumerDir, 'vite-app');

describe('vite plugin in a real build', () => {
  let assets: string[];

  beforeAll(() => {
    fs.cpSync(VITE_APP_DIR, appDir, { recursive: true });

    execFileSync(process.execPath, [path.join(consumerDir, 'node_modules', 'vite', 'bin', 'vite.js'), 'build'], {
      cwd: appDir,
      env: { ...process.env, ICONS_DIR },
      stdio: 'pipe'
    });

    assets = fs.readdirSync(path.join(appDir, 'dist', 'assets'));
  });

  it('should generate the icon font files at build start, before they are imported', () => {
    expect(fs.readdirSync(path.join(appDir, 'src', 'icons')).sort()).toEqual(OUTPUT_FILES);
  });

  it('should bundle the font as an asset referenced by the bundled CSS', () => {
    const fontAsset = assets.find((file) => file.endsWith('.otf'));
    const cssAsset = assets.find((file) => file.endsWith('.css'));

    expect(fontAsset).toMatch(/^Icons-[\w-]+\.otf$/);
    expect(cssAsset).toBeDefined();

    const css = fs.readFileSync(path.join(appDir, 'dist', 'assets', cssAsset!), 'utf-8');

    expect(css).toContain(`url(/assets/${fontAsset})`);

    for (const name of ICON_NAMES) {
      expect(css).toContain(`.Icons.${name}:before`);
    }
  });

  it('should bundle the generated JavaScript module', () => {
    const jsAsset = assets.find((file) => file.endsWith('.js'))!;
    const js = fs.readFileSync(path.join(appDir, 'dist', 'assets', jsAsset), 'utf-8');

    for (const name of ICON_NAMES) {
      expect(js).toContain(name);
    }
  });
});
