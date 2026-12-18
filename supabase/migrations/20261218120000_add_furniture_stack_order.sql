alter table public.furniture add column stack_order integer check (stack_order >= 0);

-- Preserve the previous rug-first display order for existing rooms.
with ranked as (
  select f.id, row_number() over (
    partition by f.room_id
    order by (c.furniture_type in ('roundRug', 'rugBeige')) desc, f.created_at, f.id
  ) - 1 as position
  from public.furniture f
  join public.furniture_catalog c on c.id = f.catalog_id
  where f.deleted_at is null
)
update public.furniture f set stack_order = ranked.position
from ranked where f.id = ranked.id;

create or replace function public.save_furniture_layout(p_room_id uuid, p_updated_at timestamptz, p_items jsonb, p_removed_ids uuid[])
returns void
language plpgsql
security invoker
set search_path = ''
as $$
declare
  item record;
  catalog_uuid uuid;
  last_created_at timestamptz;
begin
  if jsonb_typeof(p_items) is distinct from 'array' then
    raise exception 'Invalid furniture layout' using errcode = '22023';
  end if;

  update public.rooms set furniture_configured_at = now()
  where id = p_room_id and deleted_at is null and layout_enabled and updated_at = p_updated_at;
  if not found then
    raise exception 'Room changed or is unavailable' using errcode = '40001';
  end if;

  with removed as (
    update public.furniture as placed set deleted_at = now()
    where placed.room_id = p_room_id and placed.deleted_at is null
      and placed.id = any(p_removed_ids)
    returning placed.id
  )
  update public.cleaning_targets set is_active = false
  where room_id = p_room_id and furniture_id in (select id from removed);

  select max(created_at) into last_created_at from public.furniture
  where room_id = p_room_id and deleted_at is null;

  for item in select * from jsonb_to_recordset(p_items) as entry(
    id uuid, catalog_id text, name text, color text, x double precision, y double precision,
    width double precision, depth double precision, rotation double precision, stack_order integer
  ) loop
    if item.id is null then
      select id into strict catalog_uuid from public.furniture_catalog
      where furniture_type = item.catalog_id and is_active;
      -- Consecutive calls can return the same time on a coarse system clock.
      last_created_at := greatest(clock_timestamp(), last_created_at + interval '1 microsecond');
      insert into public.furniture (room_id, catalog_id, name, color, x, y, width, depth, rotation, created_at, stack_order)
      values (p_room_id, catalog_uuid, item.name, item.color, item.x, item.y, item.width, item.depth, item.rotation, last_created_at, item.stack_order);
    else
      update public.furniture as placed
      set color = item.color, x = item.x, y = item.y, width = item.width, depth = item.depth, rotation = item.rotation,
          stack_order = coalesce(item.stack_order, placed.stack_order)
      from public.furniture_catalog as catalog
      where placed.id = item.id and placed.room_id = p_room_id and placed.deleted_at is null
        and placed.catalog_id = catalog.id and catalog.furniture_type = item.catalog_id;
      if not found then
        raise exception 'Furniture does not belong to this room' using errcode = '22023';
      end if;
    end if;
  end loop;
end;
$$;

revoke all on function public.save_furniture_layout(uuid, timestamptz, jsonb, uuid[]) from public, anon;
grant execute on function public.save_furniture_layout(uuid, timestamptz, jsonb, uuid[]) to authenticated;
