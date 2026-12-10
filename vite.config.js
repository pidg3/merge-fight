import { defineConfig } from 'vite';

// base: './' so the built files work both from a web link and inside the Capacitor app
export default defineConfig({
  base: './',
  build: { outDir: 'dist', assetsInlineLimit: 0 },
});
