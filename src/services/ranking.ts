import { RANKING, RULES_V2 } from '../config/balance';

export interface RankingEntry {
  readonly nickname: string;
  readonly depth: number;
  readonly playMs: number;
  readonly hasDiamond: boolean;
}

export interface ScoreSubmission extends RankingEntry {
  readonly runId: string;
}

export type SubmitResult =
  | { readonly ok: true; readonly rank: number | null }
  | { readonly ok: false; readonly message: string };

export interface RankingConfig {
  readonly url: string;
  readonly key: string;
}

const TIMEOUT_MS = 8000;

const REJECT_MESSAGES: Readonly<Record<string, string>> = {
  invalid_nickname: '사용할 수 없는 닉네임이에요.',
  invalid_depth: '깊이 기록이 올바르지 않아 등록할 수 없어요.',
  invalid_time: '플레이 시간이 올바르지 않아 등록할 수 없어요.',
  too_fast: '가능한 속도를 넘은 기록이라 등록할 수 없어요.',
  invalid_diamond: '다이아 기록이 올바르지 않아 등록할 수 없어요.',
  rate_limited: '등록 요청이 너무 많아요. 10분 뒤에 다시 시도해 주세요.',
};

/** 환경 변수에서 공개용 설정을 읽는다. 아직 설정하지 않았으면 null */
export function readConfig(env: Readonly<Record<string, unknown>>): RankingConfig | null {
  const url = env['VITE_SUPABASE_URL'];
  const key = env['VITE_SUPABASE_PUBLISHABLE_KEY'];
  if (typeof url !== 'string' || typeof key !== 'string') return null;
  if (!/^https?:\/\//.test(url.trim()) || key.trim() === '') return null;
  return { url: url.trim().replace(/\/+$/, ''), key: key.trim() };
}

const config = readConfig(import.meta.env);

export function isRankingReady(): boolean {
  return config !== null;
}

function toEntry(row: unknown): RankingEntry | null {
  if (typeof row !== 'object' || row === null) return null;
  const { nickname, depth, play_ms, has_diamond } = row as Record<string, unknown>;
  if (typeof nickname !== 'string' || typeof depth !== 'number' || typeof play_ms !== 'number') {
    return null;
  }
  return { nickname, depth, playMs: play_ms, hasDiamond: has_diamond === true };
}

/** 지금 규칙 버전의 상위 순위를 가져온다. 연결에 실패하면 예외를 던진다 */
export async function fetchRanking(
  limit: number = RANKING.topCount,
  target: RankingConfig | null = config,
): Promise<RankingEntry[]> {
  if (!target) throw new Error('랭킹 서버가 설정되지 않음');
  const query = new URLSearchParams({
    select: 'nickname,depth,play_ms,has_diamond',
    order: 'depth.desc,play_ms.asc,created_at.asc',
    rules_version: `eq.${RULES_V2.version}`,
    limit: String(limit),
  });
  const response = await fetch(`${target.url}/rest/v1/scores?${query}`, {
    headers: { apikey: target.key },
    signal: AbortSignal.timeout(TIMEOUT_MS),
  });
  if (!response.ok) throw new Error(`순위 조회 실패 ${response.status}`);
  const rows: unknown = await response.json();
  if (!Array.isArray(rows)) throw new Error('순위 응답이 올바르지 않음');
  return rows.map(toEntry).filter((entry) => entry !== null);
}

/** 기록을 등록한다. 실패해도 예외 대신 화면에 보여줄 안내를 돌려준다 */
export async function submitScore(
  submission: ScoreSubmission,
  target: RankingConfig | null = config,
): Promise<SubmitResult> {
  if (!target) return { ok: false, message: '랭킹 서버가 아직 준비되지 않았어요.' };
  try {
    const response = await fetch(`${target.url}/functions/v1/submit-score`, {
      method: 'POST',
      headers: { apikey: target.key, 'Content-Type': 'application/json' },
      body: JSON.stringify({ ...submission, rulesVersion: RULES_V2.version }),
      signal: AbortSignal.timeout(TIMEOUT_MS),
    });
    const body = (await response.json()) as { ok?: unknown; rank?: unknown; code?: unknown };
    if (body.ok === true) {
      return { ok: true, rank: typeof body.rank === 'number' ? body.rank : null };
    }
    // 응답만 못 받고 이미 저장된 판을 다시 보낸 경우라 성공으로 본다
    if (body.code === 'duplicate') return { ok: true, rank: null };
    const message = REJECT_MESSAGES[String(body.code)];
    return { ok: false, message: message ?? '서버에 문제가 있어요. 잠시 뒤 다시 시도해 주세요.' };
  } catch {
    return { ok: false, message: '서버에 연결하지 못했어요. 인터넷을 확인하고 다시 시도해 주세요.' };
  }
}

/** 한 판마다 붙이는 고유 번호 */
export function createRunId(): string {
  const bytes = crypto.getRandomValues(new Uint8Array(16));
  bytes[6] = ((bytes[6] ?? 0) & 0x0f) | 0x40;
  bytes[8] = ((bytes[8] ?? 0) & 0x3f) | 0x80;
  const hex = [...bytes].map((byte) => byte.toString(16).padStart(2, '0')).join('');
  return hex.replace(/^(.{8})(.{4})(.{4})(.{4})(.{12})$/, '$1-$2-$3-$4-$5');
}
