import * as Phaser from 'phaser';
import { SCREEN } from './config/balance';
import { RENDER_SCALE } from './config/theme';
import { BootScene } from './scenes/BootScene';
import { GameScene } from './scenes/GameScene';
import { RankingScene } from './scenes/RankingScene';
import { ResultScene } from './scenes/ResultScene';
import { TitleScene } from './scenes/TitleScene';
import { initSound } from './services/sound';

/** 여러 손가락으로 번갈아 두드리는 입력도 받는다 */
const MAX_TOUCHES = 5;

const game = new Phaser.Game({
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
  // 소리는 services/sound.ts에서 직접 만들어 낸다
  audio: { noAudio: true },
  scene: [BootScene, TitleScene, GameScene, ResultScene, RankingScene],
});

initSound();

// 배포 빌드에서는 이 조건이 거짓이라 테스트 화면 코드가 통째로 빠진다
if (import.meta.env.DEV) {
  void import('./scenes/DevScene').then(({ DevScene }) => game.scene.add('Dev', DevScene));
}

// iOS 사파리는 viewport 설정을 무시하고 두 손가락 확대를 허용하므로 따로 막는다
document.addEventListener('gesturestart', (event) => event.preventDefault());
