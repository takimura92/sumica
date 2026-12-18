import { parseTemplateRoomRequest, type TemplateRoomRequest } from './template-room-request';

type JournalStorage = Pick<Storage, 'length' | 'key' | 'getItem' | 'setItem' | 'removeItem'>;

export function templateRoomOwnerKey(ownerId: string) {
  return 'sumica.pending-template-room.' + ownerId;
}

function requestKey(ownerId: string, requestId: string) {
  return templateRoomOwnerKey(ownerId) + '.request.' + requestId;
}

function resolvedLegacyKey(ownerId: string, requestId: string) {
  return templateRoomOwnerKey(ownerId) + '.resolved.' + requestId;
}

export function readWebPendingTemplateRoom(storage: JournalStorage, ownerId: string): TemplateRoomRequest | null {
  const prefix = templateRoomOwnerKey(ownerId) + '.request.';
  const keys = Array.from({ length: storage.length }, (_, index) => storage.key(index))
    .filter((key): key is string => !!key?.startsWith(prefix)).sort();
  let invalidRequest = false;
  for (const key of keys) {
    const value = storage.getItem(key);
    if (!value) continue;
    try {
      const request = parseTemplateRoomRequest(value, ownerId);
      if (key !== requestKey(ownerId, request.requestId)) throw new Error('Pending room key mismatch');
      return request;
    } catch {
      invalidRequest = true;
    }
  }
  // Read earlier app versions without deleting a shared slot a different tab may have updated.
  const legacy = storage.getItem(templateRoomOwnerKey(ownerId));
  if (legacy) {
    const request = parseTemplateRoomRequest(legacy, ownerId);
    if (!storage.getItem(resolvedLegacyKey(ownerId, request.requestId))) return request;
  }
  if (invalidRequest) throw new Error('Invalid pending room request');
  return null;
}

export function writeWebPendingTemplateRoom(storage: JournalStorage, request: TemplateRoomRequest) {
  // Different requests never overwrite each other, including concurrent browser tabs.
  storage.setItem(requestKey(request.ownerId, request.requestId), JSON.stringify(request));
}

export function clearWebPendingTemplateRoom(storage: JournalStorage, ownerId: string, requestId: string) {
  const legacy = storage.getItem(templateRoomOwnerKey(ownerId));
  if (legacy) {
    let legacyRequest: TemplateRoomRequest | null = null;
    try {
      legacyRequest = parseTemplateRoomRequest(legacy, ownerId);
    } catch {
      // An unrelated corrupt legacy record must not prevent this request from being cleared.
    }
    if (legacyRequest?.requestId === requestId) storage.setItem(resolvedLegacyKey(ownerId, requestId), '1');
  }
  storage.removeItem(requestKey(ownerId, requestId));
}
