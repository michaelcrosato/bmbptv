-- Team shows on the co-op board.
--
-- The co-op board used to rank individual contestants by their best team score, so a
-- four-player show produced four identical rows, and any teammate who had not opted
-- into the leaderboard was missing entirely: a team show appeared under the host's
-- name alone. A team show is one result, so it gets one row naming who played it.
--
-- Each contestant writes only their own membership in a run. A row can never carry a
-- name that did not play, and a teammate who keeps their scores private is counted in
-- the team size but never named.

create table public.bmbp_team_runs (
  run_id uuid not null,
  player_id uuid not null references public.bmbp_players(id) on delete cascade,
  score bigint not null check (score >= 0 and score <= 9000000000000),
  seats smallint not null check (seats between 2 and 4),
  won boolean not null default false,
  updated_at timestamptz not null default now(),
  primary key (run_id, player_id)
);
create index bmbp_team_runs_player on public.bmbp_team_runs(player_id);
alter table public.bmbp_team_runs enable row level security;
revoke all on public.bmbp_team_runs from anon, authenticated;
grant select on public.bmbp_team_runs to authenticated;
create policy own_team_run on public.bmbp_team_runs for select to authenticated using (player_id = (select auth.uid()));

create function public.bmbp_save_team_run(expected_player uuid, run uuid, score bigint, players int, won boolean)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare player uuid := auth.uid();
begin
  if player is null or expected_player is distinct from player then
    raise exception 'Sign-in required' using errcode = '42501';
  end if;
  if run is null or score is null or players is null
     or score < 0 or score > 9000000000000 or trunc(score) <> score
     or players < 2 or players > 4 then
    raise exception 'Invalid team score' using errcode = '22023';
  end if;
  insert into public.bmbp_players(id,arcade_name) values(player,'CONTESTANT ' || upper(left(player::text,4)))
    on conflict do nothing;
  insert into public.bmbp_team_runs(run_id,player_id,score,seats,won)
    values(run,player,score,players,coalesce(won,false))
    on conflict (run_id,player_id) do update set
      score = greatest(public.bmbp_team_runs.score,excluded.score),
      seats = greatest(public.bmbp_team_runs.seats,excluded.seats),
      won = public.bmbp_team_runs.won or excluded.won,
      updated_at = now();
  return jsonb_build_object('run',run,'score',score);
end;
$$;

-- Solo ranks contestants and is unchanged. Co-op ranks team shows, one row per team,
-- keeping that team's best result.
create or replace function public.bmbp_leaderboard(board text default 'solo')
returns table(rank bigint, arcade_name text, score bigint, is_you boolean)
language plpgsql stable security definer set search_path = '' as $$
begin
  if board is null or board not in ('solo','coop') then
    raise exception 'Invalid leaderboard' using errcode = '22023';
  end if;
  if board = 'solo' then
    return query
      with scores as (
        select p.id, p.arcade_name, max(coalesce((d.progress -> 'stats' ->> 'bestSolo')::bigint,0)) as best
        from public.bmbp_players p join public.bmbp_devices d on d.player_id = p.id
        where p.listed group by p.id, p.arcade_name
      )
      select row_number() over(order by s.best desc,s.id), s.arcade_name, s.best, coalesce(s.id = auth.uid(),false)
      from scores s where s.best > 0 order by s.best desc,s.id limit 50;
    return;
  end if;
  return query
    with runs as (
      select r.run_id,
             max(r.score) as best,
             greatest(max(r.seats)::bigint,count(*)) as seats,
             count(*) filter (where pl.listed) as named,
             bool_or(r.player_id = auth.uid()) as mine,
             array_agg(r.player_id order by r.player_id) as members,
             string_agg(pl.arcade_name,' + ' order by pl.arcade_name) filter (where pl.listed) as names
      from public.bmbp_team_runs r join public.bmbp_players pl on pl.id = r.player_id
      group by r.run_id
    ), shown as (
      select * from runs where named > 0 and best > 0
    ), per_team as (
      select distinct on (members) members, run_id, best, seats, named, mine, names
      from shown order by members, best desc, run_id
    )
    select row_number() over(order by t.best desc,t.run_id),
           t.names || case when t.seats > t.named then ' + ' || (t.seats - t.named) || ' MORE' else '' end,
           t.best,
           coalesce(t.mine,false)
    from per_team t order by t.best desc,t.run_id limit 50;
end;
$$;

revoke all on function public.bmbp_save_team_run(uuid,uuid,bigint,int,boolean) from public, anon;
grant execute on function public.bmbp_save_team_run(uuid,uuid,bigint,int,boolean) to authenticated;
revoke all on function public.bmbp_leaderboard(text) from public;
grant execute on function public.bmbp_leaderboard(text) to anon, authenticated;
