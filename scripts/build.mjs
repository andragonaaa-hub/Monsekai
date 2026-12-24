import { cpSync, mkdirSync, rmSync, statSync } from 'node:fs';
import { join, resolve } from 'node:path';

const root = resolve(import.meta.dirname, '..');
const dist = join(root, 'dist');

rmSync(dist, { recursive: true, force: true });
mkdirSync(dist, { recursive: true });

for (const entry of ['index.html', 'src', 'assets', 'capacitor.config.json']) {
  const from = join(root, entry);
  if (!statSync(from, { throwIfNoEntry: false })) continue;
  const to = join(dist, entry);
  if (entry.includes('.')) cpSync(from, to);
  else cpSync(from, to, { recursive: true });
}

console.log('[build] dist/ siap untuk npx cap sync android');
