-- 속도 제한: 초당 10m → 12m (GAME_DESIGN.md 8-9)
-- 20261230120000_add_rules_version.sql을 실행한 뒤 한 번 실행한다. 이전 기록은 지우지 않는다.
begin;

alter table public.scores drop constraint scores_speed_limit;
alter table public.scores add constraint scores_speed_limit
  check (depth::bigint * 1000 <= play_ms::bigint * 12);

commit;
