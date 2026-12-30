import * as Phaser from 'phaser';
import { SCREEN } from '../config/balance';
import { COLORS, RESULT } from '../config/theme';
import type { EndReason, RunSetup } from '../core/run';
import { isRankingReady, submitScore } from '../services/ranking';
import { CALM_MUSIC, setMusic } from '../services/sound';
import { loadBest, loadNickname, saveIfBest, saveNickname } from '../services/storage';
import { Button } from '../ui/Button';
import { addDiamond } from '../ui/diamond';
import { formatDepth } from '../ui/labels';
import { openNicknameForm } from '../ui/nicknameForm';
import { addText, setupCamera } from '../ui/view';

export interface ResultData {
  readonly runId: string;
  readonly depth: number;
  readonly hasDiamond: boolean;
  readonly playMs: number;
  readonly reason: EndReason;
  /** 개발 모드의 테스트 시작 설정으로 한 판이면 그 설정 */
  readonly setup?: RunSetup | undefined;
}

/** 판이 끝난 이유를 글과 색으로 구분한다 */
const END_MESSAGES: Readonly<Record<EndReason, { text: string; color: string }>> = {
  hp: { text: '체력이 모두 떨어졌어요', color: COLORS.dangerText },
  time: { text: '시간이 다 됐어요', color: COLORS.warnText },
};

const CENTER_X = SCREEN.width / 2;

export class ResultScene extends Phaser.Scene {
  constructor() {
    super('Result');
  }

  create(data: ResultData): void {
    const { depth, hasDiamond, setup, reason } = data;
    setupCamera(this);
    setMusic(CALM_MUSIC);
    this.add.rectangle(0, 0, SCREEN.width, SCREEN.height, COLORS.shaft).setOrigin(0);
    addText(this, CENTER_X, 66, '게임 오버', 34);
    addText(this, CENTER_X, 108, END_MESSAGES[reason].text, 18, END_MESSAGES[reason].color);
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
    const canRegister = setup === undefined && isRankingReady();
    const register = this.addRegisterButton(data);

    const retry = new Button(this, {
      x: CENTER_X,
      y: 504,
      width: 200,
      height: 54,
      label: '다시 하기',
      onClick: () => this.scene.start('Game', { setup }),
    });
    const home = new Button(this, {
      x: CENTER_X,
      y: 570,
      width: 200,
      height: 50,
      label: '처음 화면',
      fontSize: 18,
      onClick: () => this.scene.start('Title'),
    });
    // 연타하던 손가락이 버튼을 바로 누르지 않게 잠깐 막아 둔다
    register.setEnabled(false);
    retry.setEnabled(false);
    home.setEnabled(false);
    this.time.delayedCall(RESULT.buttonDelayMs, () => {
      register.setEnabled(canRegister);
      retry.setEnabled(true);
      home.setEnabled(true);
    });
  }

  private addRegisterButton(data: ResultData): Button {
    let registered = false;
    const button = new Button(this, {
      x: CENTER_X,
      y: 436,
      width: 200,
      height: 58,
      label: isRankingReady() ? '랭킹 등록' : '랭킹 준비 중',
      onClick: () => {
        if (registered) {
          this.scene.start('Ranking');
          return;
        }
        openNicknameForm({
          initial: loadNickname(),
          onSubmit: async (nickname) => {
            const { runId, depth, playMs, hasDiamond } = data;
            const result = await submitScore({ runId, nickname, depth, playMs, hasDiamond });
            if (!result.ok) return result.message;
            saveNickname(nickname);
            registered = true;
            button.setLabel(result.rank === null ? '등록 완료 · 랭킹' : `${result.rank}위 · 랭킹 보기`);
            return null;
          },
        });
      },
    });
    return button;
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
