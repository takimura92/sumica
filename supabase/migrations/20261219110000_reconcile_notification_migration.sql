-- The original version was also used by the template-room branch.
-- Install the original notification schema only on databases where that version
-- belonged to template rooms. Keep the already-applied notification version intact.
do $reconcile$
begin
  if not exists (select 1 from information_schema.columns where table_schema = 'public' and table_name = 'notifications' and column_name = 'notification_type') then
-- One notification per reminder rule, target and Japan-local calendar day.
create unique index notifications_one_reminder_per_day
  on public.notifications (notification_setting_id, cleaning_target_id, ((scheduled_at at time zone 'Asia/Tokyo')::date)) where status <> 'cancelled';

alter table public.notifications add column notification_type text;
update public.notifications as n set notification_type = s.notification_type
from public.notification_settings s where s.id = n.notification_setting_id;
alter table public.notifications alter column notification_type set not null;

alter table public.notifications drop constraint notifications_status_check;
alter table public.notifications add constraint notifications_status_check
  check (status in ('pending', 'processing', 'sent', 'failed', 'cancelled'));

-- One account-wide switch. Serialize updates for a profile so concurrent requests
-- cannot create duplicate settings; preserve any existing settings and their history.
create function public.set_cleaning_reminder_enabled(p_enabled boolean)
returns void
language plpgsql
security invoker
set search_path = ''
as $$
declare
  owner_id uuid := auth.uid();
begin
  if owner_id is null or p_enabled is null then
    raise exception 'Invalid reminder setting';
  end if;
  perform pg_advisory_xact_lock(hashtext('sumica.cleaning_reminder:' || owner_id::text));
  update public.notification_settings
  set enabled = p_enabled, frequency = 'biweekly', notify_at = time '17:00'
  where profile_id = owner_id and notification_type = 'cleaning_reminder' and cleaning_target_id is null;
  if not found then
    insert into public.notification_settings(profile_id, notification_type, enabled, frequency, notify_at)
    values(owner_id, 'cleaning_reminder', p_enabled, 'biweekly', time '17:00');
  end if;
end;
$$;

revoke all on function public.set_cleaning_reminder_enabled(boolean) from public, anon;
grant execute on function public.set_cleaning_reminder_enabled(boolean) to authenticated;


create function public.queue_due_reminders(p_now timestamptz default clock_timestamp())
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

  with candidates as (
    select
      s.id as setting_id, s.profile_id, t.id as target_id, t.name as target_name, r.name as room_name,
      s.notification_type, s.enabled,
      (today + time '17:00') at time zone 'Asia/Tokyo' as scheduled_at,
      t.created_at,
      row_number() over (
        partition by t.id
        order by s.updated_at desc, s.id
      ) as preference
    from public.notification_settings s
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
        and n.profile_id = c.profile_id and n.status <> 'cancelled'
        and (n.scheduled_at at time zone 'Asia/Tokyo')::date = today
    )
  on conflict do nothing;
  get diagnostics queued = row_count;
  return queued;
end;
$$;

revoke all on function public.queue_due_reminders(timestamptz) from public, anon, authenticated;
grant execute on function public.queue_due_reminders(timestamptz) to service_role;

create function public.claim_reminder_notifications(p_limit integer default 20)
returns table (notification_id uuid, profile_id uuid, cleaning_target_id uuid, title text, body text)
language plpgsql
security invoker
set search_path = ''
as $$
begin
  -- If the sender crashed, do not resend an uncertain delivery.
  update public.notifications n set status = 'failed'
  where n.status = 'processing' and n.notification_type in ('cleaning_reminder', 'washing_reminder') and n.updated_at < now() - interval '10 minutes';

  return query
  with candidates as (
    select n.id
    from public.notifications n
    join public.notification_settings s on s.id = n.notification_setting_id and s.enabled and s.notification_type = n.notification_type
    join public.cleaning_targets t on t.id = n.cleaning_target_id and t.is_active
    join public.rooms r on r.id = t.room_id and r.deleted_at is null and r.profile_id = n.profile_id
    where n.status = 'pending' and n.notification_type in ('cleaning_reminder', 'washing_reminder') and n.scheduled_at <= now()
      and (n.scheduled_at at time zone 'Asia/Tokyo')::date = (now() at time zone 'Asia/Tokyo')::date
      and s.cleaning_target_id is null
      and t.default_activity_type = 'cleaning'
      and (t.furniture_id is null or exists (select 1 from public.furniture f where f.id = t.furniture_id and f.deleted_at is null))
      and exists (select 1 from public.push_tokens token where token.profile_id = n.profile_id)
      and not exists (
        select 1 from public.maintenance_logs l
        where l.cleaning_target_id = t.id and l.performed_at > n.scheduled_at - interval '14 days' and l.performed_at <= now()
          and l.activity_type = 'cleaning'
      )
    order by n.scheduled_at, n.id
    for update of n skip locked
    limit greatest(1, least(p_limit, 100))
  )
  update public.notifications n set status = 'processing'
  from candidates where n.id = candidates.id
  returning n.id, n.profile_id, n.cleaning_target_id, n.title, n.body;
end;
$$;

revoke all on function public.claim_reminder_notifications(integer) from public, anon, authenticated;
grant execute on function public.claim_reminder_notifications(integer) to service_role;

-- A change to a rule invalidates unsent messages from its old configuration.
create function sumica_private.cancel_changed_reminders()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  update public.notifications set status = 'cancelled'
  where notification_setting_id = new.id and profile_id = new.profile_id and status in ('pending', 'processing');
  return new;
end;
$$;

revoke all on function sumica_private.cancel_changed_reminders() from public, anon, authenticated;

create trigger notification_settings_cancel_changed_reminders
after update of enabled, notification_type, cleaning_target_id, frequency, notify_at
on public.notification_settings
for each row when (
  old.enabled is distinct from new.enabled or old.notification_type is distinct from new.notification_type
  or old.cleaning_target_id is distinct from new.cleaning_target_id
  or old.frequency is distinct from new.frequency or old.notify_at is distinct from new.notify_at
)
execute function sumica_private.cancel_changed_reminders();

  end if;
end;
$reconcile$;
