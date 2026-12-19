// The game menu (map + title screen): sound, restart the levels, or wipe the save.
import Phaser from 'phaser';
import { game } from '../state/session.ts';
import { resetLevels } from '../state/store.ts';
import { sfx } from '../sound.ts';
import { H, W, textStyle } from './theme.ts';
import { button, dialog, panel } from './widgets.ts';

export function openGameMenu(scene: Phaser.Scene, onChanged: () => void): Phaser.GameObjects.Container {
  const h = H(scene);
  const root = scene.add.container(0, 0).setDepth(20000);
  root.add(scene.add.rectangle(W / 2, h / 2, W, h, 0x000000, 0.65).setInteractive());
  const pw = 580;
  const ph = 640;
  const p = panel(scene, W / 2 - pw / 2, h / 2 - ph / 2, pw, ph, { title: 'MENU' });
  root.add(p);
  const close = () => root.destroy();

  const sound = button(scene, pw / 2, 110, 420, 80, game.muted ? 'SOUND: OFF' : 'SOUND: ON', game.muted ? 'grey' : 'blue', () => {
    game.setMuted(!game.muted);
    close();
    openGameMenu(scene, onChanged);
  }, { fontSize: 32 });
  p.add(sound);

  p.add(
    button(scene, pw / 2, 230, 420, 92, 'RESTART LEVELS', 'gold', () => {
      dialog(scene, 'Go back to Stage 1-1 and play every level again?\nYou KEEP your items, credits and upgrades.', [
        { label: 'CANCEL', color: 'grey' },
        {
          label: 'RESTART',
          color: 'gold',
          onClick: () => {
            resetLevels(game.state);
            game.save();
            close();
            onChanged();
          },
        },
      ], { title: 'RESTART LEVELS' });
    }, { fontSize: 32, sub: 'keep your gear' }),
  );

  p.add(
    button(scene, pw / 2, 360, 420, 92, 'NEW GAME', 'red', () => {
      dialog(scene, 'Wipe EVERYTHING and start a brand-new game?\nAll items, credits and levels will be lost.', [
        { label: 'CANCEL', color: 'grey' },
        {
          label: 'WIPE IT',
          color: 'red',
          onClick: () => {
            game.reset();
            close();
            onChanged();
          },
        },
      ], { title: 'NEW GAME' });
    }, { fontSize: 32, sub: 'start from nothing' }),
  );

  p.add(scene.add.text(pw / 2, 450, `Levels beaten: ${game.state.completedStages.length}`, textStyle(22, '#c3cad1')).setOrigin(0.5));
  p.add(button(scene, pw / 2, ph - 76, 300, 80, 'CLOSE', 'green', () => close(), { fontSize: 32 }));
  sfx.click();
  root.setAlpha(0);
  scene.tweens.add({ targets: root, alpha: 1, duration: 120 });
  return root;
}
