import { describe, expect, it } from 'vitest';
import type { Material } from '../src/config/balance';
import type { BlockKind } from '../src/core/mining';
import type { Rng } from '../src/core/rng';
import { createRun, tick, useSkill, type RunSetup, type RunState } from '../src/core/run';
import { getCooldownLeftMs, getSkillStatus } from '../src/core/skills';

/** 흙만 나오고 크리티컬이 터지지 않는 난수 */
const PLAIN: Rng = () => 0.99;
const GOLD_PICKAXE: RunSetup['gear'] = { pickaxe: 'gold' };

function runAt(depth: number, gear: RunSetup['gear'] = {}, amount = 100): RunState {
  const run = createRun(PLAIN, { depth, gear });
  setMaterials(run, amount, amount, amount);
  return run;
}

function setMaterials(run: RunState, stone: number, silver: number, gold: number): void {
  Object.assign(run.materials, { stone, silver, gold } satisfies Record<Material, number>);
}

function setBlocks(run: RunState, kinds: readonly BlockKind[]): void {
  const [first = 'soil', ...rest] = kinds;
  run.block = { kind: first, hp: 9, maxHp: 9 };
  rest.forEach((kind, i) => {
    run.upcoming[i] = { kind, hp: 9, maxHp: 9 };
  });
}

describe('회전 드릴', () => {
  it('돌 30, 은 20, 금 10을 쓰고 10칸을 내려간다', () => {
    const run = runAt(10, GOLD_PICKAXE);
    expect(useSkill(run, 'drill', PLAIN)).toMatchObject({ type: 'drill', fallen: 10 });
    expect(run.depth).toBe(20);
    expect(run.materials).toEqual({ stone: 70, silver: 80, gold: 90 });
  });

  it('때리던 블록까지 모든 광석을 1개씩 얻고 특수 블록은 발동하지 않는다', () => {
    const run = runAt(10, GOLD_PICKAXE);
    setBlocks(run, ['gold', 'stone', 'silver', 'lava', 'tnt', 'gold']);
    const result = useSkill(run, 'drill', PLAIN);
    expect(result).toMatchObject({ fallen: 10, gained: { stone: 1, silver: 1, gold: 2 } });
    expect(run.materials).toEqual({ stone: 71, silver: 81, gold: 92 });
    expect(run.hp).toBe(100);
  });

  it('곡괭이 등급이 부족한 광석은 얻지 못하고 곡괭이는 닳지 않는다', () => {
    const run = runAt(10, { pickaxe: 'stone' });
    setBlocks(run, ['gold', 'silver']);
    expect(useSkill(run, 'drill', PLAIN)).toMatchObject({
      gained: { stone: 0, silver: 1, gold: 0 },
    });
    expect(run.gear.pickaxe.durability).toBe(200);
  });

  it('빌런이 있는 깊이에서 멈춘다', () => {
    const run = runAt(95, GOLD_PICKAXE);
    expect(useSkill(run, 'drill', PLAIN)).toMatchObject({ fallen: 5 });
    expect(run.enemy?.kind).toBe('centipede');
  });

  it('전투 중이거나 다이아몬드 앞이면 쓸 수 없고 자원도 줄지 않는다', () => {
    const fighting = runAt(100);
    expect(getSkillStatus(fighting, 'drill')).toBe('unavailable');
    expect(useSkill(fighting, 'drill', PLAIN)).toBeNull();
    expect(fighting.materials.stone).toBe(100);

    const mining = runAt(10);
    setBlocks(mining, ['diamond']);
    expect(getSkillStatus(mining, 'drill')).toBe('unavailable');
  });
});

describe('응급 치료', () => {
  it('돌 20, 은 30, 금 12를 쓰고 체력 20을 회복하며, 전투 중에도 쓸 수 있다', () => {
    const run = runAt(100);
    run.hp = 50;
    expect(useSkill(run, 'heal', PLAIN)).toEqual({ type: 'heal', healed: 20 });
    expect(run.hp).toBe(70);
    expect(run.materials).toEqual({ stone: 80, silver: 70, gold: 88 });
  });

  it('최대 체력을 넘지 않고, 체력이 가득하면 쓸 수 없다', () => {
    const run = runAt(10);
    expect(getSkillStatus(run, 'heal')).toBe('unavailable');
    run.hp = 95;
    expect(useSkill(run, 'heal', PLAIN)).toEqual({ type: 'heal', healed: 5 });
  });
});

describe('황금 검기', () => {
  it('돌 40, 은 20, 금 15를 쓰고 최대 체력의 30%를 깎으며 칼은 닳지 않는다', () => {
    const run = runAt(100, { sword: 'gold' });
    const enemy = run.enemy!;
    const result = useSkill(run, 'slash', PLAIN);
    expect(result).toMatchObject({ type: 'slash', enraged: false, defeated: null });
    expect(enemy.hp).toBeCloseTo(enemy.maxHp * 0.7);
    expect(run.materials).toEqual({ stone: 60, silver: 80, gold: 85 });
    expect(run.gear.sword.durability).toBe(160);
  });

  it('적을 분노하게 할 수 있다', () => {
    const run = runAt(100);
    run.enemy!.hp = run.enemy!.maxHp * 0.5;
    expect(useSkill(run, 'slash', PLAIN)).toMatchObject({ enraged: true, defeated: null });
  });

  it('처치하면 시간 보너스를 얻는다', () => {
    const run = runAt(100);
    run.timeLeftMs = 20_000;
    run.enemy!.hp = 1;
    expect(useSkill(run, 'slash', PLAIN)).toMatchObject({
      defeated: { kind: 'centipede', timeBonusMs: 15_000 },
    });
    expect(run.enemy).toBeNull();
    expect(run.timeLeftMs).toBe(35_000);
  });

  it('1,000m의 용을 처치하면 다이아몬드 블록이 나온다', () => {
    const run = runAt(1000);
    run.enemy!.hp = 1;
    useSkill(run, 'slash', PLAIN);
    expect(run.block.kind).toBe('diamond');
  });

  it('싸우고 있지 않으면 쓸 수 없다', () => {
    expect(getSkillStatus(runAt(10), 'slash')).toBe('unavailable');
  });
});

describe('스킬의 공통 규칙', () => {
  it('세 자원 가운데 하나라도 모자라면 쓸 수 없다', () => {
    const run = runAt(10);
    setMaterials(run, 30, 20, 10);
    expect(getSkillStatus(run, 'drill')).toBe('ok');
    for (const [stone, silver, gold] of [[29, 20, 10], [30, 19, 10], [30, 20, 9]] as const) {
      setMaterials(run, stone, silver, gold);
      expect(getSkillStatus(run, 'drill')).toBe('notEnoughMaterials');
      expect(useSkill(run, 'drill', PLAIN)).toBeNull();
    }
  });

  it('15초 뒤에 다시 쓸 수 있고, 다른 스킬은 바로 쓸 수 있다', () => {
    const run = runAt(10, GOLD_PICKAXE);
    run.hp = 50;
    useSkill(run, 'drill', PLAIN);
    expect(getCooldownLeftMs(run, 'drill')).toBe(15_000);
    expect(getSkillStatus(run, 'heal')).toBe('ok');
    tick(run, 14_999);
    expect(getSkillStatus(run, 'drill')).toBe('cooldown');
    expect(useSkill(run, 'drill', PLAIN)).toBeNull();
    tick(run, 1);
    expect(getSkillStatus(run, 'drill')).toBe('ok');
  });

  it('재사용 시간은 전투 중에도 흐른다', () => {
    const run = runAt(100);
    run.hp = 50;
    useSkill(run, 'heal', PLAIN);
    tick(run, 1000);
    expect(getCooldownLeftMs(run, 'heal')).toBe(14_000);
  });

  it('판이 끝나면 쓸 수 없다', () => {
    const run = runAt(10);
    run.timeLeftMs = 0;
    expect(useSkill(run, 'drill', PLAIN)).toBeNull();
    expect(run.materials.stone).toBe(100);
  });
});
