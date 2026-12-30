import { afterEach, describe, expect, it, vi } from 'vitest';
import { RULES_V2 } from '../src/config/balance';
import { parseNickname } from '../src/core/nickname';
import { createRng } from '../src/core/rng';
import { createRun, tick } from '../src/core/run';
import { createRunId, fetchRanking, readConfig, submitScore } from '../src/services/ranking';
import { formatPlayTime } from '../src/ui/labels';
import { validate } from '../supabase/functions/submit-score/index';

const target = { url: 'https://example.supabase.co', key: 'sb_publishable_test' };
const submission = {
  runId: createRunId(),
  nickname: '광부왕',
  depth: 100,
  playMs: 60_000,
  hasDiamond: false,
};

function stubFetch(status: number, body: unknown) {
  const mock = vi.fn(async (_url: string, _init: RequestInit) => new Response(JSON.stringify(body), { status }));
  vi.stubGlobal('fetch', mock);
  return mock;
}

afterEach(() => vi.unstubAllGlobals());

describe('랭킹 연결 설정', () => {
  it('값이 비어 있으면 준비되지 않은 것으로 본다', () => {
    expect(readConfig({})).toBeNull();
    expect(readConfig({ VITE_SUPABASE_URL: '', VITE_SUPABASE_PUBLISHABLE_KEY: '' })).toBeNull();
    expect(
      readConfig({
        VITE_SUPABASE_URL: ' https://example.supabase.co/ ',
        VITE_SUPABASE_PUBLISHABLE_KEY: 'sb_publishable_test ',
      }),
    ).toEqual(target);
  });

  it('설정이 없어도 등록은 오류 대신 안내를 돌려준다', async () => {
    expect((await submitScore(submission, null)).ok).toBe(false);
  });
});

describe('점수 등록 요청', () => {
  it('성공하면 순위를 돌려준다', async () => {
    const mock = stubFetch(200, { ok: true, rank: 3 });
    expect(await submitScore(submission, target)).toEqual({ ok: true, rank: 3 });
    expect(mock.mock.calls[0]![0]).toBe('https://example.supabase.co/functions/v1/submit-score');
    expect(validate(JSON.parse(String(mock.mock.calls[0]![1].body)))).toEqual({
      ...submission,
      rulesVersion: RULES_V2.version,
    });
  });

  it('응답을 못 받아 다시 보낸 중복 기록은 성공으로 본다', async () => {
    stubFetch(409, { ok: false, code: 'duplicate' });
    expect(await submitScore(submission, target)).toEqual({ ok: true, rank: null });
  });

  it('거절과 연결 실패는 안내 문구로 바꾼다', async () => {
    stubFetch(400, { ok: false, code: 'too_fast' });
    expect(await submitScore(submission, target)).toMatchObject({ ok: false, message: /속도/ });
    vi.stubGlobal('fetch', () => Promise.reject(new TypeError('Failed to fetch')));
    expect(await submitScore(submission, target)).toMatchObject({ ok: false, message: /연결/ });
  });
});

describe('순위 조회', () => {
  it('지금 규칙의 상위 기록만 깊이, 시간 순서로 요청하고 잘못된 줄은 버린다', async () => {
    const row = { nickname: '광부왕', depth: 1200, play_ms: 900_000, has_diamond: true };
    const mock = stubFetch(200, [row, { nickname: 1 }]);
    expect(await fetchRanking(3, target)).toEqual([
      { nickname: '광부왕', depth: 1200, playMs: 900_000, hasDiamond: true },
    ]);
    const { searchParams } = new URL(mock.mock.calls[0]![0]);
    expect(searchParams.get('limit')).toBe('3');
    expect(searchParams.get('rules_version')).toBe(`eq.${RULES_V2.version}`);
    expect(searchParams.get('order')).toBe('depth.desc,play_ms.asc,created_at.asc');
  });

  it('서버 오류면 예외를 던져 다시 시도 버튼을 띄우게 한다', async () => {
    stubFetch(500, {});
    await expect(fetchRanking(3, target)).rejects.toThrow();
  });
});

it.each(['광부왕', ' 광부왕 ', '왕', '가나다라마바사아자차', '가나다라마바사아자차카', '😀😀', '광\u200b부', '<b>x</b>'])(
  '닉네임 규칙이 화면과 서버에서 같다: %j',
  (nickname) => {
    const result = validate({ ...submission, nickname });
    expect(parseNickname(nickname)).toBe(typeof result === 'string' ? null : result.nickname);
  },
);

it('판 번호는 매번 다르다', () => {
  expect(createRunId()).not.toBe(createRunId());
});

it('플레이 시간은 전투가 아닐 때도 흐르고, 판이 끝나면 멈춘다', () => {
  const run = createRun(createRng(1));
  tick(run, 1500);
  expect(run.playMs).toBe(1500);
  run.hp = 0;
  tick(run, 1000);
  expect(run.playMs).toBe(1500);
});

it('플레이 시간을 분:초로 보여준다', () => {
  expect(formatPlayTime(75_999)).toBe('1:15');
  expect(formatPlayTime(1_116_000)).toBe('18:36');
});
