-- Run after migrations on a disposable local database.
begin;
do $$
declare
  owner_id uuid := gen_random_uuid();
  other_id uuid := gen_random_uuid();
  wet_type text;
  test_room_id uuid;
  target_id uuid;
  log_id uuid;
  version timestamptz;
  ordinary_id uuid;
  shape jsonb := '[{"x":0,"y":0},{"x":300,"y":0},{"x":300,"y":300},{"x":0,"y":300}]';
begin
  insert into auth.users(id) values (owner_id), (other_id);
  perform set_config('request.jwt.claim.sub', owner_id::text, true);
  set local role authenticated;

  foreach wet_type in array array['洗面所', '浴室', 'トイレ'] loop
    test_room_id := public.save_room_layout(null, wet_type, wet_type, shape, '[]', null, 'wood');
    assert (select not layout_enabled and shape_vertices is null from public.rooms where id = test_room_id);
    select t.id into strict target_id from public.cleaning_targets t
      where t.room_id = test_room_id and t.is_room_default and t.is_active and t.name = wet_type
        and t.target_type = 'place' and t.furniture_id is null and t.default_activity_type = 'cleaning';

    insert into public.maintenance_logs(cleaning_target_id, activity_type, performed_at)
      values (target_id, 'cleaning', now()) returning id into log_id;

    update public.cleaning_targets set is_active = false where id = target_id;
    select updated_at into version from public.rooms where id = test_room_id;
    perform public.save_room_layout(test_room_id, wet_type || ' 2', wet_type, null, '[]', version, 'wood');
    assert (select name = wet_type || ' 2' and is_active and is_room_default from public.cleaning_targets where id = target_id);
    assert exists(select 1 from public.maintenance_logs where id = log_id and cleaning_target_id = target_id);
    assert (select count(*) = 1 from public.cleaning_targets t where t.room_id = test_room_id and t.is_room_default);

    select updated_at into version from public.rooms where id = test_room_id;
    perform public.save_room_layout(test_room_id, '変更後の寝室', '寝室', shape, '[]', version, 'wood');
    assert (select name = '変更後の寝室' and is_room_default from public.cleaning_targets where id = target_id);
    assert exists(select 1 from public.maintenance_logs where id = log_id and cleaning_target_id = target_id);

    select updated_at into version from public.rooms where id = test_room_id;
    perform public.save_room_layout(test_room_id, '変更後の浴室', '浴室', null, '[]', version, 'wood');
    assert (select name = '変更後の浴室' and is_active and is_room_default from public.cleaning_targets where id = target_id);
    assert (select count(*) = 1 from public.cleaning_targets t where t.room_id = test_room_id and t.is_room_default);

    begin
      insert into public.cleaning_targets(room_id, target_type, name, default_activity_type, is_room_default)
        values (test_room_id, 'place', '重複', 'cleaning', true);
      raise exception 'duplicate default target accepted';
    exception when unique_violation then null;
    end;
  end loop;

  ordinary_id := public.save_room_layout(null, 'リビング', 'リビング', shape, '[]', null, 'wood');
  assert (select layout_enabled from public.rooms where id = ordinary_id);
  assert not exists(select 1 from public.cleaning_targets t where t.room_id = ordinary_id);

  perform set_config('request.jwt.claim.sub', other_id::text, true);
  assert not exists(select 1 from public.cleaning_targets where id = target_id);
  assert not exists(select 1 from public.maintenance_logs where id = log_id);
  update public.cleaning_targets set name = '他者の変更' where id = target_id;
  assert not found;
  begin
    perform public.save_room_layout(test_room_id, '他者の部屋', '浴室', null, '[]', version, 'wood');
    raise exception 'another owner accepted';
  exception when serialization_failure then null;
  end;
  assert not has_function_privilege('anon', 'public.save_room_layout(uuid,text,text,jsonb,jsonb,timestamptz,text)', 'execute');
  assert not has_table_privilege('anon', 'public.cleaning_targets', 'select');
end;
$$;
rollback;
