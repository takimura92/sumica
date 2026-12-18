import type { FurniturePlacement } from './layout/furniture-catalog';
import type { RoomOpening, RoomPoint } from './layout/room-outline';

export type TemplateRoomRequest = {
  requestId: string;
  templateId: string;
  ownerId: string;
  name: string;
  roomType: string;
  vertices: RoomPoint[] | null;
  openings: RoomOpening[];
  floorMaterial: string | null;
  furniture: FurniturePlacement[];
  additionIds: string[];
};

export function parseTemplateRoomRequest(value: string, ownerId: string): TemplateRoomRequest {
  const request = JSON.parse(value) as Partial<TemplateRoomRequest> | null;
  if (!request || request.ownerId !== ownerId || typeof request.requestId !== 'string'
    || !/^[0-9a-f-]{36}$/i.test(request.requestId) || typeof request.templateId !== 'string'
    || typeof request.name !== 'string' || typeof request.roomType !== 'string'
    || (request.vertices !== null && !Array.isArray(request.vertices))
    || !Array.isArray(request.openings) || !Array.isArray(request.furniture)
    || !Array.isArray(request.additionIds)
    || (request.floorMaterial !== null && typeof request.floorMaterial !== 'string')) {
    throw new Error('Invalid pending room request');
  }
  return request as TemplateRoomRequest;
}

export function isUncertainRoomSaveError(error: unknown) {
  const code = typeof error === 'object' && error && 'code' in error && typeof error.code === 'string' ? error.code : '';
  // Transport and gateway errors cannot establish whether a transaction committed.
  return !code || code.startsWith('PGRST') || code.startsWith('08') || code === '57014' || code === '42501';
}
