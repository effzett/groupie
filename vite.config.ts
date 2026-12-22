import { defineConfig } from 'vite';
import { ausgabe, stufe } from './vite-stufe';

// base './' – die App läuft so in jedem Unterordner (z. B. vfs93.de/groupie/groupie/)
// Stufe per --mode: production (Standard) → dist/, test → dist-test/, test2 → dist-test2/
export default defineConfig(({ mode }) => ({
  base: './',
  plugins: [stufe(mode)],
  build: { outDir: ausgabe('dist', mode), sourcemap: true },
}));
