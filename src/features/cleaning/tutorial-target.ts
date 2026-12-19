import type { CleaningTarget } from './cleaning-targets';

type TutorialCleaningTarget = Pick<CleaningTarget, 'id' | 'today_logs'>;

export function findUnrecordedTutorialTarget(
  roomTargets: readonly TutorialCleaningTarget[],
  preferredId: string | undefined,
  dayBounds: { start: string; end: string },
) {
  const dayStart = Date.parse(dayBounds.start);
  const dayEnd = Date.parse(dayBounds.end);
  const preferred = roomTargets.find(target => target.id === preferredId);
  const candidates = preferred ? [preferred, ...roomTargets.filter(target => target.id !== preferredId)] : roomTargets;

  return candidates.find(target => !target.today_logs.some(log => {
    const time = Date.parse(log.performed_at);
    return time >= dayStart && time < dayEnd;
  }));
}
