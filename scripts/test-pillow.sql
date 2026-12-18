-- Run after migrations on a disposable local database. No fixtures are committed.
begin;
do $$
declare
  owner_id uuid := gen_random_uuid();
  room uuid := gen_random_uuid();
  bed1 uuid := gen_random_uuid();
  bed2 uuid := gen_random_uuid();
  target1 uuid;
  target2 uuid;
  legacy uuid;
  pillow uuid;
begin
  insert into auth.users(id) values (owner_id);
  perform set_config('request.jwt.claim.sub', owner_id::text, true);
  set local role authenticated;
  insert into public.rooms(id, profile_id, name, room_type) values (room, owner_id, 'test', 'test');
  insert into public.furniture(id, room_id, catalog_id, name, x, y, width, depth)
    select bed1, room, id, 'bed', 0, 0, 1, 1 from public.furniture_catalog where furniture_type = 'bed' and is_active;
  select id into strict target1 from public.cleaning_targets where furniture_id = bed1;
  insert into public.cleaning_targets(room_id, target_type, name, default_activity_type)
    values (room, 'individual', '枕カバー', 'washing') returning id into legacy;
  assert public.get_or_create_pillow(target1) = legacy;

  insert into public.furniture(id, room_id, catalog_id, name, x, y, width, depth)
    select bed2, room, id, 'bed', 1, 1, 1, 1 from public.furniture_catalog where furniture_type = 'bed' and is_active;
  select id into strict target2 from public.cleaning_targets where furniture_id = bed2;
  pillow := public.get_or_create_pillow(target2);
  assert pillow <> legacy and public.get_or_create_pillow(target2) = pillow;
  assert public.get_or_create_pillow(target1) not in (legacy, pillow);
  begin
    insert into public.cleaning_targets(room_id, furniture_id, target_type, name, default_activity_type)
      values (room, bed2, 'individual', 'まくら', 'washing');
    raise exception 'duplicate pillow accepted';
  exception when unique_violation then null;
  end;

  update public.furniture set deleted_at = now() where id = bed2;
  begin
    perform public.get_or_create_pillow(target2);
    raise exception 'deleted bed accepted';
  exception when no_data_found then null;
  end;
  perform set_config('request.jwt.claim.sub', gen_random_uuid()::text, true);
  begin
    perform public.get_or_create_pillow(target1);
    raise exception 'another owner accepted';
  exception when insufficient_privilege then null;
  end;
  assert not has_function_privilege('anon', 'public.get_or_create_pillow(uuid)', 'execute');
end;
$$;
rollback;
