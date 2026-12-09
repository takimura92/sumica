-- REVIEW PROPOSAL ONLY. Move to migrations after team approval; never apply directly to production.
-- environment_readings remains the immutable measurement history. fetched_at belongs to this cache.
create table public.outdoor_weather_cache (
  region_id uuid primary key references public.regions(id),
  temperature double precision,
  humidity double precision,
  measured_at timestamptz,
  fetched_at timestamptz,
  lease_id uuid,
  lease_until timestamptz,
  constraint outdoor_weather_cache_humidity_check check (humidity between 0 and 100),
  constraint outdoor_weather_cache_temperature_check check (temperature > '-Infinity'::double precision and temperature < 'Infinity'::double precision)
);

create table public.outdoor_weather_usage (
  scope text not null,
  window_start timestamptz not null,
  calls integer not null check (calls >= 0),
  primary key (scope, window_start)
);

alter table public.outdoor_weather_cache enable row level security;
alter table public.outdoor_weather_usage enable row level security;
revoke all on public.outdoor_weather_cache, public.outdoor_weather_usage from public, anon, authenticated;
grant select, insert, update, delete on public.outdoor_weather_cache, public.outdoor_weather_usage to service_role;

create function public.claim_outdoor_weather(
  p_region_id uuid, p_user_id uuid, p_ttl_seconds integer,
  p_global_daily_limit integer, p_global_monthly_limit integer, p_user_hourly_limit integer
) returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  v_cache public.outdoor_weather_cache%rowtype;
  v_global_start timestamptz := date_trunc('day', now() at time zone 'UTC') at time zone 'UTC';
  v_user_start timestamptz := date_trunc('hour', now() at time zone 'UTC') at time zone 'UTC';
  v_month_start timestamptz := date_trunc('month', now() at time zone 'UTC') at time zone 'UTC';
  v_global_calls integer;
  v_month_calls integer;
  v_user_calls integer;
  v_lease uuid;
begin
  if p_user_id is null or p_ttl_seconds < 1 or p_global_daily_limit < 1 or p_global_monthly_limit < 1 or p_user_hourly_limit < 1 then
    return jsonb_build_object('status', 'invalid');
  end if;
  -- One transaction lock serializes all claims, including different regions and instances.
  perform pg_catalog.pg_advisory_xact_lock(746782, 1);
  if not exists (select 1 from public.regions where id = p_region_id) then
    return jsonb_build_object('status', 'missing_region');
  end if;
  select * into v_cache from public.outdoor_weather_cache where region_id = p_region_id;
  if v_cache.fetched_at > now() - (p_ttl_seconds * interval '1 second') then
    return jsonb_build_object('status', 'cached', 'temperature', v_cache.temperature,
      'humidity', v_cache.humidity, 'measured_at', v_cache.measured_at, 'fetched_at', v_cache.fetched_at);
  end if;
  if v_cache.lease_until > now() then return jsonb_build_object('status', 'pending'); end if;
  select calls into v_global_calls from public.outdoor_weather_usage where scope = 'global' and window_start = v_global_start;
  select calls into v_month_calls from public.outdoor_weather_usage where scope = 'global_month' and window_start = v_month_start;
  select calls into v_user_calls from public.outdoor_weather_usage where scope = 'user:' || p_user_id::text and window_start = v_user_start;
  if coalesce(v_global_calls, 0) >= p_global_daily_limit or coalesce(v_month_calls, 0) >= p_global_monthly_limit or coalesce(v_user_calls, 0) >= p_user_hourly_limit then
    return jsonb_build_object('status', 'limited');
  end if;
  insert into public.outdoor_weather_usage(scope, window_start, calls) values ('global', v_global_start, 1)
    on conflict (scope, window_start) do update set calls = public.outdoor_weather_usage.calls + 1;
  insert into public.outdoor_weather_usage(scope, window_start, calls) values ('global_month', v_month_start, 1)
    on conflict (scope, window_start) do update set calls = public.outdoor_weather_usage.calls + 1;
  insert into public.outdoor_weather_usage(scope, window_start, calls) values ('user:' || p_user_id::text, v_user_start, 1)
    on conflict (scope, window_start) do update set calls = public.outdoor_weather_usage.calls + 1;
  v_lease := gen_random_uuid();
  insert into public.outdoor_weather_cache(region_id, lease_id, lease_until)
    values (p_region_id, v_lease, now() + interval '20 seconds')
    on conflict (region_id) do update set lease_id = v_lease, lease_until = excluded.lease_until;
  return jsonb_build_object('status', 'claimed', 'lease_id', v_lease);
end;
$$;

create function public.complete_outdoor_weather(
  p_region_id uuid, p_lease_id uuid, p_temperature double precision,
  p_humidity double precision, p_measured_at timestamptz
) returns boolean language plpgsql security definer set search_path = '' as $$
declare v_fetched_at timestamptz := now();
begin
  if p_temperature <= '-Infinity'::double precision or p_temperature >= 'Infinity'::double precision
     or p_humidity < 0 or p_humidity > 100 or p_measured_at is null then return false; end if;
  update public.outdoor_weather_cache set temperature = p_temperature, humidity = p_humidity,
    measured_at = p_measured_at, fetched_at = v_fetched_at, lease_id = null, lease_until = null
    where region_id = p_region_id and lease_id = p_lease_id and lease_until > now();
  if not found then return false; end if;
  insert into public.environment_readings(region_id, environment_type, temperature, humidity, source, measured_at)
    values (p_region_id, 'outdoor', p_temperature, p_humidity, 'weather_api', p_measured_at);
  return true;
end;
$$;

create function public.release_outdoor_weather(p_region_id uuid, p_lease_id uuid)
returns void language sql security definer set search_path = '' as $$
  update public.outdoor_weather_cache set lease_id = null, lease_until = null
  where region_id = p_region_id and lease_id = p_lease_id;
$$;

revoke all on function public.claim_outdoor_weather(uuid,uuid,integer,integer,integer,integer),
  public.complete_outdoor_weather(uuid,uuid,double precision,double precision,timestamptz),
  public.release_outdoor_weather(uuid,uuid) from public, anon, authenticated;
grant execute on function public.claim_outdoor_weather(uuid,uuid,integer,integer,integer,integer),
  public.complete_outdoor_weather(uuid,uuid,double precision,double precision,timestamptz),
  public.release_outdoor_weather(uuid,uuid) to service_role;
