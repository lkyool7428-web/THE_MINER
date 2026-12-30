import { describe, expect, it } from 'vitest';
import { DEPTH_ZONES, DIAMOND, LAYERS } from '../src/config/balance';
import { getLayerPosition } from '../src/core/layers';

describe('지구의 층', () => {
  it.each([
    [0, '지각'],
    [299, '지각'],
    [300, '맨틀'],
    [599, '맨틀'],
    [600, '외핵'],
    [999, '외핵'],
    [1000, '내핵'],
    [5000, '내핵'],
  ])('%im는 %s이다', (depth, name) => {
    expect(getLayerPosition(depth).layer.name).toBe(name);
  });

  it('층의 경계는 채굴 난이도가 바뀌는 깊이와 겹치고, 다이아몬드는 내핵 입구에 있다', () => {
    const zoneDepths = DEPTH_ZONES.map((zone) => zone.fromDepth);
    expect(LAYERS.every((layer) => zoneDepths.includes(layer.fromDepth))).toBe(true);
    expect(getLayerPosition(DIAMOND.depth)).toMatchObject({ layer: { id: 'innerCore' }, next: null });
  });

  it('100m마다 한 단계씩 다음 층에 가까워진다', () => {
    const progress = [600, 699, 700, 800, 999].map((depth) => getLayerPosition(depth).progress);
    expect(progress).toEqual([0, 0, 0.25, 0.5, 0.75]);
  });

  it('끝이 없는 내핵에서도 색이 계속 짙어지다가 멈춘다', () => {
    const progress = [1000, 1100, 1500, 2000, 9000].map((depth) => getLayerPosition(depth).progress);
    expect(progress).toEqual([0, 0.1, 0.5, 1, 1]);
  });
});
