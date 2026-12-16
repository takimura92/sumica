alter table public.rooms add column furniture_configured_at timestamptz;

insert into public.furniture_catalog (id, name, furniture_type, default_width, default_depth, image_asset_path)
values
  ('59376f92-660f-404c-8adc-1a299698fd01', 'ベッド', 'bed', 100, 200, 'assets/furniture/2d/bed.png'),
  ('59376f92-660f-404c-8adc-1a299698fd02', 'デスク', 'desk', 120, 65, 'assets/furniture/2d/desk.png'),
  ('59376f92-660f-404c-8adc-1a299698fd03', 'ソファ', 'sofa', 165, 82, 'assets/furniture/2d/sofa.png');

create function public.save_furniture_layout(p_room_id uuid, p_updated_at timestamptz, p_items jsonb)
returns void
language plpgsql
security invoker
set search_path = ''
as $$
declare
  item record;
  catalog_uuid uuid;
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
    from public.furniture_catalog as catalog
    where placed.room_id = p_room_id and placed.deleted_at is null and placed.catalog_id = catalog.id
      and catalog.furniture_type in ('bed', 'desk', 'sofa')
      and not exists (select 1 from jsonb_to_recordset(p_items) as kept(id uuid) where kept.id = placed.id)
    returning placed.id
  )
  update public.cleaning_targets set is_active = false
  where room_id = p_room_id and furniture_id in (select id from removed);

  for item in select * from jsonb_to_recordset(p_items) as entry(
    id uuid, catalog_id text, name text, x double precision, y double precision,
    width double precision, depth double precision, rotation double precision
  ) loop
    catalog_uuid := case item.catalog_id
      when 'bed' then '59376f92-660f-404c-8adc-1a299698fd01'::uuid
      when 'desk' then '59376f92-660f-404c-8adc-1a299698fd02'::uuid
      when 'sofa' then '59376f92-660f-404c-8adc-1a299698fd03'::uuid
    end;
    if catalog_uuid is null then
      raise exception 'Unknown furniture type' using errcode = '22023';
    end if;
    if item.id is null then
      insert into public.furniture (room_id, catalog_id, name, x, y, width, depth, rotation)
      values (p_room_id, catalog_uuid, item.name, item.x, item.y, item.width, item.depth, item.rotation);
    else
      update public.furniture as placed
      set x = item.x, y = item.y, width = item.width, depth = item.depth, rotation = item.rotation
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

revoke all on function public.save_furniture_layout(uuid, timestamptz, jsonb) from public, anon;
grant execute on function public.save_furniture_layout(uuid, timestamptz, jsonb) to authenticated;
