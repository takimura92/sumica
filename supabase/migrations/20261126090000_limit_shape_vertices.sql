-- Recreate the checks so PostgreSQL validates existing rows with the new limit.
alter table public.rooms drop constraint rooms_shape_vertices_check;
alter table public.room_templates drop constraint room_templates_shape_vertices_check;

create or replace function sumica_private.valid_shape(vertices jsonb)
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
  if n < 4 or n > 50 then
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

alter table public.rooms
  add constraint rooms_shape_vertices_check
  check (sumica_private.valid_shape(shape_vertices));

alter table public.room_templates
  add constraint room_templates_shape_vertices_check
  check (sumica_private.valid_shape(shape_vertices));
