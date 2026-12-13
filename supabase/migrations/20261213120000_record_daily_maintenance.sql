create function public.record_daily_maintenance(
  p_target_id uuid,
  p_activity_type text,
  p_day_start timestamptz,
  p_next_day_start timestamptz,
  p_note text
)
returns table(id uuid, performed_at timestamptz, activity_type text, created boolean)
language plpgsql
security invoker
set search_path = ''
as $$
declare
  recorded_at timestamptz;
begin
  -- Serialize writes for the same target across the list and the record form.
  perform 1
  from public.cleaning_targets as target
  join public.rooms as room on room.id = target.room_id
  where target.id = p_target_id and target.is_active and room.deleted_at is null
  for update of target;
  if not found then
    raise exception 'Cleaning target is unavailable' using errcode = '42501';
  end if;

  recorded_at := clock_timestamp();
  if p_day_start is null or p_next_day_start is null
    or recorded_at < p_day_start or recorded_at >= p_next_day_start
    or p_next_day_start - p_day_start not between interval '23 hours' and interval '25 hours' then
    raise exception 'Invalid local day' using errcode = '22023';
  end if;

  return query
    select log.id, log.performed_at, log.activity_type, false
    from public.maintenance_logs as log
    where log.cleaning_target_id = p_target_id and log.activity_type = p_activity_type
      and log.performed_at >= p_day_start and log.performed_at < p_next_day_start
    order by log.performed_at desc, log.id desc
    limit 1;
  if found then
    return;
  end if;

  return query
    insert into public.maintenance_logs as log (cleaning_target_id, activity_type, performed_at, note)
    values (p_target_id, p_activity_type, recorded_at, nullif(btrim(p_note), ''))
    returning log.id, log.performed_at, log.activity_type, true;
end;
$$;

revoke execute on function public.record_daily_maintenance(uuid, text, timestamptz, timestamptz, text)
  from public, anon;
grant execute on function public.record_daily_maintenance(uuid, text, timestamptz, timestamptz, text)
  to authenticated;
