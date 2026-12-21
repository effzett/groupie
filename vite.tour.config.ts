import { defineConfig } from 'vite';

// GroupieTour: eigene Seite im selben Repository, nutzt den Kern aus src/ (ergebnisformat, stats …).
// Ausgabe nach dist-tour/, base './' – läuft in jedem Unterordner (z. B. vfs93.de/groupie/tour/).
export default defineConfig({
  root: 'tour',
  base: './',
  build: { outDir: '../dist-tour', emptyOutDir: true, sourcemap: true },
});
