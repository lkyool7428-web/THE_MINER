import * as Phaser from 'phaser';
import { REQUIRED_PICKAXE } from '../config/balance';
import { COLORS } from '../config/theme';
import { createMiningState, hitBlock, type HitResult, type MiningState } from '../core/mining';
import { createRng, type Rng } from '../core/rng';
import { TapLimiter } from '../core/tapLimiter';
import { Hud } from '../ui/Hud';
import { MATERIAL_NAMES, PICKAXE_NAMES } from '../ui/labels';
import { MineView } from '../ui/MineView';
import { setupCamera } from '../ui/view';

export class GameScene extends Phaser.Scene {
  private rng!: Rng;
  private state!: MiningState;
  private limiter!: TapLimiter;
  private mine!: MineView;
  private hud!: Hud;

  constructor() {
    super('Game');
  }

  create(): void {
    this.rng = createRng(Date.now());
    this.state = createMiningState(this.rng);
    this.limiter = new TapLimiter();

    setupCamera(this);
    this.mine = new MineView(this);
    this.hud = new Hud(this);
    this.refresh();

    // 누르는 순간에만 한 번 발생하므로 누르고 있어도 연타가 되지 않는다
    this.input.on(
      'pointerdown',
      (pointer: Phaser.Input.Pointer, targets: Phaser.GameObjects.GameObject[]) => {
        // 버튼을 누른 입력과 마우스 오른쪽·가운데 버튼은 채굴이 아니다
        if (targets.length > 0 || pointer.button !== 0) return;
        this.mineOnce();
      },
    );
  }

  private mineOnce(): void {
    if (!this.limiter.tryAccept(performance.now())) return;
    const result = hitBlock(this.state, this.rng);
    this.mine.playHit();
    if (result.broken) {
      this.mine.playDescend();
      this.showGain(result);
    }
    this.refresh();
  }

  private showGain(result: Extract<HitResult, { broken: true }>): void {
    if (result.kind === 'soil') return;
    if (result.gained > 0) {
      this.mine.showPopup(`${MATERIAL_NAMES[result.kind]} +${result.gained}`, COLORS.text);
    } else {
      const needed = PICKAXE_NAMES[REQUIRED_PICKAXE[result.kind]];
      this.mine.showPopup(`${needed}가 필요해요`, COLORS.warnText);
    }
  }

  private refresh(): void {
    this.mine.update(this.state);
    this.hud.update(this.state);
  }
}
