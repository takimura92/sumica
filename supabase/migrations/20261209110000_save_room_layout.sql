create function public.save_room_layout(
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

  return saved_id;
end;
$$;

revoke all on function public.save_room_layout(uuid, text, text, jsonb, jsonb, timestamptz) from public, anon;
grant execute on function public.save_room_layout(uuid, text, text, jsonb, jsonb, timestamptz) to authenticated;
