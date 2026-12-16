create function public.create_furniture_cleaning_target()
returns trigger
language plpgsql
security invoker
set search_path = ''
as $$
begin
  insert into public.cleaning_targets (room_id, furniture_id, target_type, name, default_activity_type)
  values (new.room_id, new.id, 'furniture', new.name, 'cleaning')
  on conflict (furniture_id) where target_type = 'furniture' do nothing;
  return new;
end;
$$;

create trigger furniture_create_cleaning_target
after insert on public.furniture
for each row when (new.deleted_at is null)
execute function public.create_furniture_cleaning_target();

revoke all on function public.create_furniture_cleaning_target() from public, anon, authenticated;

insert into public.cleaning_targets (room_id, furniture_id, target_type, name, default_activity_type)
select placed.room_id, placed.id, 'furniture', placed.name, 'cleaning'
from public.furniture as placed
join public.rooms as room on room.id = placed.room_id
where placed.deleted_at is null and room.deleted_at is null
on conflict (furniture_id) where target_type = 'furniture' do nothing;
