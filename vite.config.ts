import { readFileSync } from 'node:fs';
import { defineConfig } from 'vite';

const { version } = JSON.parse(readFileSync(new URL('./package.json', import.meta.url), 'utf8'));
const build = process.env.GITHUB_RUN_NUMBER ?? 'dev';

// base: './' so the built files work both from a web link and inside the Capacitor app
export default defineConfig({
  base: './',
  build: { outDir: 'dist', assetsInlineLimit: 0 },
  define: {
    // Shown in-game so you can tell which build is installed, e.g. "v0.0.1 (build 12)"
    __APP_VERSION__: JSON.stringify(`v${version} (build ${build})`),
  },
});
