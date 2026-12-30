import { describe, expect, it } from 'vitest';
import { createRng } from '../src/core/rng';
import { createRun, isOver, tap, tick, type RunSetup, type RunState } from '../src/core/run';

const GOLD: RunSetup['gear'] = { pickaxe: 'gold', sword: 'gold', armor: 'gold' };
const rng = createRng(42);
/** 크리티컬이 터지지 않는 난수. 타격 횟수를 정확히 셀 때 쓴다 */
const noCritical = () => 0.99;

/** 적이 공격할 틈 없이 빠르게 눌러 조건이 될 때까지 진행한다 */
function tapUntil(run: RunState, done: () => boolean): void {
  for (let i = 0; i < 100_000 && !done(); i += 1) tap(run, rng);
  expect(done()).toBe(true);
}

describe('전투', () => {
  it('첫 지네는 100m에서 만난다', () => {
    const run = createRun(rng);
    tapUntil(run, () => run.enemy !== null);
    expect(run.depth).toBe(100);
    expect(run.enemy?.kind).toBe('centipede');
  });

  it('전투 중에는 땅 대신 적을 때리고, 칼만 닳는다', () => {
    const run = createRun(rng, { depth: 100, gear: { pickaxe: 'stone', sword: 'stone' } });
    const blockHp = run.block.hp;
    const result = tap(run, noCritical);
    expect(result).toMatchObject({ type: 'attack', damage: 5, defeated: null });
    expect(run.enemy?.hp).toBe(135);
    expect(run.block.hp).toBe(blockHp);
    expect(run.gear.pickaxe.durability).toBe(200);
    expect(run.gear.sword.durability).toBe(79);
  });

  it('적은 2초마다 공격하고, 맞으면 갑옷이 닳는다', () => {
    const run = createRun(rng, { depth: 100, gear: { armor: 'stone' } });
    expect(tick(run, 1999)).toEqual([]);
    expect(tick(run, 1)).toMatchObject([{ damage: 10 }]);
    expect(run.hp).toBe(90);
    expect(run.gear.armor.durability).toBe(19);
    expect(tick(run, 4000)).toHaveLength(2);
    expect(run.hp).toBe(70);
  });

  it.each([
    [100, 50, 80],
    [100, 95, 100],
    [500, 20, 70],
  ])('%im에서 체력 %i일 때 처치하면 %i이 된다', (depth, before, after) => {
    const run = createRun(rng, { depth, gear: GOLD });
    run.hp = before;
    tapUntil(run, () => run.enemy === null);
    expect(run.hp).toBe(after);
  });

  it('체력이 0이 되면 판이 끝나고 입력과 시간이 더는 반영되지 않는다', () => {
    const run = createRun(rng, { depth: 500, gear: {} });
    tick(run, 60_000);
    expect(run.hp).toBe(0);
    expect(isOver(run)).toBe(true);
    const enemyHp = run.enemy?.hp;
    expect(tap(run, rng)).toBeNull();
    expect(tick(run, 10_000)).toEqual([]);
    expect(run.enemy?.hp).toBe(enemyHp);
    expect(run.depth).toBe(500);
  });
});

describe('용과 다이아몬드', () => {
  it('500m의 용을 이기면 일반 블록이 나오고 용은 다시 나오지 않는다', () => {
    const run = createRun(rng, { depth: 499, gear: GOLD });
    tapUntil(run, () => run.depth === 500);
    expect(run.enemy?.kind).toBe('dragon');
    tapUntil(run, () => run.enemy === null);
    expect(run.block.kind).not.toBe('diamond');
    tapUntil(run, () => run.depth >= 501);
  });

  it('1,000m의 용을 이겨야 다이아몬드 블록이 나온다', () => {
    const run = createRun(rng, { depth: 999, gear: GOLD });
    tapUntil(run, () => run.depth === 1000);
    expect(run.enemy?.kind).toBe('dragon');

    // 용이 살아 있는 동안에는 다이아몬드가 없고 땅도 파이지 않는다
    for (let i = 0; i < 61; i += 1) {
      tap(run, noCritical);
      expect(run.enemy).not.toBeNull();
      expect(run.block.kind).not.toBe('diamond');
    }
    tap(run, noCritical);
    expect(run.enemy).toBeNull();
    expect(run.block).toEqual({ kind: 'diamond', hp: 300, maxHp: 300 });
    expect(run.hasDiamond).toBe(false);
    expect(run.depth).toBe(1000);
  });

  it('나무 곡괭이로도 다이아몬드를 캐고, 그 뒤로 계속 내려간다', () => {
    const run = createRun(rng, { depth: 1000, gear: { sword: 'gold' } });
    tapUntil(run, () => run.enemy === null);
    while (run.block.hp > 1) {
      tap(run, noCritical);
      // 피버가 꺼져 1씩 깎이도록 시간을 흘려보낸다
      tick(run, 5000);
      run.timeLeftMs = 90_000;
      expect(run.hasDiamond).toBe(false);
    }
    tap(run, noCritical);
    expect(run.hasDiamond).toBe(true);
    expect(run.depth).toBe(1001);
    tapUntil(run, () => run.depth >= 1300);
    expect(run.block.kind).not.toBe('diamond');
  });
});
