import Phaser from 'phaser';
import { C, hex } from '../../art/palette.ts';
import { H, W, textStyle } from '../../ui/theme.ts';

/** One frame of player intent, from touch, keyboard or the test bot. */
export interface BattleInput {
  mx: number; // -1..1
  my: number; // -1..1
  attack: boolean; // held
  block: boolean; // held
  dash: boolean; // pressed this frame
  shoot: boolean; // held
}

export type ActionKey = 'attack' | 'block' | 'dash' | 'shoot';

interface ActionButton {
  key: ActionKey;
  x: number;
  y: number;
  r: number;
  color: string;
  icon: string;
  pointerId: number;
  root: Phaser.GameObjects.Container;
  face: Phaser.GameObjects.Graphics;
  cool: Phaser.GameObjects.Graphics;
  label: Phaser.GameObjects.Text;
  enabled: boolean;
  glow: Phaser.GameObjects.Image;
  badge?: { g: Phaser.GameObjects.Graphics; t: Phaser.GameObjects.Text; text: string };
}

const DEPTH = 15000;
const JOY_R = 100;

/**
 * Virtual joystick (bottom-left, floating) + 4 action buttons (bottom-right),
 * multi-touch aware, plus keyboard (WASD/arrows, J/Space attack, K block,
 * L/Shift dash, I/E blaster). Everything is fixed to the screen (scrollFactor 0).
 */
export class Controls {
  readonly topY: number; // screen y where the control area starts
  private scene: Phaser.Scene;
  private joyId = -1;
  private joyBase = new Phaser.Math.Vector2();
  private joyVec = new Phaser.Math.Vector2();
  private joyRest: Phaser.Math.Vector2;
  private baseImg: Phaser.GameObjects.Graphics;
  private knobImg: Phaser.GameObjects.Graphics;
  private buttons: ActionButton[] = [];
  private dashLatch = false;
  private keys: Record<string, Phaser.Input.Keyboard.Key> = {};
  private prevKeyDash = false;
  enabled = true;

  constructor(scene: Phaser.Scene) {
    this.scene = scene;
    const h = H(scene);
    this.topY = h - 390;
    this.joyRest = new Phaser.Math.Vector2(150, h - 175);

    this.baseImg = scene.add.graphics().setScrollFactor(0).setDepth(DEPTH);
    this.baseImg.fillStyle(0x000000, 0.28).fillCircle(0, 0, JOY_R);
    this.baseImg.lineStyle(5, 0xffffff, 0.35).strokeCircle(0, 0, JOY_R);
    this.baseImg.lineStyle(2, 0xffffff, 0.18).strokeCircle(0, 0, JOY_R * 0.55);
    for (let i = 0; i < 4; i++) {
      const a = (i * Math.PI) / 2;
      const cx = Math.cos(a) * (JOY_R - 22);
      const cy = Math.sin(a) * (JOY_R - 22);
      this.baseImg.fillStyle(0xffffff, 0.35);
      this.baseImg.fillTriangle(
        cx + Math.cos(a) * 10, cy + Math.sin(a) * 10,
        cx + Math.cos(a + 2.2) * 9, cy + Math.sin(a + 2.2) * 9,
        cx + Math.cos(a - 2.2) * 9, cy + Math.sin(a - 2.2) * 9,
      );
    }
    this.knobImg = scene.add.graphics().setScrollFactor(0).setDepth(DEPTH + 1);
    this.knobImg.fillStyle(hex(C.ink), 0.6).fillCircle(0, 4, 48);
    this.knobImg.fillStyle(hex(C.steel300), 0.92).fillCircle(0, 0, 46);
    this.knobImg.fillStyle(hex(C.steel100), 0.9).fillCircle(-10, -12, 18);
    this.knobImg.lineStyle(4, hex(C.ink), 0.9).strokeCircle(0, 0, 46);
    this.placeJoy(this.joyRest.x, this.joyRest.y, 0, 0, true);

    const ax = W - 130;
    const ay = h - 175;
    const ring = 175;
    const at = (deg: number): [number, number] => [ax + Math.cos((deg * Math.PI) / 180) * ring, ay - Math.sin((deg * Math.PI) / 180) * ring];
    this.addButton('attack', ax, ay, 86, C.red, 'ic_sword', 'ATTACK');
    this.addButton('block', ...at(180), 58, C.cyanDeep, 'ic_shield', 'BLOCK');
    this.addButton('dash', ...at(132), 54, C.greenDeep, 'ic_dash', 'DASH');
    this.addButton('shoot', ...at(88), 54, C.purpleDeep, 'ic_blaster', 'BLAST');

    scene.input.on('pointerdown', this.onDown, this);
    scene.input.on('pointermove', this.onMove, this);
    scene.input.on('pointerup', this.onUp, this);
    scene.input.on('pointerupoutside', this.onUp, this);

    const kb = scene.input.keyboard;
    if (kb) {
      this.keys = kb.addKeys('W,A,S,D,UP,DOWN,LEFT,RIGHT,J,K,L,I,E,SPACE,SHIFT') as Record<string, Phaser.Input.Keyboard.Key>;
    }
    scene.events.once('shutdown', () => {
      scene.input.off('pointerdown', this.onDown, this);
      scene.input.off('pointermove', this.onMove, this);
      scene.input.off('pointerup', this.onUp, this);
      scene.input.off('pointerupoutside', this.onUp, this);
    });
  }

  private addButton(key: ActionKey, x: number, y: number, r: number, color: string, icon: string, label: string): void {
    const root = this.scene.add.container(x, y).setScrollFactor(0).setDepth(DEPTH);
    const glow = this.scene.add.image(0, 0, 'glow').setDisplaySize(r * 3.2, r * 3.2).setTint(hex(C.gold)).setAlpha(0).setBlendMode(Phaser.BlendModes.ADD);
    const face = this.scene.add.graphics();
    const cool = this.scene.add.graphics();
    const ic = this.scene.add.image(0, -4, icon).setDisplaySize(r * 1.05, r * 1.05);
    const lt = this.scene.add.text(0, r * 0.62, label, textStyle(Math.round(r * 0.26))).setOrigin(0.5);
    root.add([glow, face, ic, cool, lt]);
    const b: ActionButton = { key, x, y, r, color, icon, pointerId: -1, root, face, cool, label: lt, enabled: true, glow };
    this.buttons.push(b);
    this.drawButton(b);
  }

  private drawButton(b: ActionButton): void {
    const pressed = b.pointerId >= 0;
    const g = b.face;
    g.clear();
    const col = b.enabled ? hex(b.color) : hex(C.steel600);
    g.fillStyle(hex(C.ink), 0.85).fillCircle(0, 5, b.r + 5);
    g.fillStyle(col, pressed ? 1 : 0.85).fillCircle(0, pressed ? 3 : 0, b.r);
    g.fillStyle(0xffffff, pressed ? 0.1 : 0.22).fillCircle(-b.r * 0.25, -b.r * 0.3 + (pressed ? 3 : 0), b.r * 0.45);
    g.lineStyle(4, 0xffffff, b.enabled ? 0.55 : 0.2).strokeCircle(0, pressed ? 3 : 0, b.r - 3);
    b.root.setScale(pressed ? 0.94 : 1);
    b.root.setAlpha(b.enabled ? 1 : 0.45);
  }

  setEnabled(key: ActionKey, on: boolean): void {
    const b = this.buttons.find((x) => x.key === key);
    if (b && b.enabled !== on) {
      b.enabled = on;
      this.drawButton(b);
    }
  }

  /** Cooldown pie (0 = ready, 1 = just used). */
  setCooldown(key: ActionKey, frac: number): void {
    const b = this.buttons.find((x) => x.key === key);
    if (!b) return;
    b.cool.clear();
    if (frac <= 0.001) return;
    b.cool.fillStyle(0x000000, 0.5);
    b.cool.slice(0, 0, b.r, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * frac, false);
    b.cool.fillPath();
  }

  setGlow(key: ActionKey, on: boolean, label?: string): void {
    const b = this.buttons.find((x) => x.key === key);
    if (!b) return;
    b.glow.setAlpha(on ? 0.75 + Math.sin(this.scene.time.now / 120) * 0.25 : 0);
    if (label) b.label.setText(label);
  }

  /** Small counter bubble on a button (e.g. blaster ammo). Pass null to hide. */
  setBadge(key: ActionKey, text: string | null, color: string = C.gold): void {
    const b = this.buttons.find((x) => x.key === key);
    if (!b) return;
    if (!b.badge) {
      const g = this.scene.add.graphics();
      const t = this.scene.add.text(b.r * 0.72, -b.r * 0.72, '', textStyle(22, C.ink, { strokeThickness: 0 })).setOrigin(0.5);
      b.root.add([g, t]);
      b.badge = { g, t, text: '' };
    }
    const bd = b.badge;
    const show = text !== null;
    bd.g.setVisible(show);
    bd.t.setVisible(show);
    if (!show || (text === bd.text && bd.t.style.color === color)) return;
    bd.text = text;
    bd.t.setText(text).setColor(color === C.gold ? C.ink : '#ffffff');
    const w = Math.max(40, bd.t.width + 18);
    const cx = b.r * 0.72;
    const cy = -b.r * 0.72;
    bd.g.clear();
    bd.g.fillStyle(hex(C.ink), 1).fillRoundedRect(cx - w / 2 - 3, cy - 18, w + 6, 36, 18);
    bd.g.fillStyle(hex(color), 1).fillRoundedRect(cx - w / 2, cy - 15, w, 30, 15);
  }

  private placeJoy(bx: number, by: number, kx: number, ky: number, resting: boolean): void {
    this.baseImg.setPosition(bx, by).setAlpha(resting ? 0.55 : 1);
    this.knobImg.setPosition(bx + kx, by + ky).setAlpha(resting ? 0.55 : 1);
  }

  private hitButton(p: Phaser.Input.Pointer): ActionButton | undefined {
    let best: ActionButton | undefined;
    let bestD = Infinity;
    for (const b of this.buttons) {
      const d = Phaser.Math.Distance.Between(p.x, p.y, b.x, b.y);
      if (d < b.r + 22 && d < bestD) {
        best = b;
        bestD = d;
      }
    }
    return best;
  }

  private onDown(p: Phaser.Input.Pointer): void {
    if (!this.enabled) return;
    const b = this.hitButton(p);
    if (b) {
      if (b.pointerId < 0) {
        b.pointerId = p.id;
        if (b.key === 'dash') this.dashLatch = true;
        this.drawButton(b);
      }
      return;
    }
    if (this.joyId < 0 && p.x < W * 0.58 && p.y > this.topY - 120) {
      this.joyId = p.id;
      this.joyBase.set(Phaser.Math.Clamp(p.x, JOY_R, W * 0.58), Phaser.Math.Clamp(p.y, this.topY, H(this.scene) - JOY_R + 20));
      this.joyVec.set(0, 0);
      this.placeJoy(this.joyBase.x, this.joyBase.y, 0, 0, false);
      this.onMove(p);
    }
  }

  private onMove(p: Phaser.Input.Pointer): void {
    if (p.id !== this.joyId) return;
    const dx = p.x - this.joyBase.x;
    const dy = p.y - this.joyBase.y;
    const len = Math.hypot(dx, dy);
    const k = len > JOY_R ? JOY_R / len : 1;
    this.joyVec.set((dx * k) / JOY_R, (dy * k) / JOY_R);
    this.placeJoy(this.joyBase.x, this.joyBase.y, dx * k, dy * k, false);
  }

  private onUp(p: Phaser.Input.Pointer): void {
    if (p.id === this.joyId) {
      this.joyId = -1;
      this.joyVec.set(0, 0);
      this.placeJoy(this.joyRest.x, this.joyRest.y, 0, 0, true);
    }
    for (const b of this.buttons)
      if (b.pointerId === p.id) {
        b.pointerId = -1;
        this.drawButton(b);
      }
  }

  releaseAll(): void {
    this.joyId = -1;
    this.joyVec.set(0, 0);
    this.placeJoy(this.joyRest.x, this.joyRest.y, 0, 0, true);
    for (const b of this.buttons) {
      b.pointerId = -1;
      this.drawButton(b);
    }
  }

  private held(key: ActionKey): boolean {
    return this.buttons.some((b) => b.key === key && b.pointerId >= 0);
  }

  read(): BattleInput {
    const k = this.keys;
    const down = (n: string) => !!k[n]?.isDown;
    let mx = this.joyVec.x;
    let my = this.joyVec.y;
    const kx = (down('D') || down('RIGHT') ? 1 : 0) - (down('A') || down('LEFT') ? 1 : 0);
    const ky = (down('S') || down('DOWN') ? 1 : 0) - (down('W') || down('UP') ? 1 : 0);
    if (kx || ky) {
      const l = Math.hypot(kx, ky);
      mx = kx / l;
      my = ky / l;
    }
    // small dead-zone on the stick
    if (Math.hypot(mx, my) < 0.18) {
      mx = 0;
      my = 0;
    }
    const keyDash = down('L') || down('SHIFT');
    const dash = this.dashLatch || (keyDash && !this.prevKeyDash);
    this.prevKeyDash = keyDash;
    this.dashLatch = false;
    if (!this.enabled) return { mx: 0, my: 0, attack: false, block: false, dash: false, shoot: false };
    return {
      mx,
      my,
      attack: this.held('attack') || down('J') || down('SPACE'),
      block: this.held('block') || down('K'),
      dash,
      shoot: this.held('shoot') || down('I') || down('E'),
    };
  }
}
