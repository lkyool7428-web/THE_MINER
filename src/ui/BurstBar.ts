import * as Phaser from 'phaser';
import { RULES_V2, SCREEN } from '../config/balance';
import { BURST, COLORS } from '../config/theme';
import { isFever } from '../core/burst';
import type { RunState } from '../core/run';
import { addText } from './view';

const { fever } = RULES_V2;

/** 피버 게이지와 콤보 수 */
export class BurstBar {
  private readonly fill: Phaser.GameObjects.Rectangle;
  private readonly label: Phaser.GameObjects.Text;
  private readonly comboCount: Phaser.GameObjects.Text;
  private readonly comboLabel: Phaser.GameObjects.Text;

  constructor(scene: Phaser.Scene) {
    const { y, width, height } = BURST.bar;
    const centerX = SCREEN.width / 2;
    scene.add.rectangle(centerX, y, width, height, COLORS.buttonDisabled);
    this.fill = scene.add
      .rectangle(centerX - width / 2, y, width, height, COLORS.fever)
      .setOrigin(0, 0.5);
    this.label = addText(scene, centerX, y, '', 11);
    this.comboCount = addText(scene, BURST.combo.x, BURST.combo.y, '', 28, COLORS.warnText).setStroke(
      '#1b1410',
      5,
    );
    this.comboLabel = addText(scene, BURST.combo.x, BURST.combo.y + 23, '콤보', 13).setStroke(
      '#1b1410',
      4,
    );
  }

  update(run: RunState): void {
    const active = isFever(run);
    this.fill.scaleX = active
      ? run.feverMs / fever.durationMs
      : run.feverGauge / fever.gaugeMax;
    this.fill.setFillStyle(active ? COLORS.feverActive : COLORS.fever);
    this.label.setText(
      active
        ? `피버 타임! ${(run.feverMs / 1000).toFixed(1)}초`
        : `피버 ${run.feverGauge}/${fever.gaugeMax}`,
    );
    // 전투 중에는 콤보가 멈추고, 같은 자리에 공격 예고가 나온다
    const showCombo = run.combo >= BURST.combo.showFrom && !run.enemy;
    this.comboCount.setVisible(showCombo).setText(`${run.combo}`);
    this.comboLabel.setVisible(showCombo);
  }
}
