-- Track the room-level cleaning target independently from other place targets.
alter table public.cleaning_targets
  add column is_room_default boolean not null default false,
  add constraint cleaning_targets_room_default_check
    check (not is_room_default or (target_type = 'place' and furniture_id is null));

create unique index cleaning_targets_one_room_default
  on public.cleaning_targets (room_id) where is_room_default;

create function sumica_private.sync_room_default_cleaning_target(p_room_id uuid)
returns void
language plpgsql
security invoker
set search_path = ''
as $$
declare
  room record;
  target_id uuid;
  wet_room boolean;
begin
  select id, name, room_type into room
  from public.rooms
  where id = p_room_id and deleted_at is null
  for update;
  if not found then return; end if;

  wet_room := room.room_type in ('洗面所', '浴室', 'トイレ');

  select id into target_id
  from public.cleaning_targets
  where room_id = room.id and is_room_default;

  if target_id is null then
    -- Adopt an existing target rather than replacing its ID and maintenance history.
    -- Recognize previously generated targets even if the room type has since changed.
    select id into target_id
    from public.cleaning_targets
    where room_id = room.id and target_type = 'place' and furniture_id is null
      and (wet_room or id = room.id or name ~ '^(洗面所|浴室|トイレ)( [0-9]+)?全体$')
    order by (id = room.id) desc,
      (name in (room.name, room.name || '全体', '部屋全体')) desc,
      is_active desc, created_at, id
    limit 1;
  end if;

  if target_id is not null then
    update public.cleaning_targets
    set name = room.name,
        is_room_default = true,
        is_active = is_active or wet_room,
        default_activity_type = case when wet_room then 'cleaning' else default_activity_type end
    where id = target_id
      and (name is distinct from room.name or not is_room_default
        or (wet_room and (not is_active or default_activity_type <> 'cleaning')));
  elsif wet_room then
    -- The deterministic ID also makes this compatible with earlier app versions
    -- that may still initialize a missing place target.
    insert into public.cleaning_targets as target
      (id, room_id, target_type, name, default_activity_type, is_room_default)
    values (room.id, room.id, 'place', room.name, 'cleaning', true)
    on conflict (id) do update
      set name = excluded.name, default_activity_type = 'cleaning',
          is_active = true, is_room_default = true
      where target.room_id = excluded.room_id
        and target.target_type = 'place' and target.furniture_id is null;
    if not found then
      raise exception 'Room cleaning target ID belongs to another target' using errcode = '23514';
    end if;
  end if;
end;
$$;

revoke all on function sumica_private.sync_room_default_cleaning_target(uuid)
  from public, anon, authenticated;

-- Room writes are already protected by rooms RLS. The trigger can only sync its own new row.
create function sumica_private.sync_room_default_cleaning_target_on_room_write()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  perform sumica_private.sync_room_default_cleaning_target(new.id);
  return new;
end;
$$;

revoke all on function sumica_private.sync_room_default_cleaning_target_on_room_write()
  from public, anon, authenticated;

create trigger rooms_sync_default_cleaning_target
after insert or update of name, room_type, deleted_at on public.rooms
for each row execute function sumica_private.sync_room_default_cleaning_target_on_room_write();

-- Repair prior names, reactivate old targets, and create missing targets before any screen loads.
do $$
declare
  room_id uuid;
begin
  for room_id in select id from public.rooms where deleted_at is null loop
    perform sumica_private.sync_room_default_cleaning_target(room_id);
  end loop;
end;
$$;
