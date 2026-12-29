import * as Phaser from 'phaser';
import { REQUIRED_PICKAXE, type Material } from '../config/balance';
import { COLORS, NOTICE } from '../config/theme';
import { craft, type GearSlot, type WearResult } from '../core/gear';
import { createMiningState, hitBlock, type BrokenBlock, type MiningState } from '../core/mining';
import { createRng, type Rng } from '../core/rng';
import { TapLimiter } from '../core/tapLimiter';
import { CraftWindow } from '../ui/CraftWindow';
import { FloatingText } from '../ui/FloatingText';
import { GearBar } from '../ui/GearBar';
import { Hud } from '../ui/Hud';
import { getGearName, MATERIAL_NAMES, SLOT_NAMES } from '../ui/labels';
import { MineView } from '../ui/MineView';
import { setupCamera } from '../ui/view';

export class GameScene extends Phaser.Scene {
  private rng!: Rng;
  private state!: MiningState;
  private limiter!: TapLimiter;
  private mine!: MineView;
  private hud!: Hud;
  private gearBar!: GearBar;
  private craftWindow!: CraftWindow;
  private notice!: FloatingText;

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
    this.gearBar = new GearBar(this, () => this.craftWindow.open(this.state));
    this.notice = new FloatingText(this, NOTICE.y, NOTICE.rise, NOTICE.ms);
    this.craftWindow = new CraftWindow(this, (slot, tier) => this.craftGear(slot, tier));
    this.refresh();

    // 누르는 순간에만 한 번 발생하므로 누르고 있어도 연타가 되지 않는다
    this.input.on(
      'pointerdown',
      (pointer: Phaser.Input.Pointer, targets: Phaser.GameObjects.GameObject[]) => {
        // 버튼을 누른 입력과 마우스 오른쪽·가운데 버튼은 채굴이 아니다
        if (targets.length > 0 || pointer.button !== 0) return;
        // 제작 창이 열려 있는 동안 게임은 일시정지된다
        if (this.craftWindow.isOpen) return;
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
      this.showGain(result.broken);
    }
    this.showWear('pickaxe', result.pickaxeWear);
    this.refresh();
  }

  private craftGear(slot: GearSlot, tier: Material): void {
    craft(this.state.gear, this.state.materials, slot, tier);
    this.refresh();
    this.craftWindow.update(this.state);
  }

  private showWear(slot: GearSlot, wear: WearResult): void {
    if (wear.brokeTo) {
      this.notice.show(
        `${SLOT_NAMES[slot]} 파손! → ${getGearName(slot, wear.brokeTo)}`,
        COLORS.dangerText,
      );
    } else if (wear.becameLow) {
      this.notice.show(`${SLOT_NAMES[slot]} 내구도 부족!`, COLORS.dangerText);
    }
  }

  private showGain({ kind, gained }: BrokenBlock): void {
    if (kind === 'soil') return;
    if (gained > 0) {
      this.mine.showPopup(`${MATERIAL_NAMES[kind]} +${gained}`, COLORS.text);
    } else {
      const needed = getGearName('pickaxe', REQUIRED_PICKAXE[kind]);
      this.mine.showPopup(`${needed}가 필요해요`, COLORS.warnText);
    }
  }

  private refresh(): void {
    this.mine.update(this.state);
    this.hud.update(this.state);
    this.gearBar.update(this.state.gear);
  }
}
