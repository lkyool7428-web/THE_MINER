import type * as Phaser from 'phaser';
import { RULES_V2 } from '../config/balance';
import { getFlame } from '../core/combat';
import { getMaxDurability } from '../core/gear';
import type { SpecialKind } from '../core/mining';
import type { RunState } from '../core/run';
import { Button } from './Button';

/**
 * 규칙을 바로 실행해 보는 버튼들. 개발 모드의 테스트 설정으로 시작한 판에만 붙는다.
 * 배포 빌드에서는 부르는 곳이 사라져 이 파일도 함께 빠진다.
 */
export function addDevPanel(scene: Phaser.Scene, run: RunState, hit: () => void): void {
  const { chainBreak, fever } = RULES_V2;
  const canMine = () => !run.enemy && run.block.kind !== 'diamond';
  const useSpecial = (kind: SpecialKind) => () => {
    if (!canMine()) return;
    run.block = { kind, hp: 1, maxHp: 1 };
    hit();
  };
  const actions: readonly [string, () => void][] = [
    ['피버', () => { run.feverMs = fever.durationMs; }],
    ['연쇄', () => {
      if (!canMine()) return;
      // 다음 타격이 50, 100, 150콤보째가 되게 맞춘다
      const step = chainBreak.comboStep;
      run.combo = (Math.floor(run.combo / step) + 1) * step - 1;
      hit();
    }],
    ['TNT', useSpecial('tnt')],
    ['수맥', useSpecial('water')],
    ['용암', useSpecial('lava')],
  ];
  const { overdrive, enemies } = RULES_V2;
  const gambleActions: readonly [string, () => void][] = [
    ['재료', () => {
      run.materials.stone += 20;
      run.materials.silver += 20;
      run.materials.gold += 20;
    }],
    ['임계', () => {
      for (const slot of ['pickaxe', 'sword'] as const) {
        const item = run.gear[slot];
        if (item.tier === 'basic') continue;
        item.durability = getMaxDurability(slot, item.tier) * overdrive.maxDurabilityRatio;
      }
    }],
    ['금광석', () => {
      if (canMine()) run.block = { kind: 'gold', hp: 40, maxHp: 40 };
    }],
    // 다음 칼 공격에 분노하도록 체력을 맞춘다
    ['분노', () => {
      if (run.enemy) run.enemy.hp = run.enemy.maxHp * enemies.rage.belowHpRatio;
    }],
    ['화염', () => {
      const flame = run.enemy && getFlame(run.enemy.kind);
      if (run.enemy && flame) run.enemy.attacksDone = flame.everyAttacks - 1;
    }],
  ];
  // 오른쪽에는 스킬 버튼이 있다
  addColumn(scene, 80, actions);
  addColumn(scene, 28, gambleActions);
}

function addColumn(
  scene: Phaser.Scene,
  x: number,
  actions: readonly (readonly [string, () => void])[],
): void {
  actions.forEach(([label, onClick], index) => {
    new Button(scene, {
      x,
      y: 322 + index * 48,
      width: 48,
      height: 44,
      label,
      fontSize: 13,
      onClick,
    });
  });
}
