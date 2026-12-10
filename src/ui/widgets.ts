// Reusable riveted-steel UI pieces: panels, buttons, header bar, toasts, dialogs.
import Phaser from 'phaser';
import { C, hex } from '../art/palette.ts';
import { game } from '../state/session.ts';
import { sfx } from '../sound.ts';
import { FONT_UI, H, W, textStyle, titleStyle } from './theme.ts';

export type ButtonColor = 'green' | 'red' | 'blue' | 'purple' | 'grey' | 'gold';

const BTN: Record<ButtonColor, [number, number, number]> = {
  // face, top highlight, bottom edge
  green: [0x3fbf3a, 0x8cf26a, 0x1f6e1f],
  red: [0xe0512c, 0xff8c5a, 0x8a2410],
  blue: [0x2f78c4, 0x6ab6ff, 0x17416f],
  purple: [0x8a3ed6, 0xc68cff, 0x4a1c80],
  grey: [0x4a5563, 0x7c8796, 0x262d36],
  gold: [0xd9a21a, 0xffe07a, 0x7d5508],
};

export function drawRivet(g: Phaser.GameObjects.Graphics, x: number, y: number, r = 4): void {
  g.fillStyle(hex(C.ink), 1).fillCircle(x, y, r + 1.5);
  g.fillStyle(hex(C.steel300), 1).fillCircle(x, y, r);
  g.fillStyle(0xffffff, 0.6).fillCircle(x - r * 0.3, y - r * 0.3, r * 0.35);
}

/** A riveted metal panel. Returns the container so callers can add children. */
export function panel(
  scene: Phaser.Scene,
  x: number,
  y: number,
  w: number,
  h: number,
  opts: { title?: string; fill?: number; accent?: number } = {},
): Phaser.GameObjects.Container {
  const c = scene.add.container(x, y);
  const g = scene.add.graphics();
  g.fillStyle(hex(C.ink), 1).fillRoundedRect(-4, -4, w + 8, h + 8, 16);
  g.fillStyle(hex(C.steel500), 1).fillRoundedRect(0, 0, w, h, 13);
  g.fillStyle(opts.fill ?? hex(C.steel800), 1).fillRoundedRect(10, 10, w - 20, h - 20, 8);
  g.lineStyle(3, hex(C.ink), 1).strokeRoundedRect(10, 10, w - 20, h - 20, 8);
  g.lineStyle(2, hex(C.steel300), 0.5).strokeRoundedRect(3, 3, w - 6, h - 6, 11);
  // weathering
  g.fillStyle(hex(C.rust), 0.35).fillEllipse(w * 0.82, 6, 40, 6).fillEllipse(8, h * 0.7, 6, 30);
  if (opts.accent !== undefined) {
    g.lineStyle(4, opts.accent, 0.9).strokeRoundedRect(6, 6, w - 12, h - 12, 10);
  }
  for (const [rx, ry] of [[14, 14], [w - 14, 14], [14, h - 14], [w - 14, h - 14]] as const) drawRivet(g, rx, ry, 4);
  c.add(g);
  if (opts.title) {
    const t = scene.add.text(w / 2, 0, opts.title, textStyle(26, '#ffffff')).setOrigin(0.5);
    const pw = t.width + 48;
    const tg = scene.add.graphics();
    tg.fillStyle(hex(C.ink), 1).fillRoundedRect(w / 2 - pw / 2 - 4, -24, pw + 8, 48, 10);
    tg.fillStyle(hex(C.steel600), 1).fillRoundedRect(w / 2 - pw / 2, -20, pw, 40, 8);
    tg.fillStyle(hex(C.rust), 0.5).fillRect(w / 2 + pw / 2 - 30, -20, 22, 4);
    drawRivet(tg, w / 2 - pw / 2 + 12, 0, 3);
    drawRivet(tg, w / 2 + pw / 2 - 12, 0, 3);
    c.add([tg, t]);
  }
  return c;
}

export interface Button extends Phaser.GameObjects.Container {
  setEnabled(on: boolean): Button;
  setLabel(text: string): Button;
  label: Phaser.GameObjects.Text;
}

export function button(
  scene: Phaser.Scene,
  x: number,
  y: number,
  w: number,
  h: number,
  label: string,
  color: ButtonColor,
  onClick: () => void,
  opts: { fontSize?: number; icon?: string; sub?: string } = {},
): Button {
  const c = scene.add.container(x, y) as Button;
  const g = scene.add.graphics();
  let enabled = true;
  const draw = (pressed: boolean) => {
    const [face, top, edge] = enabled ? BTN[color] : BTN.grey;
    const off = pressed ? 4 : 0;
    g.clear();
    g.fillStyle(hex(C.ink), 1).fillRoundedRect(-w / 2 - 4, -h / 2 - 4, w + 8, h + 10, 14);
    g.fillStyle(edge, 1).fillRoundedRect(-w / 2, -h / 2 + 6, w, h, 11);
    g.fillStyle(face, 1).fillRoundedRect(-w / 2, -h / 2 + off, w, h - 4, 11);
    g.fillStyle(top, 0.9).fillRoundedRect(-w / 2 + 6, -h / 2 + 4 + off, w - 12, Math.min(12, h / 4), 6);
    c.list.forEach((o) => {
      if (o !== g && 'setY' in o) (o as unknown as { baseY: number; setY(y: number): void }).setY(((o as unknown as { baseY: number }).baseY ?? 0) + off);
    });
  };
  c.add(g);
  const fs = opts.fontSize ?? Math.min(30, Math.round(h * 0.42));
  const hasSub = !!opts.sub;
  const t = scene.add.text(opts.icon ? 18 : 0, hasSub ? -10 : -2, label, textStyle(fs)).setOrigin(0.5);
  (t as unknown as { baseY: number }).baseY = t.y;
  c.add(t);
  c.label = t;
  if (opts.icon) {
    const ic = scene.add.image(-w / 2 + 34, -2, opts.icon).setDisplaySize(h * 0.62, h * 0.62);
    (ic as unknown as { baseY: number }).baseY = ic.y;
    c.add(ic);
    t.setX(Math.max(t.width / 2 - w / 2 + 64, 18));
  }
  if (hasSub) {
    const s = scene.add.text(0, 18, opts.sub ?? '', textStyle(16, '#ffe9a8')).setOrigin(0.5);
    (s as unknown as { baseY: number }).baseY = s.y;
    c.add(s);
  }
  draw(false);
  c.setSize(w, h);
  const hit = scene.add.zone(0, 0, w, h + 6).setInteractive({ useHandCursor: true });
  c.add(hit);
  hit.on('pointerdown', () => enabled && draw(true));
  hit.on('pointerout', () => draw(false));
  hit.on('pointerup', () => {
    draw(false);
    if (!enabled) {
      sfx.deny();
      return;
    }
    sfx.click();
    onClick();
  });
  c.setEnabled = (on: boolean) => {
    enabled = on;
    draw(false);
    t.setAlpha(on ? 1 : 0.6);
    return c;
  };
  c.setLabel = (text: string) => {
    t.setText(text);
    return c;
  };
  return c;
}

/** Top bar: credits, crystals, hero level + portrait. Call refresh() after spending. */
export class Header {
  private credits: Phaser.GameObjects.Text;
  private crystals: Phaser.GameObjects.Text;
  private level: Phaser.GameObjects.Text;
  readonly height = 168;

  constructor(scene: Phaser.Scene, title: string) {
    const g = scene.add.graphics();
    g.fillStyle(hex(C.ink), 1).fillRect(0, 0, W, 166);
    g.fillStyle(hex(C.steel700), 1).fillRect(0, 0, W, 160);
    g.fillStyle(hex(C.steel600), 1).fillRect(0, 0, W, 8);
    g.lineStyle(3, hex(C.steel400), 0.5).lineBetween(0, 158, W, 158);
    // title plate
    g.fillStyle(hex(C.ink), 1).fillRoundedRect(W / 2 - 200, -10, 400, 76, 16);
    g.fillStyle(hex(C.steel600), 1).fillRoundedRect(W / 2 - 194, -10, 388, 70, 13);
    g.fillStyle(hex(C.hazard), 1).fillRect(W / 2 - 180, 4, 16, 6).fillRect(W / 2 + 164, 4, 16, 6);
    for (const x of [16, W - 16]) drawRivet(g, x, 20, 4);
    scene.add.text(W / 2, 28, title, titleStyle(44, '#ffffff')).setOrigin(0.5);

    // credits pill
    const pill = (x: number, w: number, color: number) => {
      g.fillStyle(hex(C.ink), 1).fillRoundedRect(x - 3, 81, w + 6, 52, 26);
      g.fillStyle(hex(C.steel900), 1).fillRoundedRect(x, 84, w, 46, 23);
      g.lineStyle(3, color, 0.8).strokeRoundedRect(x, 84, w, 46, 23);
    };
    pill(16, 248, hex(C.goldDeep));
    pill(278, 150, hex(C.purple));
    scene.add.image(44, 107, 'coin').setDisplaySize(46, 46);
    this.credits = scene.add.text(74, 107, '', textStyle(26, C.gold)).setOrigin(0, 0.5);
    scene.add.image(306, 107, 'crystal').setDisplaySize(36, 40);
    this.crystals = scene.add.text(332, 107, '', textStyle(26, '#e2b8ff')).setOrigin(0, 0.5);

    // level + portrait
    g.fillStyle(hex(C.ink), 1).fillRoundedRect(482, 84, 120, 46, 10);
    g.fillStyle(hex(C.steel900), 1).fillRoundedRect(485, 87, 114, 40, 8);
    g.lineStyle(2, hex(C.cyan), 0.7).strokeRoundedRect(485, 87, 114, 40, 8);
    this.level = scene.add.text(542, 107, '', textStyle(24, C.cyan)).setOrigin(0.5);
    scene.add.image(W - 58, 104, 'hero_portrait').setDisplaySize(96, 96);
    this.refresh();
  }

  refresh(): void {
    this.credits.setText(`${game.state.credits.toLocaleString('en-US')}`);
    this.crystals.setText(`${game.state.crystals}`);
    this.level.setText(`LV. ${game.state.level}`);
  }
}

export function toast(scene: Phaser.Scene, msg: string, color: string = '#ffffff', y?: number): void {
  if (!msg) return;
  const t = scene.add
    .text(W / 2, y ?? H(scene) * 0.45, msg, textStyle(30, color, { align: 'center', wordWrap: { width: W - 80 } }))
    .setOrigin(0.5)
    .setDepth(10000);
  const bg = scene.add
    .rectangle(W / 2, t.y, t.width + 48, t.height + 24, hex(C.ink), 0.82)
    .setStrokeStyle(3, hex(C.steel400))
    .setDepth(9999);
  scene.tweens.add({
    targets: [t, bg],
    y: '-=60',
    alpha: { from: 1, to: 0 },
    delay: 900,
    duration: 500,
    onComplete: () => {
      t.destroy();
      bg.destroy();
    },
  });
}

/** Modal dialog with a message and up to two buttons. Blocks input underneath. */
export function dialog(
  scene: Phaser.Scene,
  message: string,
  buttons: { label: string; color: ButtonColor; onClick?: () => void }[],
  opts: { title?: string; image?: string } = {},
): Phaser.GameObjects.Container {
  const h = H(scene);
  const root = scene.add.container(0, 0).setDepth(20000);
  const shade = scene.add.rectangle(W / 2, h / 2, W, h, 0x000000, 0.65).setInteractive();
  root.add(shade);
  const pw = 600;
  const ph = opts.image ? 460 : 320;
  const p = panel(scene, W / 2 - pw / 2, h / 2 - ph / 2, pw, ph, { title: opts.title });
  root.add(p);
  let y = 60;
  if (opts.image) {
    const img = scene.add.image(pw / 2, 150, opts.image);
    const s = Math.min(160 / img.width, 160 / img.height);
    img.setScale(s);
    p.add(img);
    y = 250;
  }
  const t = scene.add
    .text(pw / 2, y, message, textStyle(26, '#ffffff', { align: 'center', wordWrap: { width: pw - 70 } }))
    .setOrigin(0.5, 0);
  p.add(t);
  const close = () => root.destroy();
  const bw = buttons.length === 1 ? 260 : 240;
  buttons.forEach((b, i) => {
    const bx = buttons.length === 1 ? pw / 2 : pw / 2 + (i === 0 ? -130 : 130);
    p.add(
      button(scene, bx, ph - 62, bw, 70, b.label, b.color, () => {
        close();
        b.onClick?.();
      }),
    );
  });
  root.setAlpha(0);
  scene.tweens.add({ targets: root, alpha: 1, duration: 120 });
  return root;
}

/** Floating "+12" style number. */
export function floatText(scene: Phaser.Scene, x: number, y: number, text: string, color: string, size = 30): void {
  const t = scene.add.text(x, y, text, { ...textStyle(size, color), fontFamily: FONT_UI }).setOrigin(0.5).setDepth(5000);
  scene.tweens.add({ targets: t, y: y - 70, alpha: { from: 1, to: 0 }, duration: 800, ease: 'Quad.easeOut', onComplete: () => t.destroy() });
}

/** Simple full-screen steel background with subtle panel lines. */
export function background(scene: Phaser.Scene): void {
  const h = H(scene);
  const g = scene.add.graphics();
  g.fillStyle(hex(C.steel900), 1).fillRect(0, 0, W, h);
  g.lineStyle(2, hex(C.steel800), 1);
  for (let y = 0; y < h; y += 120) g.lineBetween(0, y, W, y);
  for (let x = 0; x < W; x += 180) g.lineBetween(x, 0, x, h);
  g.fillStyle(hex(C.steel800), 1);
  for (let y = 0; y < h; y += 120) for (let x = 0; x < W; x += 180) g.fillCircle(x + 8, y + 8, 3);
}
