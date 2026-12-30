import * as Phaser from 'phaser';
import { SCREEN } from '../config/balance';
import { COLORS, GOAL_MARKER, WORLD } from '../config/theme';
import type { Goal } from '../core/goals';
import { addText } from './view';

interface Marker {
  readonly root: Phaser.GameObjects.Container;
  readonly depth: number;
}

/** 땅속에 꽂힌 1~3위의 깃발과 내 최고 기록의 점선 */
export class GoalMarkers {
  readonly root: Phaser.GameObjects.Container;
  private markers: readonly Marker[] = [];

  constructor(private readonly scene: Phaser.Scene) {
    this.root = scene.add.container(0, 0);
  }

  setGoals(goals: readonly Goal[], depth: number): void {
    this.root.removeAll(true);
    // 깊이가 같은 깃발은 한 깃대에 위아래로 단다
    const flagsAt = new Map<number, number>();
    this.markers = goals.map((goal) => {
      const slot = flagsAt.get(goal.depth) ?? 0;
      if (goal.kind === 'rank') flagsAt.set(goal.depth, slot + 1);
      const parts = goal.kind === 'rank' ? this.createFlag(goal, slot) : this.createLine();
      return { root: this.scene.add.container(0, 0, parts), depth: goal.depth };
    });
    this.root.add(this.markers.map(({ root }) => root));
    this.update(depth);
  }

  /** 지금 깊이를 기준으로 자리를 옮기고, 화면 밖의 표시는 숨긴다 */
  update(depth: number): void {
    for (const { root, depth: markerDepth } of this.markers) {
      const rows = markerDepth - depth;
      root
        .setY(WORLD.groundY + rows * WORLD.blockSize)
        .setVisible(rows >= -GOAL_MARKER.rowsAbove && rows <= GOAL_MARKER.rowsBelow);
    }
  }

  private createFlag(
    { rank, nickname }: Extract<Goal, { kind: 'rank' }>,
    slot: number,
  ): Phaser.GameObjects.GameObject[] {
    const { poleX, poleHeight, flagHeight, flagGap, flagWidth, textSize, padding } = GOAL_MARKER;
    const color = GOAL_MARKER.rankColors[rank - 1] ?? COLORS.subFlag;
    const top = -poleHeight + slot * (flagHeight + flagGap);
    const text = addText(
      this.scene,
      poleX + padding,
      top + flagHeight / 2,
      `${rank}위 ${nickname}`,
      textSize,
      GOAL_MARKER.textColor,
    ).setOrigin(0, 0.5);
    const maxTextWidth = flagWidth - padding * 2 - GOAL_MARKER.notch;
    if (text.width > maxTextWidth) text.setScale(maxTextWidth / text.width);
    const width = text.displayWidth + padding * 2 + GOAL_MARKER.notch;
    const cloth = this.scene.add.graphics();
    cloth.fillStyle(GOAL_MARKER.poleColor).fillRect(poleX - 3, -poleHeight - 3, 3, poleHeight + 3);
    // 끝이 제비꼬리처럼 갈라진 깃발
    cloth.fillStyle(color).fillPoints(
      [
        new Phaser.Math.Vector2(poleX, top),
        new Phaser.Math.Vector2(poleX + width, top),
        new Phaser.Math.Vector2(poleX + width - GOAL_MARKER.notch, top + flagHeight / 2),
        new Phaser.Math.Vector2(poleX + width, top + flagHeight),
        new Phaser.Math.Vector2(poleX, top + flagHeight),
      ],
      true,
    );
    return [cloth, text];
  }

  private createLine(): Phaser.GameObjects.GameObject[] {
    const { dash, dashGap, lineHeight, lineLabelX, textSize } = GOAL_MARKER;
    const line = this.scene.add.graphics();
    line.fillStyle(COLORS.bestLine);
    for (let x = 0; x < SCREEN.width; x += dash + dashGap) {
      line.fillRect(x, -lineHeight / 2, dash, lineHeight);
    }
    const label = addText(this.scene, lineLabelX, -11, '내 최고 기록', textSize, COLORS.bestText)
      .setOrigin(0, 0.5)
      .setStroke('#1b1410', 4);
    return [line, label];
  }
}
