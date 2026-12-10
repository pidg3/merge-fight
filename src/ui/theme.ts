import type Phaser from 'phaser';
import { C } from '../art/palette.ts';

export const W = 720;
/** Game height adapts to the phone's aspect ratio (set in main.ts). */
export function H(scene: Phaser.Scene): number {
  return scene.scale.height;
}

export const FONT_TITLE = 'Bangers, Impact, "Arial Black", sans-serif';
export const FONT_UI = '"Russo One", "Arial Black", Arial, sans-serif';

export function textStyle(size: number, color: string = '#ffffff', opts: Partial<Phaser.Types.GameObjects.Text.TextStyle> = {}): Phaser.Types.GameObjects.Text.TextStyle {
  return {
    fontFamily: FONT_UI,
    fontSize: `${size}px`,
    color,
    stroke: C.ink,
    strokeThickness: Math.max(3, Math.round(size / 6)),
    ...opts,
  };
}

export function titleStyle(size: number, color: string = '#ffffff'): Phaser.Types.GameObjects.Text.TextStyle {
  return { fontFamily: FONT_TITLE, fontSize: `${size}px`, color, stroke: C.ink, strokeThickness: Math.round(size / 7) };
}
