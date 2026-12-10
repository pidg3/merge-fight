// Used only by the web preview build (vite.preview.config.ts): Phaser is loaded
// from a CDN <script> tag, so imports of 'phaser' resolve to the global instead.
import type PhaserType from 'phaser';

export default (window as unknown as { Phaser: typeof PhaserType }).Phaser;
