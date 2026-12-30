import { describe, expect, it } from 'vitest';
import type { GearTier } from '../src/config/balance';
import {
  craft,
  createGear,
  getMaxDurability,
  isLowDurability,
  wearGear,
  type GearSlot,
} from '../src/core/gear';

function gearWith(slot: GearSlot, tier: GearTier, durability = getMaxDurability(slot, tier)) {
  const gear = createGear();
  gear[slot] = { tier, durability };
  return gear;
}

const materials = (stone = 0, silver = 0, gold = 0) => ({ stone, silver, gold });

describe('내구도', () => {
  it.each([
    ['pickaxe', 800, 400, 200],
    ['sword', 160, 120, 80],
    ['armor', 40, 30, 20],
  ] as const)('%s: 금 → 은 → 돌 → 기본으로 한 등급씩, 내구도가 절반만 남은 채 내려간다', (slot, gold, silver, stone) => {
    const gear = gearWith(slot, 'gold');
    const wearOut = (times: number) => {
      for (let i = 0; i < times - 1; i += 1) expect(wearGear(gear, slot).brokeTo).toBeNull();
      return wearGear(gear, slot).brokeTo;
    };
    expect(wearOut(gold)).toBe('silver');
    expect(gear[slot]).toEqual({ tier: 'silver', durability: silver / 2 });
    expect(wearOut(silver / 2)).toBe('stone');
    expect(gear[slot]).toEqual({ tier: 'stone', durability: stone / 2 });
    expect(wearOut(stone / 2)).toBe('basic');
    expect(gear[slot]).toEqual({ tier: 'basic', durability: Infinity });
  });

  it('나무 곡괭이는 닳지 않는다', () => {
    const gear = createGear();
    for (let i = 0; i < 5000; i += 1) {
      expect(wearGear(gear, 'pickaxe')).toEqual({
        brokeTo: null,
        becameLow: false,
        enteredOverdrive: false,
      });
    }
    expect(gear.pickaxe).toEqual({ tier: 'basic', durability: Infinity });
  });

  it('내구도가 20% 이하가 되는 순간 한 번만 알린다', () => {
    const gear = gearWith('pickaxe', 'stone', 42);
    expect(wearGear(gear, 'pickaxe').becameLow).toBe(false);
    expect(isLowDurability(gear, 'pickaxe')).toBe(false);
    expect(wearGear(gear, 'pickaxe').becameLow).toBe(true);
    expect(isLowDurability(gear, 'pickaxe')).toBe(true);
    expect(wearGear(gear, 'pickaxe').becameLow).toBe(false);
    expect(isLowDurability(createGear(), 'pickaxe')).toBe(false);
  });
});

describe('제작', () => {
  it.each([
    ['pickaxe', 10],
    ['sword', 8],
    ['armor', 12],
  ] as const)('%s는 재료 %i개를 쓰고 바로 장착된다', (slot, cost) => {
    const gear = createGear();
    const owned = materials(cost + 1);
    expect(craft(gear, owned, slot, 'stone')).toBe('ok');
    expect(gear[slot]).toEqual({ tier: 'stone', durability: getMaxDurability(slot, 'stone') });
    expect(owned).toEqual(materials(1));
  });

  it('재료가 하나라도 부족하면 제작되지 않고 아무것도 바뀌지 않는다', () => {
    const gear = createGear();
    const owned = materials(9, 100, 100);
    expect(craft(gear, owned, 'pickaxe', 'stone')).toBe('notEnoughMaterials');
    expect(gear).toEqual(createGear());
    expect(owned).toEqual(materials(9, 100, 100));
  });

  it('같은 등급을 만들면 내구도가 가득 찬다', () => {
    const gear = gearWith('pickaxe', 'silver', 5);
    const owned = materials(0, 10);
    expect(craft(gear, owned, 'pickaxe', 'silver')).toBe('ok');
    expect(gear.pickaxe).toEqual({ tier: 'silver', durability: 400 });
    expect(owned).toEqual(materials());
  });

  it('같은 등급의 내구도가 가득 차 있으면 만들 수 없다', () => {
    const owned = materials(50);
    expect(craft(gearWith('sword', 'stone'), owned, 'sword', 'stone')).toBe('fullDurability');
    expect(owned.stone).toBe(50);
  });

  it('낮은 등급은 만들 수 없다', () => {
    const gear = gearWith('armor', 'silver', 1);
    expect(craft(gear, materials(50), 'armor', 'stone')).toBe('lowerTier');
    expect(gear.armor.tier).toBe('silver');
  });

  it('등급을 건너뛰어 만들 수 있다', () => {
    const gear = createGear();
    expect(craft(gear, materials(0, 0, 8), 'sword', 'gold')).toBe('ok');
    expect(gear.sword.tier).toBe('gold');
  });
});
