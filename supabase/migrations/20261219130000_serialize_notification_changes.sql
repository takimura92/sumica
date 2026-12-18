-- Prevent publication after a reminder is disabled and serialize history edits with dispatch.
create function sumica_private.lock_maintenance_target_for_reminders()
returns trigger language plpgsql security invoker set search_path = '' as $$
begin
  if tg_op = 'DELETE' then
    perform 1 from public.cleaning_targets where id=old.cleaning_target_id for update;
    return old;
  elsif tg_op = 'INSERT' then
    perform 1 from public.cleaning_targets where id=new.cleaning_target_id for update;
  else
    perform 1 from public.cleaning_targets where id in (old.cleaning_target_id,new.cleaning_target_id) order by id for update;
  end if;
  return new;
end;
$$;
revoke all on function sumica_private.lock_maintenance_target_for_reminders() from public, anon, authenticated;
create trigger maintenance_logs_lock_reminder_target before insert or update or delete on public.maintenance_logs
for each row execute function sumica_private.lock_maintenance_target_for_reminders();

-- Retire a logout's installation ID so an earlier timed-out registration cannot recreate it.
create table sumica_private.retired_notification_installations (
  installation_id uuid primary key
);
alter table sumica_private.retired_notification_installations enable row level security;
revoke all on sumica_private.retired_notification_installations from public, anon, authenticated;

create function public.retire_notification_installation(p_expected_owner uuid, p_installation uuid, p_legacy_token text default null)
returns void language plpgsql security definer set search_path = '' as $$
begin
  if auth.uid() is null or auth.uid() is distinct from p_expected_owner or p_installation is null then
    raise exception 'Invalid device session' using errcode = '42501';
  end if;
  perform pg_advisory_xact_lock(hashtextextended(p_installation::text,0));
  insert into sumica_private.retired_notification_installations(installation_id) values(p_installation) on conflict do nothing;
  delete from public.push_tokens where installation_id=p_installation
    or (installation_id is null and profile_id=p_expected_owner and expo_push_token=p_legacy_token);
end;
$$;
revoke all on function public.retire_notification_installation(uuid,uuid,text) from public, anon;
grant execute on function public.retire_notification_installation(uuid,uuid,text) to authenticated;

create or replace function public.register_notification_device(p_expected_owner uuid, p_installation uuid, p_token text, p_device_name text)
returns void language plpgsql security definer set search_path = '' as $$
declare
  owner_id uuid := auth.uid();
  session_id uuid := (auth.jwt()->>'session_id')::uuid;
  saved_id uuid;
begin
  if owner_id is null or owner_id is distinct from p_expected_owner or p_installation is null
    or p_token is null or length(p_token) > 256 then
    raise exception 'Invalid device session' using errcode = '42501';
  end if;
  perform pg_advisory_xact_lock(hashtextextended(p_installation::text, 0));
  if exists(select 1 from sumica_private.retired_notification_installations where installation_id=p_installation) then
    raise exception 'Device registration has been retired' using errcode = '42501';
  end if;
  perform 1 from auth.sessions s where s.id = session_id and s.user_id = owner_id
    and (s.not_after is null or s.not_after > clock_timestamp()) for share;
  if not found then raise exception 'Invalid device session' using errcode = '42501'; end if;
  -- A legacy token without an installation secret can only be upgraded by its owner.
  delete from public.push_tokens where installation_id = p_installation and expo_push_token <> p_token;
  insert into public.push_tokens(profile_id, expo_push_token, device_name, installation_id, auth_session_id)
  values(owner_id, p_token, p_device_name, p_installation, session_id)
  on conflict (expo_push_token) do update set profile_id = excluded.profile_id, device_name = excluded.device_name,
    installation_id = excluded.installation_id, auth_session_id = excluded.auth_session_id
  where push_tokens.installation_id = p_installation or (push_tokens.installation_id is null and push_tokens.profile_id = owner_id)
  returning id into saved_id;
  if saved_id is null then raise exception 'Device is already registered' using errcode = '42501'; end if;
end;
$$;
revoke all on function public.register_notification_device(uuid,uuid,text,text) from public, anon;
grant execute on function public.register_notification_device(uuid,uuid,text,text) to authenticated;

create or replace function public.queue_due_reminders(p_now timestamptz default clock_timestamp())
returns integer
language plpgsql
security invoker
set search_path = ''
as $$
declare
  queued integer;
  today date := (p_now at time zone 'Asia/Tokyo')::date;
begin
  -- Serialize generation so overlapping scheduled invocations cannot duplicate a notice.
  if not pg_try_advisory_xact_lock(hashtext('sumica.queue_due_reminders')) then return 0; end if;

  perform 1 from public.notification_settings s
  where s.notification_type = 'cleaning_reminder' and s.cleaning_target_id is null
  order by s.id for share;

  update public.notifications as n
  set status = 'cancelled'
  where n.status = 'pending' and n.notification_type in ('cleaning_reminder', 'washing_reminder') and (
    not exists (
      select 1 from public.notification_settings s
      join public.cleaning_targets t on t.id = n.cleaning_target_id and t.is_active
      join public.rooms r on r.id = t.room_id and r.deleted_at is null and r.profile_id = n.profile_id
      where s.id = n.notification_setting_id and s.enabled and s.notification_type = n.notification_type
        and s.cleaning_target_id is null
        and s.notification_type = 'cleaning_reminder'
        and t.default_activity_type = 'cleaning'
        and (t.furniture_id is null or exists (select 1 from public.furniture f where f.id = t.furniture_id and f.deleted_at is null))
    )
    or ((n.scheduled_at at time zone 'Asia/Tokyo')::date = today and exists (
      select 1 from public.maintenance_logs l
      where l.cleaning_target_id = n.cleaning_target_id and l.activity_type = 'cleaning'
        and l.performed_at > n.scheduled_at - interval '14 days' and l.performed_at <= p_now
    ))
  );

  with locked_settings as materialized (
    select s.* from public.notification_settings s
    where s.notification_type = 'cleaning_reminder' and s.cleaning_target_id is null
    order by s.id for share
  ), candidates as (
    select
      s.id as setting_id, s.profile_id, t.id as target_id, t.name as target_name, r.name as room_name,
      s.notification_type, s.enabled,
      (today + time '17:00') at time zone 'Asia/Tokyo' as scheduled_at,
      t.created_at,
      row_number() over (
        partition by t.id
        order by s.updated_at desc, s.id
      ) as preference
    from locked_settings s
    join public.rooms r on r.profile_id = s.profile_id and r.deleted_at is null
    join public.cleaning_targets t on t.room_id = r.id and t.is_active
    where s.notification_type = 'cleaning_reminder'
      and s.cleaning_target_id is null
      and t.default_activity_type = 'cleaning'
      and (t.furniture_id is null or exists (
        select 1 from public.furniture f where f.id = t.furniture_id and f.deleted_at is null
      ))
      and not (
        t.target_type <> 'furniture'
        and t.name in ('シーツ', '布団カバー', 'マットレス', '布団（掃除）', '布団（乾燥）', 'ベッド下', 'ベッドの下', '布団', 'ふとん')
        and exists (
          select 1 from public.cleaning_targets bed
          join public.furniture furniture on furniture.id = bed.furniture_id and furniture.deleted_at is null
          join public.furniture_catalog catalog on catalog.id = furniture.catalog_id and catalog.furniture_type = 'bed'
          where bed.target_type = 'furniture' and bed.is_active
            and bed.room_id = t.room_id and (t.furniture_id is null or t.furniture_id = bed.furniture_id)
        )
      )
  )
  insert into public.notifications
    (profile_id, notification_setting_id, cleaning_target_id, notification_type, title, body, scheduled_at)
  select c.profile_id, c.setting_id, c.target_id, c.notification_type,
    '掃除のリマインダー',
    (case when c.room_name = c.target_name then c.target_name else c.room_name || 'の' || c.target_name end)
      || 'が14日間以上掃除されていません。そろそろ掃除しましょう。',
    c.scheduled_at
  from candidates c
  where c.preference = 1 and c.enabled and c.scheduled_at <= p_now
    and coalesce((
      select max(l.performed_at) from public.maintenance_logs l
      where l.cleaning_target_id = c.target_id and l.activity_type = 'cleaning' and l.performed_at <= p_now
    ), c.created_at) <= c.scheduled_at - interval '14 days'
    and not exists (
      select 1 from public.notifications n
      where n.cleaning_target_id = c.target_id and n.notification_type = 'cleaning_reminder'
        and n.profile_id = c.profile_id and n.inbox_visible
        and (n.scheduled_at at time zone 'Asia/Tokyo')::date = today
    )
  on conflict do nothing;
  get diagnostics queued = row_count;
  return queued;
end;
$$;

revoke all on function public.queue_due_reminders(timestamptz) from public, anon, authenticated;
grant execute on function public.queue_due_reminders(timestamptz) to service_role;

create or replace function public.authorize_reminder_delivery(p_notification_id uuid, p_now timestamptz default null)
returns table(id uuid, expo_push_token text)
language plpgsql security definer set search_path = '' as $$
declare
  notice public.notifications%rowtype;
  setting public.notification_settings%rowtype;
begin
  select * into notice from public.notifications n where n.id=p_notification_id;
  if not found then return; end if;
  select * into setting from public.notification_settings s where s.id=notice.notification_setting_id for share;
  select * into notice from public.notifications n where n.id=p_notification_id for update;
  if not found or notice.status <> 'processing' or notice.delivery_started_at is not null then return; end if;
  -- Use the same parent locks as layout edits and recording a cleaning operation.
  -- Recheck eligibility after any concurrent changes have committed.
  perform 1 from public.rooms r join public.cleaning_targets t on t.room_id=r.id
    where t.id=notice.cleaning_target_id for share of r;
  perform 1 from public.furniture f join public.cleaning_targets t on t.furniture_id=f.id
    where t.id=notice.cleaning_target_id for share of f;
  perform 1 from public.cleaning_targets t where t.id=notice.cleaning_target_id for update;
  p_now := coalesce(p_now, clock_timestamp());
  if setting.id is null or not setting.enabled or setting.notification_type <> 'cleaning_reminder' or setting.cleaning_target_id is not null
    or notice.notification_type <> 'cleaning_reminder' or notice.scheduled_at > p_now
    or (notice.scheduled_at at time zone 'Asia/Tokyo')::date <> (p_now at time zone 'Asia/Tokyo')::date
    or not exists(select 1 from public.cleaning_targets t join public.rooms r on r.id=t.room_id
       where t.id=notice.cleaning_target_id and t.is_active and t.default_activity_type='cleaning' and r.deleted_at is null and r.profile_id=notice.profile_id
         and (t.furniture_id is null or exists(select 1 from public.furniture f where f.id=t.furniture_id and f.deleted_at is null)))
    or exists(select 1 from public.maintenance_logs l where l.cleaning_target_id=notice.cleaning_target_id and l.activity_type='cleaning'
      and l.performed_at > notice.scheduled_at - interval '14 days' and l.performed_at <= p_now) then
    update public.notifications n set status='cancelled' where n.id=notice.id;
    return;
  end if;
  return query
  with locked_tokens as materialized (
    select token.id, token.expo_push_token, token.installation_id, sess.not_after from public.push_tokens token
    join auth.sessions sess on sess.id=token.auth_session_id and sess.user_id=token.profile_id
    where token.profile_id=notice.profile_id and token.installation_id is not null
    order by token.id for share of token, sess
  ), eligible as (
    select * from locked_tokens where not_after is null or not_after > clock_timestamp()
  ), reserved as (
    insert into sumica_private.reminder_delivery_devices(notification_id, installation_id)
    select notice.id, e.installation_id from eligible e returning installation_id
  )
  select e.id, e.expo_push_token from eligible e join reserved d on d.installation_id=e.installation_id;
  if found then
    update public.notifications n set delivery_started_at=clock_timestamp() where n.id=notice.id;
  else
    update public.notifications n set status='pending' where n.id=notice.id;
  end if;
end;
$$;
revoke all on function public.authorize_reminder_delivery(uuid,timestamptz) from public, anon, authenticated;
grant execute on function public.authorize_reminder_delivery(uuid,timestamptz) to service_role;

