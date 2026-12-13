import { useRef, useState } from 'react';

import { recordMaintenance, updateMaintenance, type ActivityType, type MaintenanceEntry } from './maintenance-logs';

type RecordState =
  | { status: 'idle' | 'saving' | 'error' | 'conflict' | 'saved' };

export function useRecordMaintenance(targetId: string, existing?: MaintenanceEntry) {
  const [state, setState] = useState<RecordState>({ status: 'idle' });
  const isSaving = useRef(false);

  async function save(activityType: ActivityType, note?: string) {
    if (isSaving.current) return false;
    isSaving.current = true;
    setState({ status: 'saving' });
    try {
      const saved = existing
        ? await updateMaintenance(existing, activityType, note)
        : (await recordMaintenance(targetId, activityType, note)).created;
      setState({ status: saved ? 'saved' : 'conflict' });
      return saved;
    } catch {
      setState({ status: 'error' });
      return false;
    } finally {
      isSaving.current = false;
    }
  }

  return { state, save };
}
