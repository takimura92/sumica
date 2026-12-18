import * as SecureStore from 'expo-secure-store';
import { Platform } from 'react-native';

import { parseTemplateRoomRequest, type TemplateRoomRequest } from './template-room-request';

import { clearWebPendingTemplateRoom, readWebPendingTemplateRoom, templateRoomOwnerKey as ownerKey, writeWebPendingTemplateRoom } from './web-template-room-journal';

const ownerLocks = new Map<string, Promise<void>>();

function withOwnerLock<T>(ownerId: string, action: () => Promise<T>): Promise<T> {
  const next = (ownerLocks.get(ownerId) ?? Promise.resolve()).then(action);
  const tail = next.then(() => undefined, () => undefined);
  ownerLocks.set(ownerId, tail);
  return next.finally(() => {
    if (ownerLocks.get(ownerId) === tail) ownerLocks.delete(ownerId);
  });
}

type Manifest = { requestId: string; count: number };
async function readManifest(key: string): Promise<Manifest | null> {
  const saved = await SecureStore.getItemAsync(key);
  if (!saved) return null;
  const manifest = JSON.parse(saved) as Manifest;
  if (!/^[0-9a-f-]{36}$/i.test(manifest.requestId) || !Number.isSafeInteger(manifest.count) || manifest.count < 1 || manifest.count > 4096) {
    throw new Error('Invalid pending room manifest');
  }
  return manifest;
}

function partKey(key: string, requestId: string, index: number) {
  return key + '.' + requestId + '.' + index;
}

export async function loadPendingTemplateRoom(ownerId: string): Promise<TemplateRoomRequest | null> {
  if (Platform.OS === 'web') return readWebPendingTemplateRoom(window.localStorage, ownerId);
  return withOwnerLock(ownerId, async () => {
    const key = ownerKey(ownerId);
    const manifest = await readManifest(key);
    if (!manifest) return null;
    const parts = await Promise.all(Array.from({ length: manifest.count }, (_, index) =>
      SecureStore.getItemAsync(partKey(key, manifest.requestId, index))));
    if (parts.some(part => part === null)) throw new Error('Pending room data missing');
    const request = parseTemplateRoomRequest(parts.join(''), ownerId);
    if (request.requestId !== manifest.requestId) throw new Error('Pending room key mismatch');
    return request;
  });
}

export async function storePendingTemplateRoom(request: TemplateRoomRequest) {
  if (Platform.OS === 'web') {
    writeWebPendingTemplateRoom(window.localStorage, request);
    return;
  }
  await withOwnerLock(request.ownerId, async () => {
    const key = ownerKey(request.ownerId);
    const value = JSON.stringify(request);
    const existing = await readManifest(key);
    if (existing) {
      if (existing.requestId === request.requestId) return;
      throw new Error('Pending room already exists');
    }
    // Keep each value well below historical SecureStore size limits, including multibyte text.
    const parts = value.match(/[\s\S]{1,400}/gu) ?? [];
    if (!parts.length || parts.length > 4096) throw new Error('Pending room too large');
    for (let index = 0; index < parts.length; index++) {
      await SecureStore.setItemAsync(partKey(key, request.requestId, index), parts[index]);
    }
    // Publish the manifest only after all parts are saved. No RPC runs before this succeeds.
    await SecureStore.setItemAsync(key, JSON.stringify({ requestId: request.requestId, count: parts.length }));
  });
}

export async function clearPendingTemplateRoom(ownerId: string, requestId: string) {
  if (Platform.OS === 'web') {
    clearWebPendingTemplateRoom(window.localStorage, ownerId, requestId);
    return;
  }
  await withOwnerLock(ownerId, async () => {
    const key = ownerKey(ownerId);
    const manifest = await readManifest(key);
    if (!manifest || manifest.requestId !== requestId) return;
    await SecureStore.deleteItemAsync(key);
    await Promise.allSettled(Array.from({ length: manifest.count }, (_, index) =>
      SecureStore.deleteItemAsync(partKey(key, requestId, index))));
  });
}
