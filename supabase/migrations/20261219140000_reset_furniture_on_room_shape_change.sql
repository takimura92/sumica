-- Keep furniture and cleaning history in the database, while clearing the
-- active placement when a saved room's outline actually changes.
create function sumica_private.reset_furniture_on_room_shape_change()
returns trigger
language plpgsql
security invoker
set search_path = ''
as $$
begin
  with removed as (
    update public.furniture
    set deleted_at = now()
    where room_id = old.id and deleted_at is null
    returning id
  )
  update public.cleaning_targets
  set is_active = false
  where room_id = old.id and furniture_id in (select id from removed) and is_active;

  new.furniture_configured_at := null;
  return new;
end;
$$;

revoke all on function sumica_private.reset_furniture_on_room_shape_change()
  from public, anon, authenticated;

-- The room row is locked by the update, also serializing this reset against
-- save_furniture_layout. A failed room save rolls back the reset with it.
create trigger rooms_reset_furniture_on_shape_change
before update of shape_vertices on public.rooms
for each row when (old.shape_vertices is distinct from new.shape_vertices)
execute function sumica_private.reset_furniture_on_room_shape_change();
