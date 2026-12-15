// @vitest-environment node
import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
// Smoke scans. Requirements 1.5, 8.8, 10.5, 21.5, 23.3, 23.4.
const root = process.cwd();
function walk(dir: string, out: string[] = []): string[] {
  if (!existsSync(dir)) return out;
  for (const name of readdirSync(dir)) {
    if (name === 'node_modules' || name === '.git') continue;
    const p = join(dir, name);
    if (statSync(p).isDirectory()) walk(p, out);
    else out.push(p);
  }
  return out;
}
const text = (files: string[]) => files.filter((f) => /\.(tsx?|mjs|js|json|md|yml|html|css)$/.test(f));
const read = (f: string) => readFileSync(f, 'utf8');
const sourceFiles = () => text([...walk(join(root, 'src')), ...walk(join(root, 'shared')), ...walk(join(root, 'scripts')), ...walk(join(root, 'amplify')), ...walk(join(root, 'docs')), ...walk(join(root, 'tests')), ...walk(join(root, '.kiro'))]).filter((f) => !f.endsWith('smoke.test.ts'));
const KEY_PATTERNS = [/AKIA[0-9A-Z]{16}/, /ASIA[0-9A-Z]{16}/, /aws_secret_access_key\s*[=:]\s*\S{20,}/i, /-----BEGIN (RSA |EC )?PRIVATE KEY-----/];
describe('smoke scans', () => {
  it('has no candidate feature controls in the initial UI', () => {
    const ui = walk(join(root, 'src')).filter((f) => /\.tsx?$/.test(f) && !f.includes('.test.'));
    for (const f of ui) {
      const body = read(f);
      // Voting metadata may name the icons. Interactive favourite/dark-mode/share controls may not exist elsewhere.
      if (f.endsWith(join('voting', 'featureUi.tsx'))) continue;
      // DARK_MODE won the vote and is implemented in src/features/theme.
      if (f.includes(join('src', 'features', 'theme') + '/') || f.includes(join('src', 'features', 'theme') + '\\')) continue;
      expect(body, f).not.toMatch(/\b(Heart|Moon|Share2)\b/);
      expect(body, f).not.toMatch(/navigator\.share|prefers-color-scheme|Favourites only|Switch to (dark|light) mode/);
      expect(body, f).not.toMatch(/classList\.(add|toggle)\(['"]dark['"]/);
    }
  });
  it('keeps credentials out of source, docs and tests', () => {
    for (const f of sourceFiles()) for (const re of KEY_PATTERNS) expect(read(f), f).not.toMatch(re);
  });
  it('keeps credentials out of the built bundle when a build exists', () => {
    const files = walk(join(root, 'dist')).filter((f) => /\.(js|html|css)$/.test(f));
    for (const f of files) for (const re of KEY_PATTERNS) expect(read(f), f).not.toMatch(re);
  });
  it('holds no sensitive values in VITE_ variables', () => {
    const files = [...sourceFiles(), ...['.env.example', '.env'].map((f) => join(root, f)).filter(existsSync)];
    for (const f of files) {
      const lines = read(f).split('\n').filter((l) => /VITE_[A-Z0-9_]*/.test(l) && !l.trim().startsWith('#'));
      for (const l of lines) {
        expect(l, f).not.toMatch(/VITE_[A-Z0-9_]*(SECRET|TOKEN|PASSWORD|ACCESS_KEY|PRIVATE)/i);
        for (const re of KEY_PATTERNS) expect(l, f).not.toMatch(re);
      }
    }
  });
});
