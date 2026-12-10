import Phaser from 'phaser';
import { loadSvgTextures } from '../art/textures.ts';
import { C, hex } from '../art/palette.ts';
import { FONT_TITLE, FONT_UI, H, W } from '../ui/theme.ts';

/** Loads fonts and rasterises the SVG art, then shows the title. */
export class BootScene extends Phaser.Scene {
  constructor() {
    super('boot');
  }

  create(): void {
    const h = H(this);
    this.add.rectangle(W / 2, h / 2, W, h, hex(C.steel900));
    const barBg = this.add.rectangle(W / 2, h / 2, 400, 24, hex(C.steel700)).setStrokeStyle(3, hex(C.ink));
    const bar = this.add.rectangle(W / 2 - 196, h / 2, 0, 16, hex(C.cyan)).setOrigin(0, 0.5);
    void barBg;
    const fonts = Promise.all([
      document.fonts?.load(`40px ${FONT_TITLE.split(',')[0]}`),
      document.fonts?.load(`20px ${FONT_UI.split(',')[0]}`),
    ]).catch(() => undefined);
    const timeout = new Promise((r) => setTimeout(r, 3000));
    void Promise.all([
      Promise.race([fonts, timeout]),
      loadSvgTextures(this, (f) => (bar.width = 392 * f)),
    ]).then(() => this.scene.start('title'));
  }
}
