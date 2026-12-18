-- Support installations that already ran the earlier migration.
-- Hold the room lock through backfill, RPC replacement, and removal of the old column.
begin;
lock table public.rooms in access exclusive mode;
create table if not exists sumica_private.template_room_requests (
  profile_id uuid not null,
  request_id uuid not null,
  room_id uuid not null unique references public.rooms(id) on delete cascade,
  primary key (profile_id, request_id)
);
alter table sumica_private.template_room_requests enable row level security;
revoke all on sumica_private.template_room_requests from public, anon, authenticated;

do $$
begin
  if exists (
    select 1 from information_schema.columns
    where table_schema = 'public' and table_name = 'rooms' and column_name = 'creation_request_id'
  ) then
    insert into sumica_private.template_room_requests(profile_id, request_id, room_id)
    select profile_id, creation_request_id, id from public.rooms
    where creation_request_id is not null;
  end if;
end;
$$;

create or replace function public.create_template_room(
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
security definer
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

  select room.id, room.deleted_at is not null into saved_id, was_deleted
  from sumica_private.template_room_requests request
  join public.rooms room on room.id = request.room_id and room.profile_id = request.profile_id
  where request.profile_id = owner_id and request.request_id = p_request_id;
  if saved_id is not null then
    if was_deleted then
      raise exception 'Room is unavailable' using errcode = '40001';
    end if;
    return saved_id;
  end if;

  saved_id := public.save_room_layout(
    null, p_name, p_room_type, p_vertices, p_openings, null, p_floor_material
  );
  select updated_at into saved_updated_at from public.rooms
  where id = saved_id and profile_id = owner_id and deleted_at is null;
  if saved_updated_at is null then
    raise exception 'Room is unavailable' using errcode = '40001';
  end if;

  -- The room RPC may omit geometry for wet rooms. Do not save furniture without a layout.
  if (select layout_enabled from public.rooms where id = saved_id) then
    perform public.save_furniture_layout(
      saved_id, saved_updated_at, p_items, array[]::uuid[]
    );
  elsif jsonb_array_length(p_items) <> 0 then
    raise exception 'Room has no layout' using errcode = '22023';
  end if;
  insert into sumica_private.template_room_requests(profile_id, request_id, room_id)
    values (owner_id, p_request_id, saved_id);
  return saved_id;
end;
$$;

revoke all on function public.create_template_room(uuid, text, text, jsonb, jsonb, text, jsonb) from public, anon;
grant execute on function public.create_template_room(uuid, text, text, jsonb, jsonb, text, jsonb) to authenticated;

-- The definer function accepts no existing room ID and verifies auth.uid() before acting.
-- The owner-aware wrapper prevents a pending draft from being sent on behalf of another signed-in user.
create function public.create_template_room_for_owner(
  p_expected_owner uuid,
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
begin
  if (select auth.uid()) is null or p_expected_owner is distinct from (select auth.uid()) then
    raise exception 'Room request belongs to another owner' using errcode = '42501';
  end if;
  return public.create_template_room(p_request_id, p_name, p_room_type, p_vertices, p_openings, p_floor_material, p_items);
end;
$$;
revoke all on function public.create_template_room_for_owner(uuid, uuid, text, text, jsonb, jsonb, text, jsonb) from public, anon;
grant execute on function public.create_template_room_for_owner(uuid, uuid, text, text, jsonb, jsonb, text, jsonb) to authenticated;

alter table public.rooms drop column if exists creation_request_id;
commit;
