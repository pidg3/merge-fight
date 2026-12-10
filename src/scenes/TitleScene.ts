import Phaser from 'phaser';
import { C, hex } from '../art/palette.ts';
import { game } from '../state/session.ts';
import { sfx, unlockAudio } from '../sound.ts';
import { H, W, textStyle, titleStyle } from '../ui/theme.ts';
import { button, dialog } from '../ui/widgets.ts';

export class TitleScene extends Phaser.Scene {
  constructor() {
    super('title');
  }

  create(): void {
    const h = H(this);
    // Corridor backdrop
    this.add.tileSprite(W / 2, h / 2, W, h, 'floor').setAlpha(0.55);
    this.add.tileSprite(55, h / 2, 110, h, 'wall_l');
    this.add.tileSprite(W - 55, h / 2, 110, h, 'wall_r');
    const g = this.add.graphics();
    g.fillGradientStyle(0x0b0e13, 0x0b0e13, 0x0b0e13, 0x0b0e13, 0.9, 0.9, 0.2, 0.2).fillRect(0, 0, W, h * 0.55);
    g.fillGradientStyle(0x0b0e13, 0x0b0e13, 0x0b0e13, 0x0b0e13, 0, 0, 0.85, 0.85).fillRect(0, h * 0.6, W, h * 0.4);

    // Title
    const title = this.add.container(W / 2, h * 0.2);
    const t1 = this.add.text(0, -70, 'MERGE', titleStyle(150, C.gold)).setOrigin(0.5);
    const t2 = this.add.text(0, 60, 'FIGHT', titleStyle(170, '#ffffff')).setOrigin(0.5);
    t1.setShadow(6, 8, '#000000', 0, true, true);
    t2.setShadow(6, 8, '#000000', 0, true, true);
    t2.setTint(0xffffff, 0xffffff, hex(C.cyan), hex(C.cyan));
    title.add([t1, t2]);
    this.tweens.add({ targets: title, scale: 1.03, yoyo: true, repeat: -1, duration: 1100, ease: 'Sine.easeInOut' });

    // Hero vs enemies tableau
    const y = h * 0.6;
    this.add.image(W / 2 - 20, y + 10, 'shadow').setDisplaySize(140, 40);
    this.add.image(W / 2 + 190, y - 70, 'shadow').setDisplaySize(160, 40);
    const glow = this.add.image(W / 2, y - 140, 'glow').setScale(4).setTint(hex(C.cyan)).setAlpha(0.25);
    this.tweens.add({ targets: glow, alpha: 0.4, yoyo: true, repeat: -1, duration: 900 });
    const pir = this.add.image(W / 2 + 190, y - 70, 'enemy_pirate_0').setOrigin(0.5, 0.96).setScale(-1.1, 1.1);
    const drone = this.add.image(W / 2 - 200, y - 300, 'enemy_drone').setScale(1.1);
    this.tweens.add({ targets: drone, y: drone.y - 20, yoyo: true, repeat: -1, duration: 900, ease: 'Sine.easeInOut' });
    const shield = this.add.image(W / 2 + 50, y - 110, 'item_energy_shield').setScale(0.55);
    const sword = this.add.image(W / 2 - 70, y - 120, 'item_plasma_sword').setScale(0.6).setAngle(-40);
    const hero = this.add.image(W / 2 - 20, y + 10, 'hero_0').setOrigin(0.5, 0.96).setScale(1.5);
    this.children.bringToTop(shield);
    this.tweens.add({ targets: [hero], y: y + 4, yoyo: true, repeat: -1, duration: 500, ease: 'Sine.easeInOut' });
    this.tweens.add({ targets: sword, angle: -10, yoyo: true, repeat: -1, duration: 700, ease: 'Sine.easeInOut' });
    void pir;

    const started = game.state.completedStages.length > 0;
    button(this, W / 2, h * 0.78, 420, 110, started ? 'CONTINUE' : 'PLAY', 'green', () => {
      unlockAudio();
      sfx.pop();
      this.scene.start('map');
    }, { fontSize: 50 });

    if (started) {
      this.add
        .text(W / 2, h * 0.88, 'New game', textStyle(24, C.steel300))
        .setOrigin(0.5)
        .setInteractive({ useHandCursor: true })
        .on('pointerup', () =>
          dialog(this, 'Start over? All progress and items will be lost.', [
            { label: 'CANCEL', color: 'grey' },
            {
              label: 'RESET',
              color: 'red',
              onClick: () => {
                game.reset();
                this.scene.restart();
              },
            },
          ]),
        );
    }
    this.add.text(W - 16, h - 16, __APP_VERSION__, textStyle(18, '#ffffff')).setOrigin(1, 1).setAlpha(0.5);
    this.input.once('pointerdown', () => unlockAudio());
  }
}
