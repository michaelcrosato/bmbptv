-- Player records for the static game. Run once in the Supabase SQL editor or CLI.
-- Google identities remain in auth.users. Public queries expose arcade names only.
create table public.bmbp_players (
  id uuid primary key references auth.users(id) on delete cascade,
  arcade_name text not null check (arcade_name ~ '^[A-Za-z0-9 _.-]{2,20}$'),
  listed boolean not null default false
);
create table public.bmbp_devices (
  device_id uuid primary key,
  player_id uuid not null references public.bmbp_players(id) on delete cascade,
  progress jsonb not null default '{}'::jsonb,
  updated_at timestamptz not null default now()
);
create index bmbp_devices_player on public.bmbp_devices(player_id);
alter table public.bmbp_players enable row level security;
alter table public.bmbp_devices enable row level security;
revoke all on public.bmbp_players, public.bmbp_devices from anon, authenticated;
grant select on public.bmbp_players, public.bmbp_devices to authenticated;
create policy own_profile on public.bmbp_players for select to authenticated using (id = (select auth.uid()));
create policy own_progress on public.bmbp_devices for select to authenticated using (player_id = (select auth.uid()));

create function public.bmbp_save_progress(expected_player uuid, device uuid, progress jsonb)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  player uuid := auth.uid();
  stored public.bmbp_devices%rowtype;
  section record;
  entry record;
  allowed text[];
  merged jsonb;
  section_value jsonb;
  number_value numeric;
begin
  if player is null or expected_player is distinct from player then raise exception 'Sign-in required' using errcode = '42501'; end if;
  if device is null or progress is null or jsonb_typeof(progress) <> 'object' or octet_length(progress::text) > 16000 then
    raise exception 'Invalid progress' using errcode = '22023';
  end if;
  -- Validate before making any writes. Unknown fields cannot become a public data store.
  for section in select * from jsonb_each(progress) loop
    allowed := case section.key
      when 'stats' then array['runs','wins','aliveMs','deaths','kills','shots','pickups','wipes','vehicles','gifts','continues','prizeValue','winnings','distance','bestSolo','bestCoop','longestLifeMs','bestChain']
      when 'prizes' then array['toaster','tv','dvd','phone','dishwasher','fridge','hotTub','mower','couch','knives','car','gift']
      when 'rooms' then array['money','motor','dead','rotor','cross','furnace','last','vault','house','fanclub','garage','coldstore','hangar','offcamera','coldfeed','sponsors','goldroom','winners']
      when 'secrets' then array['fanclub','garage','coldstore','hangar','offcamera','coldfeed','sponsors','goldroom','winners']
      when 'achievements' then array['firstPrize','toast','car','home','collector','kills','deaths','airtime','survivor','secret','driver','winner']
      else null end;
    if allowed is null or jsonb_typeof(section.value) <> 'object' then raise exception 'Invalid progress section' using errcode = '22023'; end if;
    for entry in select * from jsonb_each(section.value) loop
      if not (entry.key = any(allowed)) or jsonb_typeof(entry.value) <> 'number' then raise exception 'Invalid progress value' using errcode = '22023'; end if;
      number_value := entry.value::text::numeric;
      if number_value < 0 or number_value > 9000000000000 or trunc(number_value) <> number_value then raise exception 'Invalid counter' using errcode = '22023'; end if;
      if section.key in ('rooms','secrets','achievements') and number_value > 1 then raise exception 'Invalid flag' using errcode = '22023'; end if;
    end loop;
  end loop;
  insert into public.bmbp_players(id,arcade_name) values(player,'CONTESTANT ' || upper(left(player::text,4))) on conflict do nothing;
  insert into public.bmbp_devices(device_id,player_id) values(device,player) on conflict do nothing;
  select * into stored from public.bmbp_devices where device_id = device for update;
  if stored.player_id <> player then raise exception 'This progress belongs to another contestant' using errcode = '42501'; end if;
  merged := stored.progress;
  for section in select * from jsonb_each(progress) loop
    section_value := coalesce(merged -> section.key,'{}'::jsonb);
    for entry in select * from jsonb_each(section.value) loop
      section_value := jsonb_set(section_value,array[entry.key],to_jsonb(greatest(coalesce((section_value ->> entry.key)::numeric,0),entry.value::text::numeric)),true);
    end loop;
    merged := jsonb_set(merged,array[section.key],section_value,true);
  end loop;
  if merged is distinct from stored.progress then
    update public.bmbp_devices set progress = merged, updated_at = now() where device_id = device;
  end if;
  return merged;
end;
$$;

create function public.bmbp_set_profile(expected_player uuid, arcade_name text, listed boolean)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare player uuid := auth.uid(); clean_name text := btrim(arcade_name);
begin
  if player is null or expected_player is distinct from player then raise exception 'Sign-in required' using errcode = '42501'; end if;
  if clean_name is null or clean_name !~ '^[A-Za-z0-9 _.-]{2,20}$' or listed is null then raise exception 'Invalid arcade name' using errcode = '22023'; end if;
  insert into public.bmbp_players(id,arcade_name,listed) values(player,clean_name,listed)
    on conflict (id) do update set arcade_name = excluded.arcade_name, listed = excluded.listed;
  return jsonb_build_object('arcade_name',clean_name,'listed',listed);
end;
$$;

create function public.bmbp_leaderboard(board text default 'solo')
returns table(rank bigint, arcade_name text, score bigint, is_you boolean)
language plpgsql stable security definer set search_path = '' as $$
begin
  if board not in ('solo','coop') or board is null then raise exception 'Invalid leaderboard' using errcode = '22023'; end if;
  return query
    with scores as (
      select p.id, p.arcade_name, max(coalesce((d.progress -> 'stats' ->> case when board = 'coop' then 'bestCoop' else 'bestSolo' end)::bigint,0)) as best
      from public.bmbp_players p join public.bmbp_devices d on d.player_id = p.id
      where p.listed group by p.id, p.arcade_name
    )
    select row_number() over(order by s.best desc,s.id), s.arcade_name, s.best, coalesce(s.id = auth.uid(),false)
    from scores s where s.best > 0 order by s.best desc,s.id limit 50;
end;
$$;

-- No direct client writes. Each write verifies the signed-in user and validates data.
revoke all on function public.bmbp_save_progress(uuid,uuid,jsonb) from public, anon;
revoke all on function public.bmbp_set_profile(uuid,text,boolean) from public, anon;
revoke all on function public.bmbp_leaderboard(text) from public;
grant execute on function public.bmbp_save_progress(uuid,uuid,jsonb) to authenticated;
grant execute on function public.bmbp_set_profile(uuid,text,boolean) to authenticated;
grant execute on function public.bmbp_leaderboard(text) to anon, authenticated;
