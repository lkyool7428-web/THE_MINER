import * as Phaser from 'phaser';

/** 시작 준비용 씬. 이미지와 소리가 생기면 여기서 불러온다 */
export class BootScene extends Phaser.Scene {
  constructor() {
    super('Boot');
  }

  create(): void {
    this.scene.start('Title');
  }
}
