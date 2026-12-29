import * as Phaser from 'phaser';
import { SCREEN } from '../config/balance';
import { COLORS, RESULT } from '../config/theme';
import type { RunSetup } from '../core/run';
import { loadBest, saveIfBest } from '../services/storage';
import { Button } from '../ui/Button';
import { addDiamond } from '../ui/diamond';
import { formatDepth } from '../ui/labels';
import { addText, setupCamera } from '../ui/view';

export interface ResultData {
  readonly depth: number;
  readonly hasDiamond: boolean;
  /** 개발 모드의 테스트 시작 설정으로 한 판이면 그 설정 */
  readonly setup?: RunSetup | undefined;
}

const CENTER_X = SCREEN.width / 2;

export class ResultScene extends Phaser.Scene {
  constructor() {
    super('Result');
  }

  create({ depth, hasDiamond, setup }: ResultData): void {
    setupCamera(this);
    this.add.rectangle(0, 0, SCREEN.width, SCREEN.height, COLORS.shaft).setOrigin(0);
    addText(this, CENTER_X, 90, '게임 오버', 34);
    addText(this, CENTER_X, 150, '내려간 깊이', 16, COLORS.subText);
    addText(this, CENTER_X, 195, formatDepth(depth), 52);

    addDiamond(this, CENTER_X, 275, 0.5).setAlpha(hasDiamond ? 1 : 0.2);
    addText(
      this,
      CENTER_X,
      325,
      hasDiamond ? '파란 다이아몬드 획득!' : '파란 다이아몬드를 찾지 못했어요',
      16,
      hasDiamond ? COLORS.diamondText : COLORS.subText,
    );
    this.showBest(depth, hasDiamond, setup !== undefined);

    const retry = new Button(this, {
      x: CENTER_X,
      y: 450,
      width: 200,
      height: 60,
      label: '다시 하기',
      onClick: () => this.scene.start('Game', { setup }),
    });
    const home = new Button(this, {
      x: CENTER_X,
      y: 525,
      width: 200,
      height: 52,
      label: '처음 화면',
      fontSize: 18,
      onClick: () => this.scene.start('Title'),
    });
    // 연타하던 손가락이 버튼을 바로 누르지 않게 잠깐 막아 둔다
    retry.setEnabled(false);
    home.setEnabled(false);
    this.time.delayedCall(RESULT.buttonDelayMs, () => {
      retry.setEnabled(true);
      home.setEnabled(true);
    });
  }

  private showBest(depth: number, hasDiamond: boolean, isTestRun: boolean): void {
    if (import.meta.env.DEV && isTestRun) {
      addText(this, CENTER_X, 375, '테스트 판은 기록을 저장하지 않아요', 16, COLORS.warnText);
      return;
    }
    const isNewBest = saveIfBest({ depth, hasDiamond });
    const best = Math.max(depth, loadBest()?.depth ?? 0);
    addText(
      this,
      CENTER_X,
      375,
      isNewBest ? '최고 기록을 새로 세웠어요!' : `내 최고 기록 ${formatDepth(best)}`,
      18,
      COLORS.warnText,
    );
  }
}
