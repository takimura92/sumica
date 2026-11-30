-- Internal functions are outside the Data API schema.
create schema sumica_private;
revoke all on schema sumica_private from public;

create function sumica_private.valid_shape(vertices jsonb)
returns boolean
language plpgsql
immutable
strict
set search_path = ''
as $$
declare
  vertex jsonb;
  xs numeric[] := '{}';
  ys numeric[] := '{}';
  n integer;
  i integer;
  j integer;
  next_i integer;
  next_j integer;
  twice_area numeric := 0;
begin
  if jsonb_typeof(vertices) <> 'array' then
    return false;
  end if;
  n := jsonb_array_length(vertices);
  if n < 4 then
    return false;
  end if;

  for vertex in select value from jsonb_array_elements(vertices) loop
    if jsonb_typeof(vertex) <> 'object'
      or jsonb_typeof(vertex -> 'x') is distinct from 'number'
      or jsonb_typeof(vertex -> 'y') is distinct from 'number' then
      return false;
    end if;
    xs := array_append(xs, (vertex ->> 'x')::numeric);
    ys := array_append(ys, (vertex ->> 'y')::numeric);
  end loop;

  for i in 1..n loop
    next_i := i % n + 1;
    -- Exactly one coordinate changes along each edge.
    if (xs[i] = xs[next_i]) = (ys[i] = ys[next_i]) then
      return false;
    end if;
    twice_area := twice_area + xs[i] * ys[next_i] - xs[next_i] * ys[i];

    -- Axis-aligned nonadjacent edges may neither cross nor touch.
    for j in (i + 2)..n loop
      if i = 1 and j = n then
        continue;
      end if;
      next_j := j % n + 1;
      if greatest(least(xs[i], xs[next_i]), least(xs[j], xs[next_j]))
          <= least(greatest(xs[i], xs[next_i]), greatest(xs[j], xs[next_j]))
        and greatest(least(ys[i], ys[next_i]), least(ys[j], ys[next_j]))
          <= least(greatest(ys[i], ys[next_i]), greatest(ys[j], ys[next_j])) then
        return false;
      end if;
    end loop;
  end loop;
  return twice_area > 0;
end;
$$;

create table public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  created_at timestamptz not null default now()
);

create table public.regions (
  id uuid primary key default gen_random_uuid(),
  municipality_code text not null unique,
  prefecture text not null,
  municipality text not null,
  latitude double precision not null,
  longitude double precision not null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint regions_latitude_range_check check (
    latitude between -90 and 90
  ),
  constraint regions_longitude_range_check check (
    longitude between -180 and 180
  )
);

create table public.user_locations (
  id uuid primary key default gen_random_uuid(),
  profile_id uuid not null unique references public.profiles (id) on delete cascade,
  region_id uuid not null references public.regions (id),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.rooms (
  id uuid primary key default gen_random_uuid(),
  profile_id uuid not null references public.profiles (id) on delete cascade,
  name text not null,
  room_type text not null,
  area_tatami double precision check (area_tatami > 0 and area_tatami < 'Infinity'::double precision),
  shape_vertices jsonb check (sumica_private.valid_shape(shape_vertices)),
  floor_material text,
  layout_enabled boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  deleted_at timestamptz,
  constraint rooms_layout_shape_check check (
    not layout_enabled or shape_vertices is not null
  )
);

create table public.furniture_catalog (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  furniture_type text not null,
  material text,
  bottom_clearance_type text,
  default_width double precision not null check (default_width > 0 and default_width < 'Infinity'::double precision),
  default_depth double precision not null check (default_depth > 0 and default_depth < 'Infinity'::double precision),
  image_asset_path text not null,
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint furniture_catalog_bottom_clearance_type_check check (
    bottom_clearance_type in ('closed', 'limited', 'accessible', 'not_applicable')
  )
);

create table public.furniture (
  id uuid primary key default gen_random_uuid(),
  room_id uuid not null references public.rooms (id) on delete cascade,
  catalog_id uuid not null references public.furniture_catalog (id),
  name text not null,
  x double precision not null check (x > '-Infinity'::double precision and x < 'Infinity'::double precision),
  y double precision not null check (y > '-Infinity'::double precision and y < 'Infinity'::double precision),
  width double precision not null check (width > 0 and width < 'Infinity'::double precision),
  depth double precision not null check (depth > 0 and depth < 'Infinity'::double precision),
  rotation double precision not null default 0 check (rotation >= 0 and rotation < 360),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  deleted_at timestamptz,
  unique (id, room_id)
);

create table public.room_structures (
  id uuid primary key default gen_random_uuid(),
  room_id uuid not null references public.rooms (id) on delete cascade,
  structure_type text not null,
  x double precision not null check (x > '-Infinity'::double precision and x < 'Infinity'::double precision),
  y double precision not null check (y > '-Infinity'::double precision and y < 'Infinity'::double precision),
  width double precision not null check (width > 0 and width < 'Infinity'::double precision),
  depth double precision not null check (depth > 0 and depth < 'Infinity'::double precision),
  rotation double precision not null default 0 check (rotation >= 0 and rotation < 360),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.cleaning_targets (
  id uuid primary key default gen_random_uuid(),
  room_id uuid not null references public.rooms (id) on delete cascade,
  furniture_id uuid,
  target_type text not null,
  name text not null,
  default_activity_type text not null,
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint cleaning_targets_target_type_check check (
    target_type in ('furniture', 'individual', 'place')
  ),
  constraint cleaning_targets_default_activity_type_check check (
    default_activity_type in ('cleaning', 'washing', 'drying')
  ),
  constraint cleaning_targets_furniture_required_check check (
    target_type <> 'furniture' or furniture_id is not null
  ),
  unique (id, room_id),
  foreign key (furniture_id, room_id) references public.furniture (id, room_id)
);

create table public.maintenance_logs (
  id uuid primary key default gen_random_uuid(),
  cleaning_target_id uuid not null references public.cleaning_targets (id) on delete cascade,
  activity_type text not null,
  performed_at timestamptz not null default now(),
  note text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint maintenance_logs_activity_type_check check (
    activity_type in ('cleaning', 'washing', 'drying')
  )
);

create table public.environment_readings (
  id uuid primary key default gen_random_uuid(),
  room_id uuid references public.rooms (id) on delete cascade,
  region_id uuid references public.regions (id),
  environment_type text not null,
  temperature double precision,
  humidity double precision,
  source text not null,
  measured_at timestamptz not null,
  created_at timestamptz not null default now(),
  constraint environment_readings_humidity_range_check check (
    humidity between 0 and 100
  ),
  constraint environment_readings_temperature_finite_check check (
    temperature > '-Infinity'::double precision and temperature < 'Infinity'::double precision
  ),
  constraint environment_readings_measurement_required_check check (
    temperature is not null or humidity is not null
  ),
  constraint environment_readings_type_location_source_check check (
    (environment_type = 'indoor' and room_id is not null and region_id is null and source in ('manual', 'sensor'))
    or (environment_type = 'outdoor' and region_id is not null and room_id is null and source = 'weather_api')
  )
);

create table public.risk_assessments (
  id uuid primary key default gen_random_uuid(),
  room_id uuid not null references public.rooms (id) on delete cascade,
  cleaning_target_id uuid,
  assessment_scope text not null,
  assessment_type text not null,
  score double precision check (score between 0 and 100),
  growth_score double precision check (growth_score between 0 and 100),
  cleaning_score double precision check (cleaning_score between 0 and 100),
  material_score double precision check (material_score between 0 and 100),
  placement_score double precision check (placement_score between 0 and 100),
  risk_level text not null,
  algorithm_version text not null,
  assessed_at timestamptz not null,
  created_at timestamptz not null default now(),
  constraint risk_assessments_scope_target_check check (
    (assessment_scope = 'room' and cleaning_target_id is null)
    or (assessment_scope = 'cleaning_target' and cleaning_target_id is not null)
  ),
  constraint risk_assessments_risk_level_check check (
    risk_level in ('low', 'medium', 'high', 'unknown')
  ),
  constraint risk_assessments_type_scores_check check (
    (assessment_type = 'full' and score is not null
      and num_nonnulls(growth_score, cleaning_score, material_score, placement_score) = 4)
    or (assessment_type = 'partial' and score is not null
      and num_nonnulls(growth_score, cleaning_score, material_score, placement_score) < 4)
    or (assessment_type = 'unavailable' and score is null and risk_level = 'unknown')
  ),
  foreign key (cleaning_target_id, room_id) references public.cleaning_targets (id, room_id)
);

create table public.risk_factors (
  id uuid primary key default gen_random_uuid(),
  risk_assessment_id uuid not null references public.risk_assessments (id) on delete cascade,
  factor_code text not null,
  title text not null,
  description text not null,
  score_contribution double precision check (score_contribution > '-Infinity'::double precision and score_contribution < 'Infinity'::double precision),
  created_at timestamptz not null default now()
);

create table public.room_templates (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  room_type text not null,
  area_tatami double precision check (area_tatami > 0 and area_tatami < 'Infinity'::double precision),
  shape_vertices jsonb not null check (sumica_private.valid_shape(shape_vertices)),
  floor_material text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.template_furniture (
  id uuid primary key default gen_random_uuid(),
  template_id uuid not null references public.room_templates (id) on delete cascade,
  catalog_id uuid not null references public.furniture_catalog (id),
  x double precision not null check (x > '-Infinity'::double precision and x < 'Infinity'::double precision),
  y double precision not null check (y > '-Infinity'::double precision and y < 'Infinity'::double precision),
  width double precision not null check (width > 0 and width < 'Infinity'::double precision),
  depth double precision not null check (depth > 0 and depth < 'Infinity'::double precision),
  rotation double precision not null default 0 check (rotation >= 0 and rotation < 360),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.template_structures (
  id uuid primary key default gen_random_uuid(),
  template_id uuid not null references public.room_templates (id) on delete cascade,
  structure_type text not null,
  x double precision not null check (x > '-Infinity'::double precision and x < 'Infinity'::double precision),
  y double precision not null check (y > '-Infinity'::double precision and y < 'Infinity'::double precision),
  width double precision not null check (width > 0 and width < 'Infinity'::double precision),
  depth double precision not null check (depth > 0 and depth < 'Infinity'::double precision),
  rotation double precision not null default 0 check (rotation >= 0 and rotation < 360),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.notification_settings (
  id uuid primary key default gen_random_uuid(),
  profile_id uuid not null references public.profiles (id) on delete cascade,
  cleaning_target_id uuid references public.cleaning_targets (id),
  notification_type text not null,
  enabled boolean not null default true,
  frequency text,
  notify_at time,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint notification_settings_notification_type_check check (
    notification_type in ('cleaning_reminder', 'washing_reminder', 'risk_alert', 'environment_reminder', 'ventilation_suggestion')
  ),
  constraint notification_settings_frequency_check check (
    frequency in ('daily', 'weekly', 'biweekly', 'monthly')
  ),
  unique (id, profile_id)
);

create table public.push_tokens (
  id uuid primary key default gen_random_uuid(),
  profile_id uuid not null references public.profiles (id) on delete cascade,
  expo_push_token text not null unique,
  device_name text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.notifications (
  id uuid primary key default gen_random_uuid(),
  profile_id uuid not null references public.profiles (id) on delete cascade,
  notification_setting_id uuid not null,
  cleaning_target_id uuid references public.cleaning_targets (id),
  title text not null,
  body text not null,
  status text not null default 'pending',
  scheduled_at timestamptz not null,
  sent_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint notifications_status_check check (
    status in ('pending', 'sent', 'failed', 'cancelled')
  ),
  foreign key (notification_setting_id, profile_id) references public.notification_settings (id, profile_id) on delete cascade
);

create index user_locations_region_id_idx
  on public.user_locations (region_id);
create index rooms_profile_id_idx
  on public.rooms (profile_id);
create index furniture_room_id_idx
  on public.furniture (room_id);
create index furniture_catalog_id_idx
  on public.furniture (catalog_id);
create index room_structures_room_id_idx
  on public.room_structures (room_id);
create index cleaning_targets_room_id_is_active_idx
  on public.cleaning_targets (room_id, is_active);
create index cleaning_targets_furniture_id_idx
  on public.cleaning_targets (furniture_id);
create index maintenance_logs_cleaning_target_id_performed_at_idx
  on public.maintenance_logs (cleaning_target_id, performed_at desc);
create index environment_readings_room_id_measured_at_idx
  on public.environment_readings (room_id, measured_at desc);
create index environment_readings_region_id_measured_at_idx
  on public.environment_readings (region_id, measured_at desc);
create index risk_assessments_room_id_assessed_at_idx
  on public.risk_assessments (room_id, assessed_at desc);
create index risk_assessments_cleaning_target_id_assessed_at_idx
  on public.risk_assessments (cleaning_target_id, assessed_at desc);
create index risk_factors_risk_assessment_id_idx
  on public.risk_factors (risk_assessment_id);
create index template_furniture_template_id_idx
  on public.template_furniture (template_id);
create index template_furniture_catalog_id_idx
  on public.template_furniture (catalog_id);
create index template_structures_template_id_idx
  on public.template_structures (template_id);
create index notification_settings_profile_id_idx
  on public.notification_settings (profile_id);
create index notification_settings_cleaning_target_id_idx
  on public.notification_settings (cleaning_target_id);
create index push_tokens_profile_id_idx
  on public.push_tokens (profile_id);
create index notifications_profile_id_created_at_idx
  on public.notifications (profile_id, created_at desc);
create index notifications_status_scheduled_at_idx
  on public.notifications (status, scheduled_at);
create index notifications_notification_setting_id_idx
  on public.notifications (notification_setting_id);
create index notifications_cleaning_target_id_idx
  on public.notifications (cleaning_target_id);
create unique index cleaning_targets_one_basic_per_furniture_idx
  on public.cleaning_targets (furniture_id) where target_type = 'furniture';

create function sumica_private.set_updated_at()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.updated_at := now();
  return new;
end;
$$;

create function sumica_private.create_profile()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  insert into public.profiles (id) values (new.id);
  return new;
end;
$$;

revoke execute on function sumica_private.create_profile() from public, anon, authenticated;

create trigger sumica_create_profile
after insert on auth.users
for each row execute function sumica_private.create_profile();

create function sumica_private.keep_identity()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if new.id is distinct from old.id
    or (to_jsonb(new) -> tg_argv[0]) is distinct from (to_jsonb(old) -> tg_argv[0]) then
    raise exception 'ID and parent cannot be changed for %', tg_table_name using errcode = '23514';
  end if;
  return new;
end;
$$;

create trigger rooms_keep_identity
before update on public.rooms
for each row execute function sumica_private.keep_identity('profile_id');

create trigger furniture_keep_identity
before update on public.furniture
for each row execute function sumica_private.keep_identity('room_id');

create trigger cleaning_targets_keep_identity
before update on public.cleaning_targets
for each row execute function sumica_private.keep_identity('room_id');

-- The target-to-room and room-to-profile links are immutable above.
create function sumica_private.check_notification_target_owner()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if new.cleaning_target_id is not null and not exists (
    select 1
    from public.cleaning_targets as target
    join public.rooms as room on room.id = target.room_id
    where target.id = new.cleaning_target_id
      and room.profile_id = new.profile_id
  ) then
    raise exception 'Notification target must belong to the recipient' using errcode = '23514';
  end if;
  return new;
end;
$$;

create trigger notification_settings_check_target_owner
before insert or update of profile_id, cleaning_target_id on public.notification_settings
for each row execute function sumica_private.check_notification_target_owner();

create trigger notifications_check_target_owner
before insert or update of profile_id, cleaning_target_id on public.notifications
for each row execute function sumica_private.check_notification_target_owner();

create trigger regions_set_updated_at
before update on public.regions
for each row execute function sumica_private.set_updated_at();

create trigger user_locations_set_updated_at
before update on public.user_locations
for each row execute function sumica_private.set_updated_at();

create trigger rooms_set_updated_at
before update on public.rooms
for each row execute function sumica_private.set_updated_at();

create trigger furniture_catalog_set_updated_at
before update on public.furniture_catalog
for each row execute function sumica_private.set_updated_at();

create trigger furniture_set_updated_at
before update on public.furniture
for each row execute function sumica_private.set_updated_at();

create trigger room_structures_set_updated_at
before update on public.room_structures
for each row execute function sumica_private.set_updated_at();

create trigger cleaning_targets_set_updated_at
before update on public.cleaning_targets
for each row execute function sumica_private.set_updated_at();

create trigger maintenance_logs_set_updated_at
before update on public.maintenance_logs
for each row execute function sumica_private.set_updated_at();

create trigger room_templates_set_updated_at
before update on public.room_templates
for each row execute function sumica_private.set_updated_at();

create trigger template_furniture_set_updated_at
before update on public.template_furniture
for each row execute function sumica_private.set_updated_at();

create trigger template_structures_set_updated_at
before update on public.template_structures
for each row execute function sumica_private.set_updated_at();

create trigger notification_settings_set_updated_at
before update on public.notification_settings
for each row execute function sumica_private.set_updated_at();

create trigger push_tokens_set_updated_at
before update on public.push_tokens
for each row execute function sumica_private.set_updated_at();

create trigger notifications_set_updated_at
before update on public.notifications
for each row execute function sumica_private.set_updated_at();

-- Grants limit the available operations; RLS limits the rows for each operation.
alter table public.profiles enable row level security;
revoke all on public.profiles from public, anon, authenticated;
grant select on public.profiles to authenticated;
grant select, insert, update, delete on public.profiles to service_role;
create policy profiles_select on public.profiles
for select to authenticated
using (id = (select auth.uid()));

alter table public.regions enable row level security;
revoke all on public.regions from public, anon, authenticated;
grant select on public.regions to authenticated;
grant select, insert, update, delete on public.regions to service_role;
create policy regions_select on public.regions
for select to authenticated
using (true);

alter table public.user_locations enable row level security;
revoke all on public.user_locations from public, anon, authenticated;
grant select, insert, update, delete on public.user_locations to authenticated;
grant select, insert, update, delete on public.user_locations to service_role;
create policy user_locations_owner on public.user_locations
for all to authenticated
using (profile_id = (select auth.uid()))
with check (profile_id = (select auth.uid()));

alter table public.rooms enable row level security;
revoke all on public.rooms from public, anon, authenticated;
grant select, insert, update on public.rooms to authenticated;
grant select, insert, update, delete on public.rooms to service_role;
create policy rooms_owner on public.rooms
for all to authenticated
using (profile_id = (select auth.uid()))
with check (profile_id = (select auth.uid()));

alter table public.furniture_catalog enable row level security;
revoke all on public.furniture_catalog from public, anon, authenticated;
grant select on public.furniture_catalog to authenticated;
grant select, insert, update, delete on public.furniture_catalog to service_role;
create policy furniture_catalog_select on public.furniture_catalog
for select to authenticated
using (true);

alter table public.furniture enable row level security;
revoke all on public.furniture from public, anon, authenticated;
grant select, insert, update on public.furniture to authenticated;
grant select, insert, update, delete on public.furniture to service_role;
create policy furniture_owner on public.furniture
for all to authenticated
using (exists (
    select 1 from public.rooms as room
    where room.id = furniture.room_id and room.profile_id = (select auth.uid())
  ))
with check (exists (
    select 1 from public.rooms as room
    where room.id = furniture.room_id and room.profile_id = (select auth.uid())
  ));

alter table public.room_structures enable row level security;
revoke all on public.room_structures from public, anon, authenticated;
grant select, insert, update, delete on public.room_structures to authenticated;
grant select, insert, update, delete on public.room_structures to service_role;
create policy room_structures_owner on public.room_structures
for all to authenticated
using (exists (
    select 1 from public.rooms as room
    where room.id = room_structures.room_id and room.profile_id = (select auth.uid())
  ))
with check (exists (
    select 1 from public.rooms as room
    where room.id = room_structures.room_id and room.profile_id = (select auth.uid())
  ));

alter table public.cleaning_targets enable row level security;
revoke all on public.cleaning_targets from public, anon, authenticated;
grant select, insert, update on public.cleaning_targets to authenticated;
grant select, insert, update, delete on public.cleaning_targets to service_role;
create policy cleaning_targets_owner on public.cleaning_targets
for all to authenticated
using (exists (
    select 1 from public.rooms as room
    where room.id = cleaning_targets.room_id and room.profile_id = (select auth.uid())
  ))
with check (exists (
    select 1 from public.rooms as room
    where room.id = cleaning_targets.room_id and room.profile_id = (select auth.uid())
  ));

alter table public.maintenance_logs enable row level security;
revoke all on public.maintenance_logs from public, anon, authenticated;
grant select, insert, update, delete on public.maintenance_logs to authenticated;
grant select, insert, update, delete on public.maintenance_logs to service_role;
create policy maintenance_logs_owner on public.maintenance_logs
for all to authenticated
using (exists (
    select 1 from public.cleaning_targets as target
    join public.rooms as room on room.id = target.room_id
    where target.id = maintenance_logs.cleaning_target_id and room.profile_id = (select auth.uid())
  ))
with check (exists (
    select 1 from public.cleaning_targets as target
    join public.rooms as room on room.id = target.room_id
    where target.id = maintenance_logs.cleaning_target_id and room.profile_id = (select auth.uid())
  ));

alter table public.environment_readings enable row level security;
revoke all on public.environment_readings from public, anon, authenticated;
grant select, insert, update on public.environment_readings to authenticated;
grant select, insert, update, delete on public.environment_readings to service_role;
create policy environment_readings_select on public.environment_readings
for select to authenticated using (environment_type = 'outdoor' or (environment_type = 'indoor' and exists (
    select 1 from public.rooms as room
    where room.id = environment_readings.room_id and room.profile_id = (select auth.uid())
  )));
create policy environment_readings_insert on public.environment_readings
for insert to authenticated with check (source = 'manual' and environment_type = 'indoor' and exists (
    select 1 from public.rooms as room
    where room.id = environment_readings.room_id and room.profile_id = (select auth.uid())
  ));
create policy environment_readings_update on public.environment_readings
for update to authenticated using (source = 'manual' and environment_type = 'indoor' and exists (
    select 1 from public.rooms as room
    where room.id = environment_readings.room_id and room.profile_id = (select auth.uid())
  ))
with check (source = 'manual' and environment_type = 'indoor' and exists (
    select 1 from public.rooms as room
    where room.id = environment_readings.room_id and room.profile_id = (select auth.uid())
  ));

alter table public.risk_assessments enable row level security;
revoke all on public.risk_assessments from public, anon, authenticated;
grant select on public.risk_assessments to authenticated;
grant select, insert, update, delete on public.risk_assessments to service_role;
create policy risk_assessments_select on public.risk_assessments
for select to authenticated
using (exists (
    select 1 from public.rooms as room
    where room.id = risk_assessments.room_id and room.profile_id = (select auth.uid())
  ));

alter table public.risk_factors enable row level security;
revoke all on public.risk_factors from public, anon, authenticated;
grant select on public.risk_factors to authenticated;
grant select, insert, update, delete on public.risk_factors to service_role;
create policy risk_factors_select on public.risk_factors
for select to authenticated
using (exists (
    select 1 from public.risk_assessments as assessment
    join public.rooms as room on room.id = assessment.room_id
    where assessment.id = risk_factors.risk_assessment_id and room.profile_id = (select auth.uid())
  ));

alter table public.room_templates enable row level security;
revoke all on public.room_templates from public, anon, authenticated;
grant select on public.room_templates to authenticated;
grant select, insert, update, delete on public.room_templates to service_role;
create policy room_templates_select on public.room_templates
for select to authenticated
using (true);

alter table public.template_furniture enable row level security;
revoke all on public.template_furniture from public, anon, authenticated;
grant select on public.template_furniture to authenticated;
grant select, insert, update, delete on public.template_furniture to service_role;
create policy template_furniture_select on public.template_furniture
for select to authenticated
using (true);

alter table public.template_structures enable row level security;
revoke all on public.template_structures from public, anon, authenticated;
grant select on public.template_structures to authenticated;
grant select, insert, update, delete on public.template_structures to service_role;
create policy template_structures_select on public.template_structures
for select to authenticated
using (true);

alter table public.notification_settings enable row level security;
revoke all on public.notification_settings from public, anon, authenticated;
grant select, insert, update, delete on public.notification_settings to authenticated;
grant select, insert, update, delete on public.notification_settings to service_role;
create policy notification_settings_owner on public.notification_settings
for all to authenticated
using (profile_id = (select auth.uid()))
with check (profile_id = (select auth.uid()));

alter table public.push_tokens enable row level security;
revoke all on public.push_tokens from public, anon, authenticated;
grant select, insert, update, delete on public.push_tokens to authenticated;
grant select, insert, update, delete on public.push_tokens to service_role;
create policy push_tokens_owner on public.push_tokens
for all to authenticated
using (profile_id = (select auth.uid()))
with check (profile_id = (select auth.uid()));

alter table public.notifications enable row level security;
revoke all on public.notifications from public, anon, authenticated;
grant select on public.notifications to authenticated;
grant select, insert, update, delete on public.notifications to service_role;
create policy notifications_select on public.notifications
for select to authenticated
using (profile_id = (select auth.uid()));
