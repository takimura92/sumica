import * as SecureStore from 'expo-secure-store';
import { Platform } from 'react-native';

import { parseTemplateRoomRequest, type TemplateRoomRequest } from './template-room-request';

function ownerKey(ownerId: string) {
  return 'sumica.pending-template-room.' + ownerId;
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
  const key = ownerKey(ownerId);
  if (Platform.OS === 'web') {
    const value = window.localStorage.getItem(key);
    return value ? parseTemplateRoomRequest(value, ownerId) : null;
  }
  const manifest = await readManifest(key);
  if (!manifest) return null;
  const parts = await Promise.all(Array.from({ length: manifest.count }, (_, index) =>
    SecureStore.getItemAsync(partKey(key, manifest.requestId, index))));
  if (parts.some(part => part === null)) throw new Error('Pending room data missing');
  return parseTemplateRoomRequest(parts.join(''), ownerId);
}

export async function storePendingTemplateRoom(request: TemplateRoomRequest) {
  const key = ownerKey(request.ownerId);
  const value = JSON.stringify(request);
  if (Platform.OS === 'web') {
    const existing = window.localStorage.getItem(key);
    if (existing && parseTemplateRoomRequest(existing, request.ownerId).requestId !== request.requestId) throw new Error('Pending room already exists');
    window.localStorage.setItem(key, value);
    return;
  }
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
}

export async function clearPendingTemplateRoom(ownerId: string, requestId: string) {
  const key = ownerKey(ownerId);
  if (Platform.OS === 'web') {
    const value = window.localStorage.getItem(key);
    if (value && parseTemplateRoomRequest(value, ownerId).requestId === requestId) window.localStorage.removeItem(key);
    return;
  }
  const manifest = await readManifest(key);
  if (!manifest || manifest.requestId !== requestId) return;
  await SecureStore.deleteItemAsync(key);
  await Promise.allSettled(Array.from({ length: manifest.count }, (_, index) =>
    SecureStore.deleteItemAsync(partKey(key, requestId, index))));
}
