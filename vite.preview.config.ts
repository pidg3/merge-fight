import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { defineConfig, mergeConfig } from 'vite';
import baseConfig from './vite.config.ts';

// Web preview build: same game, but Phaser comes from cdnjs instead of being bundled.
// Keeps the output small (only our code) for publishing as a shareable browser link.
const phaserVersion = JSON.parse(
  readFileSync(new URL('./node_modules/phaser/package.json', import.meta.url), 'utf8'),
).version;

export default mergeConfig(
  baseConfig,
  defineConfig({
    resolve: {
      alias: { phaser: fileURLToPath(new URL('./src/phaser-global.ts', import.meta.url)) },
    },
    // Fonts are inlined into the CSS (as data URIs) so the preview is one self-contained file.
    build: { outDir: 'dist-preview', modulePreload: { polyfill: false }, assetsInlineLimit: 1_000_000 },
    plugins: [
      {
        name: 'phaser-from-cdn',
        transformIndexHtml: () => [
          {
            tag: 'script',
            attrs: { src: `https://cdnjs.cloudflare.com/ajax/libs/phaser/${phaserVersion}/phaser.min.js` },
            injectTo: 'head',
          },
        ],
      },
    ],
  }),
);
