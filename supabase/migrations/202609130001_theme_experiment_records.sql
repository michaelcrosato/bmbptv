-- Extend discovery validation for five experimental broadcasts and their secret rooms.
-- Existing counters, ownership, row security, and RPC grants are preserved.
create or replace function public.bmbp_save_progress(expected_player uuid, device uuid, progress jsonb)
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
      when 'rooms' then array['money','motor','dead','rotor','cross','furnace','last','vault','house','fanclub','garage','coldstore','hangar','offcamera','coldfeed','sponsors','goldroom','winners','geometry','robotron','gauntlet','tilt','halo','powder','haunted','paint','drift','train','sanctuary','coinreturn','relicvault','reclaimer','fusebox','lostfound','backlot','observatory','mailcar']
      when 'secrets' then array['fanclub','garage','coldstore','hangar','offcamera','coldfeed','sponsors','goldroom','winners','sanctuary','coinreturn','relicvault','reclaimer','fusebox','lostfound','backlot','observatory','mailcar']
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
