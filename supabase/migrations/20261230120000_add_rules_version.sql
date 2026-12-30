-- 규칙 버전별 랭킹과 초당 10m 속도 제한 (GAME_DESIGN.md 8-9)
-- 20261230000000_create_ranking.sql을 실행한 뒤 한 번 실행한다. 이전 기록은 지우지 않는다.
begin;

-- ── 규칙 버전 ───────────────────────────────────
-- 이미 있던 기록은 모두 이전 규칙(1)의 기록이 된다
alter table public.scores
  add column rules_version integer not null default 1
  constraint scores_rules_version check (rules_version >= 1);

grant select (rules_version) on public.scores to anon, authenticated;

-- 순위를 규칙 버전 안에서 찾는다
create index scores_ranking_by_rules
  on public.scores (rules_version, depth desc, play_ms, created_at);
drop index public.scores_ranking;

-- ── 속도 제한: 초당 8m → 10m ────────────────────
alter table public.scores drop constraint scores_speed_limit;
alter table public.scores add constraint scores_speed_limit
  check (depth::bigint * 1000 <= play_ms::bigint * 10);

-- ── 점수 등록 ───────────────────────────────────
-- 규칙 버전의 기본값이 1이라, 서버 함수를 바꾸기 전에도 등록이 끊기지 않는다
drop function public.submit_score(uuid, text, text, integer, integer, boolean);
create function public.submit_score(
  p_run_id uuid,
  p_client_hash text,
  p_nickname text,
  p_depth integer,
  p_play_ms integer,
  p_has_diamond boolean,
  p_rules_version integer default 1
) returns jsonb
language plpgsql
security invoker
set search_path = ''
as $$
declare
  v_inserted bigint;
  v_rank bigint;
begin
  -- 동시에 들어온 요청이 횟수 제한을 함께 통과하지 못하게 한 줄로 세운다
  perform pg_catalog.pg_advisory_xact_lock(5202612);

  delete from public.submission_attempts where created_at < now() - interval '1 hour';

  -- 한 곳에서 10분에 10회, 전체에서 1분에 120회까지
  if (select count(*) from public.submission_attempts
      where client_hash = p_client_hash and created_at > now() - interval '10 minutes') >= 10
    or (select count(*) from public.submission_attempts
      where created_at > now() - interval '1 minute') >= 120
  then
    return jsonb_build_object('status', 'rate_limited');
  end if;
  insert into public.submission_attempts (client_hash) values (p_client_hash);

  insert into public.scores (run_id, nickname, depth, play_ms, has_diamond, rules_version)
  values (p_run_id, p_nickname, p_depth, p_play_ms, p_has_diamond, p_rules_version)
  on conflict (run_id) do nothing
  returning id into v_inserted;

  if v_inserted is null then
    return jsonb_build_object('status', 'duplicate');
  end if;

  -- 같은 규칙으로 한 기록끼리만 순위를 매긴다
  select count(*) + 1 into v_rank
  from public.scores
  where rules_version = p_rules_version
    and (depth > p_depth or (depth = p_depth and play_ms < p_play_ms)
      or (depth = p_depth and play_ms = p_play_ms and id < v_inserted));
  return jsonb_build_object('status', 'ok', 'rank', v_rank);
end;
$$;

revoke all on function public.submit_score(uuid, text, text, integer, integer, boolean, integer)
  from public, anon, authenticated;
grant execute on function public.submit_score(uuid, text, text, integer, integer, boolean, integer)
  to service_role;

-- 바뀐 구조를 API가 바로 알아채게 한다
notify pgrst, 'reload schema';

commit;
