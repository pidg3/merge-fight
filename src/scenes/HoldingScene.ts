import Phaser from 'phaser';
import { sfx, unlockAudio } from '../sound.ts';

const W = 720;
const H = 1280;
const FLOOR_Y = 1000;
const COLORS = [0xff5d8f, 0x4dd4ff, 0xffd23f, 0x7cff6b, 0xb67dff] as const;

/** A tappable blob character: an image plus a little state. */
interface Blob {
  sprite: Phaser.GameObjects.Image;
  colorIdx: number;
  jumping: boolean;
}

function color(idx: number): number {
  return COLORS[idx % COLORS.length] ?? COLORS[0];
}

// Draws a round "blob" character into a reusable texture: body, shine and two eyes.
function makeBlobTexture(scene: Phaser.Scene, key: string, fill: number, size: number): void {
  const g = scene.make.graphics({ x: 0, y: 0 }, false);
  const r = size / 2;
  g.fillStyle(fill, 1).fillCircle(r, r, r);
  g.fillStyle(0xffffff, 0.35).fillEllipse(r - r * 0.35, r - r * 0.45, r * 0.6, r * 0.35);
  g.fillStyle(0xffffff, 1).fillCircle(r - r * 0.32, r - r * 0.05, r * 0.22).fillCircle(r + r * 0.32, r - r * 0.05, r * 0.22);
  g.fillStyle(0x1b1035, 1).fillCircle(r - r * 0.28, r, r * 0.11).fillCircle(r + r * 0.36, r, r * 0.11);
  g.generateTexture(key, size, size);
  g.destroy();
}

export class HoldingScene extends Phaser.Scene {
  private hint!: Phaser.GameObjects.Text;

  constructor() {
    super('holding');
  }

  create(): void {
    COLORS.forEach((c, i) => makeBlobTexture(this, `blob${i}`, c, 160));
    this.makeStars();

    // Title
    const title = this.add.text(W / 2, 260, 'MERGE\nFIGHT', {
      fontFamily: 'Arial Black, Arial, sans-serif',
      fontSize: '130px',
      color: '#ffd23f',
      align: 'center',
      stroke: '#ff5d8f',
      strokeThickness: 14,
      lineSpacing: -10,
    }).setOrigin(0.5);
    this.tweens.add({ targets: title, scale: 1.05, duration: 900, yoyo: true, repeat: -1, ease: 'Sine.easeInOut' });

    this.add.text(W / 2, 500, 'coming soon!', {
      fontFamily: 'Arial, sans-serif', fontSize: '40px', color: '#ffffff',
    }).setOrigin(0.5).setAlpha(0.8);

    // Floor
    this.add.rectangle(W / 2, FLOOR_Y + 140, W, 280, 0x2e1f5e);
    this.add.rectangle(W / 2, FLOOR_Y + 2, W, 6, 0x4dd4ff);

    // Two blobs that hop around
    this.spawnBlob(220, 0);
    this.spawnBlob(500, 1);

    this.hint = this.add.text(W / 2, 1180, 'tap a blob to make it jump', {
      fontFamily: 'Arial, sans-serif', fontSize: '34px', color: '#ffffff',
    }).setOrigin(0.5);
    this.tweens.add({ targets: this.hint, alpha: 0.3, duration: 700, yoyo: true, repeat: -1 });

    this.add.text(W - 16, H - 16, __APP_VERSION__, {
      fontFamily: 'monospace', fontSize: '22px', color: '#ffffff',
    }).setOrigin(1, 1).setAlpha(0.4);

    this.input.on('pointerdown', () => unlockAudio());
  }

  private makeStars(): void {
    for (let i = 0; i < 60; i++) {
      const s = this.add.circle(Phaser.Math.Between(0, W), Phaser.Math.Between(0, FLOOR_Y - 40), Phaser.Math.Between(1, 3), 0xffffff);
      this.tweens.add({ targets: s, alpha: 0.2, duration: Phaser.Math.Between(600, 1800), yoyo: true, repeat: -1, delay: Phaser.Math.Between(0, 1500) });
    }
  }

  private spawnBlob(x: number, colorIdx: number): Blob {
    const sprite = this.add.image(x, FLOOR_Y - 80, `blob${colorIdx}`).setInteractive({ useHandCursor: true });
    const blob: Blob = { sprite, colorIdx, jumping: false };
    // Idle "breathing" squash
    this.tweens.add({ targets: sprite, scaleY: 0.92, scaleX: 1.06, duration: 500, yoyo: true, repeat: -1, ease: 'Sine.easeInOut' });
    sprite.on('pointerdown', () => {
      unlockAudio();
      this.jump(blob);
    });
    return blob;
  }

  private jump(blob: Blob): void {
    if (blob.jumping) return;
    blob.jumping = true;
    this.hint.setText('nice! the real game is on its way');
    sfx.jump();

    // Change colour on every jump - a little preview of "merging"
    blob.colorIdx = (blob.colorIdx + 1) % COLORS.length;
    blob.sprite.setTexture(`blob${blob.colorIdx}`);

    this.tweens.add({
      targets: blob.sprite,
      y: FLOOR_Y - 420,
      angle: 360,
      duration: 420,
      ease: 'Quad.easeOut',
      yoyo: true,
      onComplete: () => {
        blob.sprite.angle = 0;
        blob.jumping = false;
        sfx.pop();
        this.burst(blob.sprite.x, FLOOR_Y - 10, color(blob.colorIdx));
        this.tweens.add({ targets: blob.sprite, scaleX: 1.3, scaleY: 0.7, duration: 90, yoyo: true });
      },
    });
  }

  private burst(x: number, y: number, fill: number): void {
    for (let i = 0; i < 12; i++) {
      const p = this.add.circle(x, y, Phaser.Math.Between(6, 12), fill);
      const a = Phaser.Math.FloatBetween(Math.PI, Math.PI * 2);
      const d = Phaser.Math.Between(80, 180);
      this.tweens.add({
        targets: p,
        x: x + Math.cos(a) * d,
        y: y + Math.sin(a) * d,
        alpha: 0,
        scale: 0.2,
        duration: 500,
        ease: 'Quad.easeOut',
        onComplete: () => p.destroy(),
      });
    }
  }
}
