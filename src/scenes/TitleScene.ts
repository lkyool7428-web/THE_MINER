import * as Phaser from 'phaser';
import { SCREEN } from '../config/balance';
import { COLORS } from '../config/theme';
import { Button } from '../ui/Button';
import { addText, setupCamera } from '../ui/view';

const CENTER_X = SCREEN.width / 2;

export class TitleScene extends Phaser.Scene {
  constructor() {
    super('Title');
  }

  create(): void {
    setupCamera(this);
    this.add.rectangle(0, 0, SCREEN.width, SCREEN.height, COLORS.shaft).setOrigin(0);
    this.drawDiamond(CENTER_X, 190);
    addText(this, CENTER_X, 310, '블루 다이아 광산', 36);
    addText(
      this,
      CENTER_X,
      365,
      '화면을 연타해 땅을 파 내려가세요',
      16,
      COLORS.subText,
    );
    new Button(this, {
      x: CENTER_X,
      y: 460,
      width: 200,
      height: 60,
      label: '시작',
      onClick: () => this.scene.start('Game'),
    });
  }

  private drawDiamond(x: number, y: number): void {
    const g = this.add.graphics({ x, y });
    g.fillStyle(COLORS.diamond).fillTriangle(-60, -15, 60, -15, 0, 60);
    g.fillStyle(COLORS.diamondLight)
      .fillTriangle(-60, -15, -35, -50, -20, -15)
      .fillTriangle(-20, -15, 0, -50, 20, -15)
      .fillTriangle(60, -15, 35, -50, 20, -15);
    g.fillStyle(COLORS.diamond)
      .fillTriangle(-35, -50, 0, -50, -20, -15)
      .fillTriangle(35, -50, 0, -50, 20, -15);
  }
}
