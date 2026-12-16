create function public.save_room_layout(
  p_room_id uuid,
  p_name text,
  p_room_type text,
  p_vertices jsonb,
  p_openings jsonb,
  p_updated_at timestamptz,
  p_floor_material text
)
returns uuid
language plpgsql
security invoker
set search_path = ''
as $$
declare
  saved_id uuid;
begin
  saved_id := public.save_room_layout(p_room_id, p_name, p_room_type, p_vertices, p_openings, p_updated_at);

  update public.rooms
  set floor_material = nullif(btrim(p_floor_material), '')
  where id = saved_id;

  return saved_id;
end;
$$;

revoke all on function public.save_room_layout(uuid, text, text, jsonb, jsonb, timestamptz, text) from public, anon;
grant execute on function public.save_room_layout(uuid, text, text, jsonb, jsonb, timestamptz, text) to authenticated;
