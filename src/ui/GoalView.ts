import * as Phaser from 'phaser';
import { SCREEN } from '../config/balance';
import { COLORS, GOAL_BAR, GOAL_CHEER } from '../config/theme';
import type { Goal, GoalTracker } from '../core/goals';
import { FloatingText } from './FloatingText';
import { getCheerText, getGoalText } from './labels';
import { addText } from './view';

/** 화면 위의 다음 목표와, 목표를 넘어선 순간의 축하 문구 */
export class GoalView {
  private readonly back: Phaser.GameObjects.Rectangle;
  private readonly text: Phaser.GameObjects.Text;
  private readonly cheer: FloatingText;

  constructor(scene: Phaser.Scene) {
    const { y, height, size } = GOAL_BAR;
    this.back = scene.add
      .rectangle(SCREEN.width / 2, y, 0, height, COLORS.hud, GOAL_BAR.alpha)
      .setVisible(false);
    this.text = addText(scene, SCREEN.width / 2, y, '', size, COLORS.warnText);
    this.cheer = new FloatingText(scene, GOAL_CHEER.y, GOAL_CHEER.rise, GOAL_CHEER.ms);
  }

  update(tracker: GoalTracker, depth: number): void {
    const message = getGoalText(tracker, depth);
    if (message === this.text.text) return;
    this.text.setText(message);
    this.back
      .setVisible(message !== '')
      .setSize(this.text.width + GOAL_BAR.padding * 2, GOAL_BAR.height)
      .setX(SCREEN.width / 2)
      .setOrigin(0.5);
  }

  playPassed(goal: Goal): void {
    this.cheer.show(getCheerText(goal), COLORS.warnText, { size: GOAL_CHEER.size });
  }
}
