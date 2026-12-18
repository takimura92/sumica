-- Publication in the inbox is independent of remote delivery.
alter table public.notifications add column inbox_visible boolean not null default true;
alter table public.notifications add column delivery_started_at timestamptz;
update public.notifications set inbox_visible = false where status = 'cancelled';
with duplicates as (
  select id, row_number() over (partition by profile_id, cleaning_target_id, notification_type,
    (scheduled_at at time zone 'Asia/Tokyo')::date order by (status = 'sent') desc, created_at, id) as position
  from public.notifications where inbox_visible and notification_type = 'cleaning_reminder' and cleaning_target_id is not null
)
update public.notifications n set inbox_visible = false from duplicates d where n.id = d.id and d.position > 1;
create unique index notifications_one_visible_cleaning_reminder_per_day
  on public.notifications(profile_id, cleaning_target_id, ((scheduled_at at time zone 'Asia/Tokyo')::date))
  where inbox_visible and notification_type = 'cleaning_reminder';
-- Old processing records may already have reached Expo.
update public.notifications set status = 'failed' where status = 'processing';

alter table public.push_tokens add column installation_id uuid unique;
alter table public.push_tokens add column auth_session_id uuid;
revoke all on public.push_tokens from authenticated, anon, public;

-- Preserve the authorization boundary even after a device registration is removed.
create table sumica_private.reminder_delivery_devices (
  notification_id uuid not null references public.notifications(id) on delete cascade,
  installation_id uuid not null,
  primary key(notification_id, installation_id)
);
alter table sumica_private.reminder_delivery_devices enable row level security;
revoke all on sumica_private.reminder_delivery_devices from public, anon, authenticated;

create function public.notification_device_delivery_pending(p_expected_owner uuid, p_installation uuid)
returns boolean language plpgsql security definer set search_path = '' as $$
begin
  if auth.uid() is null or auth.uid() is distinct from p_expected_owner or p_installation is null then
    raise exception 'Invalid device session' using errcode = '42501';
  end if;
  return exists(select 1 from sumica_private.reminder_delivery_devices d
    join public.notifications n on n.id=d.notification_id
    where d.installation_id=p_installation and n.status='processing');
end;
$$;
revoke all on function public.notification_device_delivery_pending(uuid,uuid) from public, anon;
grant execute on function public.notification_device_delivery_pending(uuid,uuid) to authenticated;

create function public.cleaning_reminder_delivery_pending(p_expected_owner uuid)
returns boolean language plpgsql security invoker set search_path = '' as $$
begin
  if auth.uid() is null or auth.uid() is distinct from p_expected_owner then
    raise exception 'Invalid reminder owner' using errcode = '42501';
  end if;
  return exists(select 1 from public.notifications n where n.profile_id=p_expected_owner
    and n.notification_type='cleaning_reminder' and n.status='processing' and n.delivery_started_at is not null);
end;
$$;
revoke all on function public.cleaning_reminder_delivery_pending(uuid) from public, anon;
grant execute on function public.cleaning_reminder_delivery_pending(uuid) to authenticated;

create function public.register_notification_device(p_expected_owner uuid, p_installation uuid, p_token text, p_device_name text)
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

create function public.release_notification_device(p_expected_owner uuid, p_installation uuid, p_legacy_token text default null)
returns void language plpgsql security definer set search_path = '' as $$
begin
  if auth.uid() is null or auth.uid() is distinct from p_expected_owner or p_installation is null then
    raise exception 'Invalid device session' using errcode = '42501';
  end if;
  perform pg_advisory_xact_lock(hashtextextended(p_installation::text, 0));
  delete from public.push_tokens where installation_id = p_installation
    or (installation_id is null and profile_id = p_expected_owner and expo_push_token = p_legacy_token);
end;
$$;
revoke all on function public.release_notification_device(uuid,uuid,text) from public, anon;
grant execute on function public.release_notification_device(uuid,uuid,text) to authenticated;

-- The managed account-wide setting must retain its published notifications.
-- Other notification settings keep their existing owner-scoped write access.
drop policy notification_settings_owner on public.notification_settings;
create policy notification_settings_owner_select on public.notification_settings
for select to authenticated using (profile_id = (select auth.uid()));
create policy notification_settings_owner_insert on public.notification_settings
for insert to authenticated with check (
  profile_id = (select auth.uid()) and not (notification_type = 'cleaning_reminder' and cleaning_target_id is null)
);
create policy notification_settings_owner_update on public.notification_settings
for update to authenticated using (
  profile_id = (select auth.uid()) and not (notification_type = 'cleaning_reminder' and cleaning_target_id is null)
) with check (
  profile_id = (select auth.uid()) and not (notification_type = 'cleaning_reminder' and cleaning_target_id is null)
);
create policy notification_settings_owner_delete on public.notification_settings
for delete to authenticated using (
  profile_id = (select auth.uid()) and not (notification_type = 'cleaning_reminder' and cleaning_target_id is null)
);
-- This existing RPC checks auth.uid(), accepts no target owner and serializes writes per owner.
alter function public.set_cleaning_reminder_enabled(boolean) security definer;

create function public.set_cleaning_reminder_for_owner(p_expected_owner uuid, p_enabled boolean)
returns void language plpgsql security invoker set search_path = '' as $$
begin
  if auth.uid() is null or auth.uid() is distinct from p_expected_owner then
    raise exception 'Invalid reminder owner' using errcode = '42501';
  end if;
  perform public.set_cleaning_reminder_enabled(p_enabled);
end;
$$;
revoke all on function public.set_cleaning_reminder_for_owner(uuid,boolean) from public, anon;
grant execute on function public.set_cleaning_reminder_for_owner(uuid,boolean) to authenticated;

-- Use an explicit time argument so the boundary tests run regardless of wall time.
drop function public.claim_reminder_notifications(integer);
create function public.claim_reminder_deliveries(p_limit integer default 20, p_now timestamptz default clock_timestamp())
returns table(notification_id uuid, profile_id uuid, cleaning_target_id uuid, title text, body text)
language plpgsql security definer set search_path = '' as $$
begin
  update public.notifications n set status = case when n.delivery_started_at is null then 'pending' else 'failed' end
  where n.status = 'processing' and n.notification_type = 'cleaning_reminder' and n.updated_at < clock_timestamp() - interval '10 minutes';
  return query
  with candidates as (
    select n.id from public.notifications n
    join public.notification_settings s on s.id = n.notification_setting_id and s.enabled and s.notification_type = n.notification_type
    join public.cleaning_targets t on t.id = n.cleaning_target_id and t.is_active and t.default_activity_type = 'cleaning'
    join public.rooms r on r.id = t.room_id and r.deleted_at is null and r.profile_id = n.profile_id
    where n.status = 'pending' and n.notification_type = 'cleaning_reminder' and n.inbox_visible and n.scheduled_at <= p_now
      and (n.scheduled_at at time zone 'Asia/Tokyo')::date = (p_now at time zone 'Asia/Tokyo')::date
      and s.cleaning_target_id is null
      and (t.furniture_id is null or exists(select 1 from public.furniture f where f.id=t.furniture_id and f.deleted_at is null))
      and exists(select 1 from public.push_tokens token join auth.sessions sess on sess.id=token.auth_session_id and sess.user_id=token.profile_id
        where token.profile_id=n.profile_id and token.installation_id is not null and (sess.not_after is null or sess.not_after > p_now))
      and not exists(select 1 from public.maintenance_logs l where l.cleaning_target_id=t.id and l.activity_type='cleaning'
        and l.performed_at > n.scheduled_at - interval '14 days' and l.performed_at <= p_now)
    order by n.scheduled_at, n.id for update of n skip locked limit greatest(1, least(p_limit,100))
  ) update public.notifications n set status='processing' from candidates where n.id=candidates.id
  returning n.id,n.profile_id,n.cleaning_target_id,n.title,n.body;
end;
$$;
revoke all on function public.claim_reminder_deliveries(integer,timestamptz) from public, anon, authenticated;
grant execute on function public.claim_reminder_deliveries(integer,timestamptz) to service_role;

-- Authorize a delivery once, serializing the decision with settings and device changes.
create function public.authorize_reminder_delivery(p_notification_id uuid, p_now timestamptz default null)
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
  with eligible as (
    select token.id, token.expo_push_token, token.installation_id from public.push_tokens token
    join auth.sessions sess on sess.id=token.auth_session_id and sess.user_id=token.profile_id
    where token.profile_id=notice.profile_id and token.installation_id is not null and (sess.not_after is null or sess.not_after > p_now)
    order by token.id for share of token, sess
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

create function sumica_private.clear_reminder_delivery_devices()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  delete from sumica_private.reminder_delivery_devices where notification_id=new.id;
  return new;
end;
$$;
revoke all on function sumica_private.clear_reminder_delivery_devices() from public, anon, authenticated;
create trigger notifications_clear_delivery_devices after update of status on public.notifications
for each row when (old.status='processing' and new.status <> 'processing')
execute function sumica_private.clear_reminder_delivery_devices();

create or replace function sumica_private.cancel_changed_reminders()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  update public.notifications set status='cancelled'
  where notification_setting_id=new.id and profile_id=new.profile_id and status in ('pending','processing') and delivery_started_at is null;
  return new;
end;
$$;
