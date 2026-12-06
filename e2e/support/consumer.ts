import { execFileSync } from 'child_process';
import * as fs from 'fs';
import * as path from 'path';
import { inject } from 'vitest';
import { ICONS_DIR, ROOT } from './fixtures';

export function getConsumerDir(): string {
  return inject('consumerDir');
}

export function runNode(consumerDir: string, fileName: string, source: string): string {
  const filePath = path.join(consumerDir, fileName);

  fs.writeFileSync(filePath, source);

  return execFileSync(process.execPath, [filePath], { cwd: consumerDir, encoding: 'utf-8' });
}

export function runTsc(consumerDir: string, args: string[]): { exitCode: number; output: string } {
  try {
    const output = execFileSync(process.execPath, [path.join(ROOT, 'node_modules', 'typescript', 'bin', 'tsc'), ...args], { cwd: consumerDir, encoding: 'utf-8' });

    return { exitCode: 0, output };
  } catch (error) {
    const { status, stdout } = error as { status: number; stdout: string };

    return { exitCode: status, output: stdout };
  }
}

export function generateFontSource(format: 'esm' | 'cjs', outputDir: string): string {
  const options = JSON.stringify({ familyName: 'Icons', outputDirectory: outputDir, svgDirectories: [ICONS_DIR] });
  const load = format === 'esm' ? "import { IconFontLibrary } from 'iconfontlibrary';" : "const { IconFontLibrary } = require('iconfontlibrary');";

  return `${load}
const RealDate = Date;
globalThis.Date = class extends RealDate {
  constructor(...args) {
    super(...(args.length ? args : [RealDate.UTC(2026, 0, 1)]));
  }
};
console.error =(...args) => { process.stderr.write(args.join(' ') + '\\n'); process.exit(1); };
new IconFontLibrary(${options}).generateToFile();
`;
}
