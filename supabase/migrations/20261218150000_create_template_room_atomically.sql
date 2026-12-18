-- A request ID makes retries safe even when the first response is lost.
alter table public.rooms add column creation_request_id uuid;

create unique index rooms_profile_creation_request_unique
  on public.rooms (profile_id, creation_request_id)
  where creation_request_id is not null;

create function public.create_template_room(
  p_request_id uuid,
  p_name text,
  p_room_type text,
  p_vertices jsonb,
  p_openings jsonb,
  p_floor_material text,
  p_items jsonb
)
returns uuid
language plpgsql
security invoker
set search_path = ''
as $$
declare
  owner_id uuid := (select auth.uid());
  saved_id uuid;
  saved_updated_at timestamptz;
  was_deleted boolean;
begin
  if owner_id is null or p_request_id is null
    or jsonb_typeof(p_items) is distinct from 'array'
    or (p_vertices is null and jsonb_array_length(p_items) <> 0) then
    raise exception 'Invalid template room request' using errcode = '22023';
  end if;

  -- Serialize two in-flight attempts for the same user's request.
  perform pg_catalog.pg_advisory_xact_lock(
    pg_catalog.hashtextextended(owner_id::text || ':' || p_request_id::text, 0)
  );

  select id, deleted_at is not null into saved_id, was_deleted
  from public.rooms
  where profile_id = owner_id and creation_request_id = p_request_id;
  if saved_id is not null then
    if was_deleted then
      raise exception 'Room is unavailable' using errcode = '40001';
    end if;
    return saved_id;
  end if;

  saved_id := public.save_room_layout(
    null, p_name, p_room_type, p_vertices, p_openings, null, p_floor_material
  );
  update public.rooms
  set creation_request_id = p_request_id
  where id = saved_id and profile_id = owner_id
  returning updated_at into saved_updated_at;
  if saved_updated_at is null then
    raise exception 'Room is unavailable' using errcode = '40001';
  end if;

  -- Furniture can only be saved for rooms with a 2D layout. Both RPCs run
  -- inside this function's transaction, so failure rolls the room back too.
  if p_vertices is not null then
    perform public.save_furniture_layout(
      saved_id, saved_updated_at, p_items, array[]::uuid[]
    );
  end if;
  return saved_id;
end;
$$;

revoke all on function public.create_template_room(uuid, text, text, jsonb, jsonb, text, jsonb) from public, anon;
grant execute on function public.create_template_room(uuid, text, text, jsonb, jsonb, text, jsonb) to authenticated;
