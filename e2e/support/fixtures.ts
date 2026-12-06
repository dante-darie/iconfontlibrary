import * as fs from 'fs';
import * as path from 'path';
import { fileURLToPath } from 'url';

export const ROOT = fileURLToPath(new URL('../..', import.meta.url));
export const ICONS_DIR = path.join(ROOT, 'e2e', 'fixtures', 'icons');
export const VITE_APP_DIR = path.join(ROOT, 'e2e', 'fixtures', 'vite-app');

export const ICON_NAMES = fs
  .readdirSync(ICONS_DIR)
  .map((file) => path.basename(file, '.svg'))
  .sort();

export const OUTPUT_FILES = ['Icons.cjs', 'Icons.css', 'Icons.json', 'Icons.mjs', 'Icons.module.scss', 'Icons.otf', 'Icons.ts'];
