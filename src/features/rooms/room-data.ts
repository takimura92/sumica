import { supabase } from '../../lib/supabase';
import { furnitureCatalog, type CatalogId, type FurniturePlacement } from './layout/furniture-catalog';
import { furniturePayload, inStackOrder } from './layout/furniture-order';
import { isLayoutlessRoomType } from './room-types';
import type { RoomOpening, RoomPoint } from './layout/room-outline';
import type { TemplateRoomRequest } from './template-room-request';

export type RoomSummary = { id: string; name: string; room_type: string; layout_enabled: boolean };
export type RoomLayout = RoomSummary & {
  updated_at: string;
  shape_vertices: RoomPoint[] | null;
  floor_material: string | null;
  room_structures: RoomOpening[];
  isFurnitureConfigured: boolean;
  furniturePlacements: FurniturePlacement[];
  existingFurniture: Omit<FurniturePlacement, 'catalog_id'>[];
};

type SavedFurniture = Omit<FurniturePlacement, 'catalog_id' | 'color'> & {
  color: FurniturePlacement['color'] | null;
  stack_order: number | null;
  furniture_catalog: { furniture_type: string } | null;
};

function roomClient() {
  if (!supabase) throw new Error('Supabase is unavailable');
  return supabase;
}

export async function listRooms(signal?: AbortSignal): Promise<RoomSummary[]> {
  const query = roomClient().from('rooms').select('id,name,room_type,layout_enabled').is('deleted_at', null).order('name').order('id');
  const { data, error } = await (signal ? query.abortSignal(signal) : query);
  if (error) throw error;
  return data;
}

export async function listActiveFurnitureCatalogIds(): Promise<CatalogId[]> {
  const { data, error } = await roomClient().from('furniture_catalog').select('furniture_type').eq('is_active', true);
  if (error) throw error;
  return data.flatMap(({ furniture_type }) =>
    Object.hasOwn(furnitureCatalog, furniture_type) ? [furniture_type as CatalogId] : [],
  );
}

export async function loadRoom(id: string): Promise<RoomLayout> {
  const { data, error } = await roomClient().from('rooms')
    .select('id,name,room_type,layout_enabled,updated_at,shape_vertices,floor_material,furniture_configured_at,room_structures(id,structure_type,x,y,width,depth,rotation),furniture(id,name,color,stack_order,x,y,width,depth,rotation,furniture_catalog(furniture_type))')
    .is('furniture.deleted_at', null)
    .order('created_at', { referencedTable: 'furniture' }).order('id', { referencedTable: 'furniture' })
    .eq('id', id).is('deleted_at', null).single();
  if (error) throw error;
  const { furniture, furniture_configured_at, ...room } = data;
  const savedFurniture = (furniture as unknown as SavedFurniture[]).map(item => {
    const type = item.furniture_catalog?.furniture_type as CatalogId | undefined;
    const defaultColor = type && furnitureCatalog[type]?.color;
    return { ...item, color: item.color ?? defaultColor ?? 'white' as const };
  });
  const furniturePlacements = inStackOrder(savedFurniture).flatMap(({ furniture_catalog, stack_order: _stackOrder, ...item }) => {
    const type = furniture_catalog?.furniture_type;
    return type && Object.hasOwn(furnitureCatalog, type) ? [{ ...item, catalog_id: type as CatalogId }] : [];
  });
  return {
    ...room,
    isFurnitureConfigured: Boolean(furniture_configured_at) || furniture.length > 0,
    furniturePlacements,
    existingFurniture: savedFurniture,
    room_structures: room.room_structures.filter(item => item.structure_type === 'window' || item.structure_type === 'door'),
  };
}

export async function saveFurnitureLayout(room: RoomLayout, placements: FurniturePlacement[], additionIds: string[]) {
  const kept = new Set(placements.map(item => item.id));
  const existing = new Set(room.furniturePlacements.map(item => item.id));
  const { error } = await roomClient().rpc('save_furniture_layout', {
    p_room_id: room.id,
    p_updated_at: room.updated_at,
    p_removed_ids: [...existing].filter(id => !kept.has(id)),
    p_items: furniturePayload(placements, additionIds, existing),
  });
  if (error) throw error;
}

async function roomName(room: RoomLayout | undefined, roomType: string) {
  let name = room?.name ?? roomType;
  if (room?.room_type !== roomType) {
    const rooms = await listRooms();
    const taken = new Set(rooms.filter(item => item.id !== room?.id).map(item => item.name));
    name = roomType;
    for (let number = 2; taken.has(name); number++) name = `${roomType} ${number}`;
  }
  return name;
}

export async function prepareTemplateRoomRequest(request: Omit<TemplateRoomRequest, 'name'>): Promise<TemplateRoomRequest> {
  return { ...request, name: await roomName(undefined, request.roomType) };
}

export async function createTemplateRoom(request: TemplateRoomRequest): Promise<string> {
  const { data, error } = await roomClient().rpc('create_template_room_for_owner', {
    p_expected_owner: request.ownerId,
    p_request_id: request.requestId,
    p_name: request.name,
    p_room_type: request.roomType,
    p_vertices: request.vertices,
    p_openings: request.openings,
    p_floor_material: request.floorMaterial,
    p_items: request.vertices ? furniturePayload(request.furniture, request.additionIds, new Set()) : [],
  });
  if (error || typeof data !== 'string') throw error ?? new Error('Template room save returned no ID');
  return data;
}

export async function saveRoom(room: RoomLayout | undefined, roomType: string, vertices: RoomPoint[] | null, openings: RoomOpening[], floorMaterial: string | null): Promise<string> {
  const preserveExistingLayout = room?.room_type === roomType && room.shape_vertices !== null;
  if (isLayoutlessRoomType(roomType) && !preserveExistingLayout) {
    if (room?.existingFurniture.length || room?.room_structures.length) throw new Error('Room layout contains items');
    vertices = null;
    openings = [];
  }
  const name = await roomName(room, roomType);
  const { data, error } = await roomClient().rpc('save_room_layout', {
    p_room_id: room?.id ?? null,
    p_updated_at: room?.updated_at ?? null,
    p_name: name,
    p_room_type: roomType,
    p_vertices: vertices,
    p_openings: openings,
    p_floor_material: floorMaterial,
  });
  if (error || typeof data !== 'string') throw error ?? new Error('Room save returned no ID');
  return data;
}
