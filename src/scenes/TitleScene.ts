import * as Phaser from 'phaser';
import { SCREEN } from '../config/balance';
import { COLORS, TITLE_MINER } from '../config/theme';
import { createGear, createItem } from '../core/gear';
import { CALM_MUSIC, setMusic } from '../services/sound';
import { loadBest } from '../services/storage';
import { Button } from '../ui/Button';
import { addDiamond } from '../ui/diamond';
import { formatDepth } from '../ui/labels';
import { MinerView } from '../ui/MinerView';
import { SettingsWindow } from '../ui/SettingsWindow';
import { addText, setupCamera } from '../ui/view';

const CENTER_X = SCREEN.width / 2;

export class TitleScene extends Phaser.Scene {
  constructor() {
    super('Title');
  }

  create(): void {
    setupCamera(this);
    setMusic(CALM_MUSIC);
    this.add.rectangle(0, 0, SCREEN.width, SCREEN.height, COLORS.shaft).setOrigin(0);
    const gear = {
      ...createGear(),
      pickaxe: createItem('pickaxe', 'gold'),
      armor: createItem('armor', 'gold'),
    };
    new MinerView(this, TITLE_MINER).update(gear, false, false);
    addText(this, CENTER_X, 310, 'THE MINER', 36);
    addText(
      this,
      CENTER_X,
      365,
      '최고 기록에 도전하세요',
      16,
      COLORS.subText,
    );
    new Button(this, {
      x: CENTER_X,
      y: 425,
      width: 200,
      height: 58,
      label: '시작',
      // 데이터를 비워서 넘기지 않으면 이전 판의 데이터가 남는다
      onClick: () => this.scene.start('Game', {}),
    });

    new Button(this, {
      x: CENTER_X - 52,
      y: 492,
      width: 96,
      height: 50,
      label: '랭킹',
      onClick: () => this.scene.start('Ranking'),
    });
    new Button(this, {
      x: CENTER_X + 52,
      y: 492,
      width: 96,
      height: 50,
      label: '설정',
      onClick: () => settingsWindow.open(),
    });

    const best = loadBest();
    if (best) {
      const text = addText(
        this,
        CENTER_X,
        542,
        `내 최고 기록 ${formatDepth(best.depth)}`,
        18,
        COLORS.warnText,
      );
      if (best.hasDiamond) addDiamond(this, text.x + text.width / 2 + 16, 542, 0.18);
    }

    if (import.meta.env.DEV) {
      new Button(this, {
        x: CENTER_X,
        y: 594,
        width: 150,
        height: 44,
        label: '테스트 설정',
        fontSize: 16,
        onClick: () => this.scene.start('Dev'),
      });
    }
    // 버튼보다 앞에 보이도록 마지막에 만든다
    const settingsWindow = new SettingsWindow(this);
  }
}
