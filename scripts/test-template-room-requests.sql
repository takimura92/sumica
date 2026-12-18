-- Run after migrations on a disposable database.
begin;
do $$
declare
  owner_id uuid := gen_random_uuid();
  other_id uuid := gen_random_uuid();
  request_id uuid := gen_random_uuid();
  room_id_saved uuid;
  furniture_id_saved uuid;
  target_id_saved uuid;
  other_room uuid;
  shape jsonb := '[{"x":0,"y":0},{"x":400,"y":0},{"x":400,"y":400},{"x":0,"y":400}]';
  items jsonb := '[{"id":null,"catalog_id":"bed","name":"ベッド","color":"white","x":100,"y":100,"width":80,"depth":160,"rotation":0,"stack_order":0}]';
begin
  insert into auth.users(id) values (owner_id), (other_id);
  perform set_config('request.jwt.claim.sub', owner_id::text, true);
  set local role authenticated;

  room_id_saved := public.create_template_room_for_owner(owner_id, request_id, '寝室', '寝室', shape, '[]', 'フローリング', items);
  select f.id into strict furniture_id_saved from public.furniture f where f.room_id = room_id_saved and f.deleted_at is null;
  select t.id into strict target_id_saved from public.cleaning_targets t where t.furniture_id = furniture_id_saved and t.is_active;
  insert into public.maintenance_logs(cleaning_target_id, activity_type, performed_at) values (target_id_saved, 'cleaning', now());

  assert public.create_template_room_for_owner(owner_id, request_id, '寝室 2', '寝室', shape, '[]', 'フローリング', items) = room_id_saved;
  assert (select count(*) = 1 from public.furniture f where f.room_id = room_id_saved and f.deleted_at is null);
  assert exists(select 1 from public.cleaning_targets t where t.id = target_id_saved and t.is_active);
  assert exists(select 1 from public.maintenance_logs where cleaning_target_id = target_id_saved);
  begin
    update sumica_private.template_room_requests set room_id = gen_random_uuid() where true;
    raise exception 'Request mapping modification accepted';
  exception when insufficient_privilege then null;
  end;

  perform set_config('request.jwt.claim.sub', other_id::text, true);
  begin
    perform public.create_template_room_for_owner(owner_id, request_id, '他者', '寝室', shape, '[]', 'フローリング', items);
    raise exception 'Mismatched owner accepted';
  exception when insufficient_privilege then null;
  end;
  other_room := public.create_template_room_for_owner(other_id, request_id, '浴室', '浴室', null, '[]', null, '[]');
  assert other_room <> room_id_saved;
  assert (select not layout_enabled and shape_vertices is null from public.rooms where id = other_room);
  assert exists(select 1 from public.cleaning_targets t where t.room_id = other_room and t.is_room_default and t.is_active);
  assert not exists(select 1 from public.rooms where id = room_id_saved);
  assert not has_function_privilege('anon', 'public.create_template_room_for_owner(uuid,uuid,text,text,jsonb,jsonb,text,jsonb)', 'execute');
end;
$$;
rollback;
