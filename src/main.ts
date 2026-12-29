import * as Phaser from 'phaser';
import { SCREEN } from './config/balance';
import { RENDER_SCALE } from './config/theme';
import { BootScene } from './scenes/BootScene';
import { GameScene } from './scenes/GameScene';
import { TitleScene } from './scenes/TitleScene';

/** 여러 손가락으로 번갈아 두드리는 입력도 받는다 */
const MAX_TOUCHES = 5;

new Phaser.Game({
  type: Phaser.AUTO,
  parent: 'game',
  backgroundColor: '#120d0a',
  scale: {
    mode: Phaser.Scale.FIT,
    autoCenter: Phaser.Scale.CENTER_BOTH,
    width: SCREEN.width * RENDER_SCALE,
    height: SCREEN.height * RENDER_SCALE,
  },
  input: { activePointers: MAX_TOUCHES },
  disableContextMenu: true,
  scene: [BootScene, TitleScene, GameScene],
});

// iOS 사파리는 viewport 설정을 무시하고 두 손가락 확대를 허용하므로 따로 막는다
document.addEventListener('gesturestart', (event) => event.preventDefault());
