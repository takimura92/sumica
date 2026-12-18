-- Keep log IDs, dates and notes even if two devices created separate pillows.
lock table public.cleaning_targets, public.maintenance_logs in share row exclusive mode;

update public.cleaning_targets t set is_active = false
from public.furniture f
where t.furniture_id = f.id and f.deleted_at is not null and t.is_active
  and t.target_type = 'individual' and t.name in ('枕', 'まくら', '枕カバー', 'まくらカバー');

with pillows as (
  select id, first_value(id) over (partition by furniture_id order by created_at, id) as keeper
  from public.cleaning_targets
  where is_active and furniture_id is not null and target_type = 'individual'
    and name in ('枕', 'まくら', '枕カバー', 'まくらカバー')
), retired as (
  update public.cleaning_targets t set is_active = false
  from pillows p where t.id = p.id and p.id <> p.keeper
  returning t.id, p.keeper
)
update public.maintenance_logs l set cleaning_target_id = r.keeper
from retired r where l.cleaning_target_id = r.id;

create unique index cleaning_targets_active_pillow_per_bed
  on public.cleaning_targets (furniture_id)
  where is_active and furniture_id is not null and target_type = 'individual'
    and name in ('枕', 'まくら', '枕カバー', 'まくらカバー');

-- Older clients insert directly. Serialize those inserts with furniture removal too.
create function sumica_private.check_pillow_parent() returns trigger
language plpgsql security invoker set search_path = '' as $$
begin
  perform 1 from public.furniture f
  where f.id = new.furniture_id and f.room_id = new.room_id and f.deleted_at is null
  for update;
  if not found then
    raise exception 'Inactive furniture' using errcode = '23503';
  end if;
  return new;
end;
$$;

create trigger cleaning_targets_check_pillow_parent
before insert or update of furniture_id, is_active, name, target_type on public.cleaning_targets
for each row when (new.is_active and new.furniture_id is not null and new.target_type = 'individual'
  and new.name in ('枕', 'まくら', '枕カバー', 'まくらカバー'))
execute function sumica_private.check_pillow_parent();

create function public.get_or_create_pillow(p_bed_target uuid) returns uuid
language plpgsql security invoker set search_path = '' as $$
declare
  bed public.cleaning_targets%rowtype;
  pillow_id uuid;
begin
  -- Lock the room first, in the same order as save_furniture_layout.
  perform 1 from public.rooms r join public.cleaning_targets t on t.room_id = r.id
  where t.id = p_bed_target and r.deleted_at is null and r.profile_id = auth.uid()
  for update of r;
  if not found then
    raise exception 'Room unavailable' using errcode = '42501';
  end if;

  select t.* into strict bed from public.cleaning_targets t
  join public.furniture f on f.id = t.furniture_id
  join public.furniture_catalog c on c.id = f.catalog_id
  where t.id = p_bed_target and t.is_active and t.target_type = 'furniture'
    and f.deleted_at is null and c.furniture_type = 'bed'
  for update of f, t;

  select t.id into pillow_id from public.cleaning_targets t
  where t.room_id = bed.room_id and t.is_active and t.target_type = 'individual'
    and t.name in ('枕', 'まくら', '枕カバー', 'まくらカバー')
    and (t.furniture_id = bed.furniture_id or (t.furniture_id is null and not exists (
      select 1 from public.furniture f join public.furniture_catalog c on c.id = f.catalog_id
      where f.room_id = bed.room_id and f.deleted_at is null and f.id <> bed.furniture_id
        and c.furniture_type = 'bed'
    )))
  order by t.furniture_id nulls last, t.created_at, t.id limit 1 for update;

  if pillow_id is null then
    insert into public.cleaning_targets (room_id, furniture_id, target_type, name, default_activity_type)
    values (bed.room_id, bed.furniture_id, 'individual', '枕', 'washing')
    returning id into pillow_id;
  end if;
  return pillow_id;
end;
$$;

revoke all on function public.get_or_create_pillow(uuid) from public, anon;
grant execute on function public.get_or_create_pillow(uuid) to authenticated;
