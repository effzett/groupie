import { defineConfig } from 'vite';
import { ausgabe, stufe } from './vite-stufe';

// GroupieTour: eigene Seite im selben Repository, nutzt den Kern aus src/ (ergebnisformat, stats …).
// Stufe per --mode: production → dist-tour/, test → dist-tourtest/, test2 → dist-tourtest2/
export default defineConfig(({ mode }) => ({
  root: 'tour',
  envDir: '..',
  base: './',
  plugins: [stufe(mode)],
  build: { outDir: '../' + ausgabe('dist-tour', mode), emptyOutDir: true, sourcemap: true },
}));
