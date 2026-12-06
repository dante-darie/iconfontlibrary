import { execFileSync } from 'child_process';
import * as fs from 'fs';
import * as os from 'os';
import * as path from 'path';
import type { TestProject } from 'vitest/node';
import { ROOT } from '../support/fixtures';

declare module 'vitest' {
  export interface ProvidedContext {
    consumerDir: string;
  }
}

const CONSUMER_TOOLS = ['@types/node', 'vite'];

export default function setup(project: TestProject): () => void {
  if (!fs.existsSync(path.join(ROOT, 'dist', 'index.mjs'))) {
    throw new Error('dist/ is missing: run `npm run build` first, or use `npm run test:e2e`.');
  }

  const consumerDir = fs.mkdtempSync(path.join(os.tmpdir(), 'iconfontlibrary-e2e-'));
  const packageDir = path.join(consumerDir, 'node_modules', 'iconfontlibrary');

  const tarballName = execFileSync('npm', ['pack', '--silent', '--pack-destination', consumerDir], { cwd: ROOT, encoding: 'utf-8' }).trim().split('\n').pop()!;

  fs.mkdirSync(packageDir, { recursive: true });
  execFileSync('tar', ['-xzf', path.join(consumerDir, tarballName), '-C', packageDir, '--strip-components=1']);

  const manifest = JSON.parse(fs.readFileSync(path.join(packageDir, 'package.json'), 'utf-8'));

  for (const name of [...Object.keys(manifest.dependencies ?? {}), ...CONSUMER_TOOLS]) {
    const target = path.join(consumerDir, 'node_modules', name);

    fs.mkdirSync(path.dirname(target), { recursive: true });
    fs.symlinkSync(path.join(ROOT, 'node_modules', name), target, 'dir');
  }

  fs.writeFileSync(path.join(consumerDir, 'package.json'), JSON.stringify({ name: 'consumer', private: true }));

  project.provide('consumerDir', consumerDir);

  return () => fs.rmSync(consumerDir, { force: true, recursive: true });
}
