create or replace function public.save_room_layout(
  p_room_id uuid,
  p_name text,
  p_room_type text,
  p_vertices jsonb,
  p_openings jsonb,
  p_updated_at timestamptz default null
)
returns uuid
language plpgsql
security invoker
set search_path = ''
as $$
declare
  saved_id uuid;
  opening record;
begin
  -- Existing layouts of these types remain editable. New registrations and type changes omit geometry.
  if btrim(p_room_type) in ('洗面所', '浴室', 'トイレ')
    and not exists (
      select 1 from public.rooms
      where id = p_room_id and deleted_at is null
        and room_type = btrim(p_room_type) and shape_vertices is not null
    ) then
    if exists (select 1 from public.furniture where room_id = p_room_id and deleted_at is null)
      or exists (select 1 from public.room_structures where room_id = p_room_id) then
      raise exception 'Existing room layout contains items' using errcode = '22023';
    end if;
    p_vertices := null;
    p_openings := '[]'::jsonb;
  end if;

  if btrim(p_room_type) in ('洗面所', '浴室', 'トイレ') and p_vertices is null
    and exists (select 1 from public.furniture where room_id = p_room_id and deleted_at is null) then
    raise exception 'Existing room layout contains furniture' using errcode = '22023';
  end if;

  if coalesce(btrim(p_name), '') = '' or coalesce(btrim(p_room_type), '') = ''
    or jsonb_typeof(p_openings) is distinct from 'array'
    or (p_vertices is null and jsonb_array_length(p_openings) <> 0) then
    raise exception 'Invalid room layout' using errcode = '22023';
  end if;

  if p_room_id is null then
    insert into public.rooms (profile_id, name, room_type, shape_vertices, layout_enabled)
    values ((select auth.uid()), btrim(p_name), btrim(p_room_type), p_vertices, p_vertices is not null)
    returning id into saved_id;
  else
    update public.rooms
    set name = btrim(p_name), room_type = btrim(p_room_type), shape_vertices = p_vertices,
        layout_enabled = p_vertices is not null
    where id = p_room_id and deleted_at is null and updated_at = p_updated_at
    returning id into saved_id;
    if saved_id is null then
      raise exception 'Room changed or is unavailable' using errcode = '40001';
    end if;
  end if;

  delete from public.room_structures as existing
  where existing.room_id = saved_id and existing.structure_type in ('window', 'door')
    and not exists (
      select 1 from jsonb_to_recordset(p_openings) as item(id uuid) where item.id = existing.id
    );

  for opening in select * from jsonb_to_recordset(p_openings) as item(
    id uuid, structure_type text, x double precision, y double precision,
    width double precision, depth double precision, rotation double precision
  ) loop
    if opening.structure_type is null or opening.structure_type not in ('window', 'door') then
      raise exception 'Invalid opening type' using errcode = '22023';
    end if;
    if opening.id is null then
      insert into public.room_structures (room_id, structure_type, x, y, width, depth, rotation)
      values (saved_id, opening.structure_type, opening.x, opening.y, opening.width, opening.depth, opening.rotation);
    else
      update public.room_structures
      set structure_type = opening.structure_type, x = opening.x, y = opening.y,
          width = opening.width, depth = opening.depth, rotation = opening.rotation
      where id = opening.id and room_id = saved_id and structure_type in ('window', 'door');
      if not found then
        raise exception 'Opening does not belong to this room' using errcode = '22023';
      end if;
    end if;
  end loop;

  if btrim(p_room_type) in ('洗面所', '浴室', 'トイレ') then
    insert into public.cleaning_targets (id, room_id, target_type, name, default_activity_type)
    select saved_id, saved_id, 'place', btrim(p_name) || '全体', 'cleaning'
    where not exists (
      select 1 from public.cleaning_targets
      where room_id = saved_id and target_type = 'place' and furniture_id is null
    ) on conflict (id) do nothing;
  end if;

  return saved_id;
end;
$$;

revoke all on function public.save_room_layout(uuid, text, text, jsonb, jsonb, timestamptz) from public, anon;
grant execute on function public.save_room_layout(uuid, text, text, jsonb, jsonb, timestamptz) to authenticated;

-- Backfill existing rooms of these types, including legacy layouts. Keep existing targets and history.
insert into public.cleaning_targets (id, room_id, target_type, name, default_activity_type)
select room.id, room.id, 'place', room.name || '全体', 'cleaning'
from public.rooms as room
where room.deleted_at is null
  and room.room_type in ('洗面所', '浴室', 'トイレ')
  and not exists (
    select 1 from public.cleaning_targets as target
    where target.room_id = room.id and target.target_type = 'place' and target.furniture_id is null
  ) on conflict (id) do nothing;
