import { readFileSync, writeFileSync, existsSync } from 'node:fs';
import { join, resolve } from 'node:path';
import type { Plugin } from 'vite';

/**
 * Stufen: production (groupie/groupie/, groupie/tour/), test (groupie/test/, groupie/tourtest/),
 * test2 (groupie/test2/, groupie/tourtest2/). Für die Teststufen: Suchmaschinen fernhalten (noindex)
 * und im Manifest einen eigenen Namen setzen, damit man die Symbole auf dem Home-Bildschirm unterscheidet.
 */
const ZUSATZ: Record<string, { name: string; kurz: string }> = {
  test: { name: ' Test', kurz: ' T' },
  test2: { name: ' Test 2', kurz: ' T2' },
};

export function stufe(mode: string): Plugin {
  let outDir = '';
  const z = ZUSATZ[mode];
  return {
    name: 'groupie-stufe',
    apply: 'build',
    configResolved(c) { outDir = resolve(c.root, c.build.outDir); },
    transformIndexHtml(html) {
      if (!z) return html;
      return html.replace('<meta charset="utf-8" />', '<meta charset="utf-8" />\n    <meta name="robots" content="noindex, nofollow" />');
    },
    closeBundle() {
      const p = join(outDir, 'manifest.webmanifest');
      if (!z || !existsSync(p)) return;
      const m = JSON.parse(readFileSync(p, 'utf8'));
      m.name += z.name;
      m.short_name = String(m.short_name).replace(/^GroupieTour$/, 'Tour') + z.kurz;
      writeFileSync(p, JSON.stringify(m, null, 2) + '\n');
    },
  };
}

/** Ausgabeordner je Stufe, z. B. dist, dist-test2, dist-tour, dist-tourtest2. */
export const ausgabe = (basis: 'dist' | 'dist-tour', mode: string) =>
  mode === 'production' ? basis : basis === 'dist' ? `dist-${mode}` : `dist-tour${mode}`;
