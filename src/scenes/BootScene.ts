import * as Phaser from 'phaser';
import { SCREEN } from '../config/balance';
import { COLORS, LOADING } from '../config/theme';
import { createArtTasks } from '../ui/art/textures';
import { addText, setupCamera } from '../ui/view';

/** 게임에 쓸 그림을 코드로 그려 두고 타이틀로 넘어간다 */
export class BootScene extends Phaser.Scene {
  private tasks: (() => void)[] = [];
  private done = 0;
  private bar!: Phaser.GameObjects.Rectangle;

  constructor() {
    super('Boot');
  }

  create(): void {
    setupCamera(this);
    const { barWidth, barHeight } = LOADING;
    const x = SCREEN.width / 2;
    const y = SCREEN.height / 2;
    this.add.rectangle(0, 0, SCREEN.width, SCREEN.height, COLORS.shaft).setOrigin(0);
    addText(this, x, y - 30, '광산을 준비하고 있어요', 18);
    this.add.rectangle(x, y, barWidth, barHeight, COLORS.buttonDisabled);
    this.bar = this.add
      .rectangle(x - barWidth / 2, y, barWidth, barHeight, COLORS.fever)
      .setOrigin(0, 0.5);
    this.tasks = createArtTasks(this.textures);
  }

  override update(): void {
    // 느린 휴대폰에서도 멈춘 것처럼 보이지 않게 조금씩 나눠 그린다
    const until = performance.now() + LOADING.budgetMs;
    while (this.done < this.tasks.length && performance.now() < until) {
      this.tasks[this.done]?.();
      this.done += 1;
    }
    this.bar.scaleX = this.done / this.tasks.length;
    if (this.done === this.tasks.length) this.scene.start('Title');
  }
}
