import Phaser from 'phaser';
import { HoldingScene } from './scenes/HoldingScene.js';

// Portrait phone layout. FIT scaling keeps a 9:16 play area and letterboxes the rest.
new Phaser.Game({
  type: Phaser.AUTO,
  parent: 'game',
  backgroundColor: '#1b1035',
  scale: {
    mode: Phaser.Scale.FIT,
    autoCenter: Phaser.Scale.CENTER_BOTH,
    width: 720,
    height: 1280,
  },
  scene: [HoldingScene],
});
