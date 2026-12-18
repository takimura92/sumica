-- Run after migrations on a disposable local database.
begin;
do $$
declare
  owner_a uuid := gen_random_uuid();
  owner_b uuid := gen_random_uuid();
  room_id_a uuid;
  room_id_b uuid;
  bath_a uuid;
  toilet_a uuid;
  newest_a uuid;
  bath_b uuid;
  laundry_target uuid;
  global_a uuid;
  notification_a uuid;
  cutoff timestamptz := (((now() at time zone 'Asia/Tokyo')::date + time '17:00') at time zone 'Asia/Tokyo');
begin
  insert into auth.users(id) values (owner_a), (owner_b);
  perform set_config('request.jwt.claim.sub', owner_a::text, true);
  set local role authenticated;

  room_id_a := public.save_room_layout(null, '浴室', '浴室', null, '[]', null, 'wood');
  select id into strict bath_a from public.cleaning_targets where room_id = room_id_a and is_room_default;
  room_id_a := public.save_room_layout(null, 'トイレ', 'トイレ', null, '[]', null, 'wood');
  select id into strict toilet_a from public.cleaning_targets where room_id = room_id_a and is_room_default;
  room_id_a := public.save_room_layout(null, '洗面所', '洗面所', null, '[]', null, 'wood');
  select id into strict newest_a from public.cleaning_targets where room_id = room_id_a and is_room_default;
  insert into public.cleaning_targets(room_id, target_type, name, default_activity_type, created_at)
    values(room_id_a, 'place', '洗濯物', 'washing', cutoff - interval '30 days') returning id into laundry_target;
  update public.cleaning_targets set created_at = cutoff - interval '30 days' where id in (bath_a, toilet_a);
  update public.cleaning_targets set created_at = cutoff - interval '13 days' where id = newest_a;
  insert into public.maintenance_logs(cleaning_target_id, activity_type, performed_at)
    values (bath_a, 'cleaning', cutoff - interval '14 days'),
           (toilet_a, 'cleaning', cutoff - interval '13 days');
  perform public.set_cleaning_reminder_enabled(true);
  perform public.set_cleaning_reminder_enabled(true);
  select id into strict global_a from public.notification_settings where profile_id = owner_a
    and notification_type = 'cleaning_reminder' and cleaning_target_id is null;
  assert (select enabled and frequency = 'biweekly' and notify_at = time '17:00' from public.notification_settings where id = global_a);
  insert into public.push_tokens(profile_id, expo_push_token) values(owner_a, 'ExponentPushToken[test-device-a]');

  perform set_config('request.jwt.claim.sub', owner_b::text, true);
  room_id_b := public.save_room_layout(null, '浴室', '浴室', null, '[]', null, 'wood');
  select id into strict bath_b from public.cleaning_targets where room_id = room_id_b and is_room_default;
  update public.cleaning_targets set created_at = cutoff - interval '14 days' where id = bath_b;
  perform public.set_cleaning_reminder_enabled(false);
  assert not exists(select 1 from public.notification_settings where id = global_a);
  assert not has_function_privilege('anon','public.set_cleaning_reminder_enabled(boolean)','execute');
  assert not has_function_privilege('authenticated','public.queue_due_reminders(timestamptz)','execute');
  assert not has_function_privilege('anon','public.claim_reminder_notifications(integer)','execute');

  set local role service_role;
  assert public.queue_due_reminders(cutoff - interval '1 second') = 0;
  assert public.queue_due_reminders(cutoff) = 1;
  assert public.queue_due_reminders(cutoff) = 0;
  assert not exists(select 1 from public.notifications where cleaning_target_id in (toilet_a, newest_a, bath_b, laundry_target));
  select id into strict notification_a from public.notifications where cleaning_target_id = bath_a;
  assert (select scheduled_at = cutoff and body = '浴室が14日間以上掃除されていません。そろそろ掃除しましょう。' from public.notifications where id = notification_a);
  if now() >= cutoff then
    assert (select count(*) = 1 from public.claim_reminder_notifications(20));
    assert (select status = 'processing' from public.notifications where id = notification_a);
    assert (select count(*) = 0 from public.claim_reminder_notifications(20));
  end if;
  update public.notifications set status = 'sent', sent_at = cutoff where id = notification_a;

  perform set_config('request.jwt.claim.sub', owner_a::text, true);
  set local role authenticated;
  assert exists(select 1 from public.notifications where id = notification_a);
  insert into public.maintenance_logs(cleaning_target_id, activity_type, performed_at)
    values(bath_a, 'cleaning', cutoff + interval '1 hour');
  set local role service_role;
  assert public.queue_due_reminders(cutoff + interval '1 day') = 2;
  assert not exists(select 1 from public.notifications where cleaning_target_id = bath_a and scheduled_at > cutoff);
  assert public.queue_due_reminders(cutoff + interval '1 day') = 0;

  perform set_config('request.jwt.claim.sub', owner_a::text, true);
  set local role authenticated;
  perform public.set_cleaning_reminder_enabled(false);
  assert not exists(select 1 from public.notifications where scheduled_at > cutoff and status <> 'cancelled');
  set local role service_role;
  assert public.queue_due_reminders(cutoff + interval '2 days') = 0;

  perform set_config('request.jwt.claim.sub', owner_b::text, true);
  set local role authenticated;
  assert not exists(select 1 from public.notifications where id = notification_a);
  perform public.set_cleaning_reminder_enabled(true);
  set local role service_role;
  assert public.queue_due_reminders(cutoff + interval '2 days') = 1;
  assert exists(select 1 from public.notifications where cleaning_target_id = bath_b and status = 'pending');
end;
$$;
rollback;
