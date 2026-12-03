import { mkdirSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';

export const chromiumLaunchOptions = process.platform === 'linux'
  ? {
      args: [
        '--no-sandbox',
        '--disable-setuid-sandbox',
        '--disable-dev-shm-usage',
        '--disable-gpu',
        '--disable-software-rasterizer',
      ],
    }
  : {};

export function browserProfileRoot() {
  const root = process.platform === 'linux' && process.env.CI
    ? join(process.env.RUNNER_TEMP || tmpdir(), 'zyyc-browser')
    : resolve('../.cache/playwright');
  mkdirSync(root, { recursive: true });
  return root;
}
