alter table public.furniture add column color text
  check (color in ('white', 'black', 'gray', 'brown', 'oak', 'sand', 'red', 'pink', 'blue', 'sky', 'green'));

insert into public.furniture_catalog (id, name, furniture_type, default_width, default_depth, image_asset_path)
values
  ('59376f92-660f-404c-8adc-1a299698fd04', 'テレビ', 'tvBlack', 110, 25, 'assets/furniture/2d/tv-black.png'),
  ('59376f92-660f-404c-8adc-1a299698fd05', 'ローテーブル', 'coffeeTableNatural', 100, 55, 'assets/furniture/2d/coffee-table-natural.png'),
  ('59376f92-660f-404c-8adc-1a299698fd06', 'テレビ台', 'tvStandWood', 130, 40, 'assets/furniture/2d/tv-stand-wood.png'),
  ('59376f92-660f-404c-8adc-1a299698fd07', 'ラグ', 'rugBeige', 160, 120, 'assets/furniture/2d/rug-beige.png'),
  ('59376f92-660f-404c-8adc-1a299698fd08', 'フロアライト', 'floorLampBlack', 36, 36, 'assets/furniture/2d/floor-lamp-black.png'),
  ('59376f92-660f-404c-8adc-1a299698fd09', '観葉植物', 'plantWhite', 55, 55, 'assets/furniture/2d/plant-white.png'),
  ('59376f92-660f-404c-8adc-1a299698fd10', 'サイドテーブル', 'sideTableWood', 45, 45, 'assets/furniture/2d/side-table-wood.png'),
  ('59376f92-660f-404c-8adc-1a299698fd11', 'ダイニングテーブル', 'diningTableNatural', 140, 80, 'assets/furniture/2d/dining-table-natural.png'),
  ('59376f92-660f-404c-8adc-1a299698fd12', 'ダイニングチェア', 'diningChairWood', 48, 52, 'assets/furniture/2d/dining-chair-wood.png'),
  ('59376f92-660f-404c-8adc-1a299698fd13', '丸椅子', 'stoolWood', 38, 38, 'assets/furniture/2d/stool-wood.png'),
  ('59376f92-660f-404c-8adc-1a299698fd14', '食器棚', 'dishCabinetWood', 95, 43, 'assets/furniture/2d/dish-cabinet-wood.png'),
  ('59376f92-660f-404c-8adc-1a299698fd15', '冷蔵庫', 'refrigeratorWhite', 68, 72, 'assets/furniture/2d/refrigerator-white.png'),
  ('59376f92-660f-404c-8adc-1a299698fd16', 'キッチンワゴン', 'kitchenCartWhite', 55, 38, 'assets/furniture/2d/kitchen-cart-white.png'),
  ('59376f92-660f-404c-8adc-1a299698fd17', 'ナイトテーブル', 'nightstandWood', 45, 40, 'assets/furniture/2d/nightstand-wood.png'),
  ('59376f92-660f-404c-8adc-1a299698fd18', 'タンス', 'dresserWood', 95, 45, 'assets/furniture/2d/dresser-wood.png'),
  ('59376f92-660f-404c-8adc-1a299698fd19', 'クローゼット', 'wardrobeWood', 120, 58, 'assets/furniture/2d/wardrobe-wood.png'),
  ('59376f92-660f-404c-8adc-1a299698fd20', '本棚', 'bookshelfWood', 85, 32, 'assets/furniture/2d/bookshelf-wood.png'),
  ('59376f92-660f-404c-8adc-1a299698fd21', 'ドレッサー', 'vanityWood', 80, 42, 'assets/furniture/2d/vanity-wood.png'),
  ('59376f92-660f-404c-8adc-1a299698fd22', 'オフィスチェア', 'officeChairBlack', 64, 64, 'assets/furniture/2d/office-chair-black.png'),
  ('59376f92-660f-404c-8adc-1a299698fd23', 'デスクワゴン', 'deskWagonWhite', 40, 49, 'assets/furniture/2d/desk-wagon-white.png'),
  ('59376f92-660f-404c-8adc-1a299698fd24', 'オープンラック', 'openRackWhite', 90, 36, 'assets/furniture/2d/open-rack-white.png'),
  ('59376f92-660f-404c-8adc-1a299698fd25', '靴箱', 'shoeCabinetWood', 80, 37, 'assets/furniture/2d/shoe-cabinet-wood.png'),
  ('59376f92-660f-404c-8adc-1a299698fd26', '姿見', 'standingMirrorWood', 45, 34, 'assets/furniture/2d/standing-mirror-wood.png'),
  ('59376f92-660f-404c-8adc-1a299698fd27', '洗濯機', 'washingMachineWhite', 60, 64, 'assets/furniture/2d/washing-machine-white.png'),
  ('59376f92-660f-404c-8adc-1a299698fd28', '洗面台', 'washstandWhite', 75, 52, 'assets/furniture/2d/washstand-white.png'),
  ('59376f92-660f-404c-8adc-1a299698fd29', 'ランドリーバスケット', 'laundryBasketWhite', 40, 37, 'assets/furniture/2d/laundry-basket-white.png'),
  ('59376f92-660f-404c-8adc-1a299698fd30', '空気清浄機', 'airPurifierWhite', 37, 27, 'assets/furniture/2d/air-purifier-white.png'),
  ('59376f92-660f-404c-8adc-1a299698fd31', 'L字ソファ', 'cornerSofa', 200, 145, 'assets/furniture/2d/corner-sofa.png'),
  ('59376f92-660f-404c-8adc-1a299698fd32', 'L字テーブル', 'cornerTable', 160, 125, 'assets/furniture/2d/corner-table.png'),
  ('59376f92-660f-404c-8adc-1a299698fd33', '丸形クッション', 'beanBag', 60, 60, 'assets/furniture/2d/round-cushion.png'),
  ('59376f92-660f-404c-8adc-1a299698fd34', 'ゴミ箱', 'bin', 32, 32, 'assets/furniture/2d/bin.png'),
  ('59376f92-660f-404c-8adc-1a299698fd35', '丸形カーペット', 'roundRug', 150, 150, 'assets/furniture/2d/round-rug.png');

-- Keep the three-argument RPC for older clients. Only remove IDs explicitly deleted by this editor.
create function public.save_furniture_layout(p_room_id uuid, p_updated_at timestamptz, p_items jsonb, p_removed_ids uuid[])
returns void
language plpgsql
security invoker
set search_path = ''
as $$
declare
  item record;
  catalog_uuid uuid;
begin
  if jsonb_typeof(p_items) is distinct from 'array' then
    raise exception 'Invalid furniture layout' using errcode = '22023';
  end if;

  update public.rooms set furniture_configured_at = now()
  where id = p_room_id and deleted_at is null and layout_enabled and updated_at = p_updated_at;
  if not found then
    raise exception 'Room changed or is unavailable' using errcode = '40001';
  end if;

  with removed as (
    update public.furniture as placed set deleted_at = now()
    where placed.room_id = p_room_id and placed.deleted_at is null
      and placed.id = any(p_removed_ids)
    returning placed.id
  )
  update public.cleaning_targets set is_active = false
  where room_id = p_room_id and furniture_id in (select id from removed);

  for item in select * from jsonb_to_recordset(p_items) as entry(
    id uuid, catalog_id text, name text, color text, x double precision, y double precision,
    width double precision, depth double precision, rotation double precision
  ) loop
    if item.id is null then
      select id into strict catalog_uuid from public.furniture_catalog
      where furniture_type = item.catalog_id and is_active;
      insert into public.furniture (room_id, catalog_id, name, color, x, y, width, depth, rotation, created_at)
      values (p_room_id, catalog_uuid, item.name, item.color, item.x, item.y, item.width, item.depth, item.rotation, clock_timestamp());
    else
      update public.furniture as placed
      set color = item.color, x = item.x, y = item.y, width = item.width, depth = item.depth, rotation = item.rotation
      from public.furniture_catalog as catalog
      where placed.id = item.id and placed.room_id = p_room_id and placed.deleted_at is null
        and placed.catalog_id = catalog.id and catalog.furniture_type = item.catalog_id;
      if not found then
        raise exception 'Furniture does not belong to this room' using errcode = '22023';
      end if;
    end if;
  end loop;
end;
$$;

revoke all on function public.save_furniture_layout(uuid, timestamptz, jsonb, uuid[]) from public, anon;
grant execute on function public.save_furniture_layout(uuid, timestamptz, jsonb, uuid[]) to authenticated;
