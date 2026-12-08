import { spawnSync } from 'node:child_process';
import { existsSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
if (existsSync('.env')) process.loadEnvFile('.env');
process.env.DEMO_MODE ??= 'true';
process.env.NODE_ENV ??= 'development';
const watchFiles = ['--watch-path=src', '--watch-path=../../packages/shared/dist'];
if (!process.argv.includes('--child')) {
  const result = spawnSync(process.execPath, ['--watch', ...watchFiles, 'scripts/dev.mjs', '--child'], { stdio: 'inherit' });
  process.exit(result.status ?? 1);
}
const result = spawnSync(process.execPath, [fileURLToPath(import.meta.resolve('typescript/bin/tsc'))], {stdio:'inherit'});
if (result.status) process.exit(result.status);
await import('../dist/main.js');
