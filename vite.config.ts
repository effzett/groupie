import { defineConfig } from 'vite';

// base './' – die App läuft so in jedem Unterordner (z. B. vfs93.de/groupie/)
export default defineConfig({
  base: './',
  build: { outDir: 'dist', sourcemap: true },
});
