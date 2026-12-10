import Phaser from 'phaser';
import '@fontsource/bangers/latin-400.css';
import '@fontsource/russo-one/latin-400.css';
import { BootScene } from './scenes/BootScene.ts';
import { TitleScene } from './scenes/TitleScene.ts';
import { MapScene } from './scenes/MapScene.ts';
import { InventoryScene } from './scenes/InventoryScene.ts';
import { CraftScene } from './scenes/CraftScene.ts';
import { BattleScene } from './scenes/BattleScene.ts';
import { W } from './ui/theme.ts';
import { game } from './state/session.ts';

// Portrait, 720 wide. Height follows the screen's aspect ratio (between 16:9 and ~20:9)
// so tall phones are filled instead of letterboxed.
function gameHeight(): number {
  const el = document.getElementById('game');
  const w = el?.clientWidth || window.innerWidth;
  const h = el?.clientHeight || window.innerHeight;
  const ratio = h / Math.max(1, w);
  return Math.round(W * Math.min(Math.max(ratio, 16 / 9), 21 / 9));
}

const phaserGame = new Phaser.Game({
  type: Phaser.AUTO,
  parent: 'game',
  backgroundColor: '#11151b',
  scale: {
    mode: Phaser.Scale.FIT,
    autoCenter: Phaser.Scale.CENTER_BOTH,
    width: W,
    height: gameHeight(),
  },
  input: { activePointers: 4 },
  scene: [BootScene, TitleScene, MapScene, InventoryScene, CraftScene, BattleScene],
});

// Handy for automated tests and debugging in the browser console.
(window as unknown as { __mf: unknown }).__mf = { game, phaser: phaserGame };
