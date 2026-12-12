import { useFocusEffect } from 'expo-router';
import { useCallback, useRef, useState } from 'react';

import { listRooms, type RoomSummary } from '../rooms/room-data';
import { fetchCleaningTargets, type CleaningTarget } from './cleaning-targets';
import { getLocalDayBounds } from './maintenance-logs';

type TargetState = { status: 'loading' | 'error' } | { status: 'ready'; targets: CleaningTarget[]; rooms: RoomSummary[] };

export function useCleaningTargets(targetId?: string) {
  const [state, setState] = useState<TargetState>({ status: 'loading' });
  const activeRequest = useRef<AbortController | null>(null);

  const loadTargets = useCallback(() => {
    activeRequest.current?.abort();
    const controller = new AbortController();
    activeRequest.current = controller;
    setState({ status: 'loading' });
    void Promise.all([
      fetchCleaningTargets(controller.signal, targetId),
      targetId ? [] : listRooms(controller.signal),
    ]).then(
      ([targets, rooms]) => {
        if (!controller.signal.aborted) setState({ status: 'ready', targets, rooms });
      },
      () => {
        if (!controller.signal.aborted) setState({ status: 'error' });
      },
    );
  }, [targetId]);

  useFocusEffect(useCallback(() => {
    loadTargets();
    let midnightTimer: ReturnType<typeof setTimeout> | undefined;
    function scheduleMidnightRefresh() {
      const delay = Date.parse(getLocalDayBounds().end) - Date.now();
      midnightTimer = setTimeout(() => {
        loadTargets();
        scheduleMidnightRefresh();
      }, Math.max(1, delay));
    }
    if (!targetId) scheduleMidnightRefresh();
    return () => {
      clearTimeout(midnightTimer);
      activeRequest.current?.abort();
      activeRequest.current = null;
    };
  }, [loadTargets, targetId]));

  return { state, retry: loadTargets };
}
