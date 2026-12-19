import { createContext, useCallback, useContext, useRef, type ComponentRef } from 'react';
import type { View } from 'react-native';

type AnchorView = ComponentRef<typeof View>;
export type TutorialAnchor = { view: AnchorView; scrollBy: ((delta: number) => void) | null };
export class TutorialTargets {
  private readonly anchors = new Map<string, TutorialAnchor>();
  private readonly listeners = new Set<(id?: string) => void>();

  get(id: string) {
    return this.anchors.get(id);
  }

  set(id: string, anchor: TutorialAnchor) {
    this.anchors.set(id, anchor);
    this.notify(id);
  }

  delete(id: string) {
    if (this.anchors.delete(id)) this.notify(id);
  }

  notify(id?: string) {
    for (const listener of this.listeners) listener(id);
  }

  subscribe(listener: (id?: string) => void) {
    this.listeners.add(listener);
    return () => { this.listeners.delete(listener); };
  }
}

export const TutorialTargetsContext = createContext<TutorialTargets | null>(null);
export const TutorialScrollContext = createContext<((delta: number) => void) | null>(null);

export function useTutorialAnchor(id?: string, scrollOverride?: TutorialAnchor['scrollBy']) {
  const targets = useContext(TutorialTargetsContext);
  const contextScrollBy = useContext(TutorialScrollContext);
  const scrollBy = scrollOverride ?? contextScrollBy;
  const previous = useRef<AnchorView | null>(null);
  return useCallback((view: AnchorView | null) => {
    if (!id || !targets) return;
    if (view) targets.set(id, { view, scrollBy });
    else if (targets.get(id)?.view === previous.current) targets.delete(id);
    previous.current = view;
  }, [id, scrollBy, targets]);
}

export function useTutorialLayoutChange(id?: string) {
  const targets = useContext(TutorialTargetsContext);
  return useCallback(() => targets?.notify(id), [id, targets]);
}
