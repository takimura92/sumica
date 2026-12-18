import { router, usePathname } from 'expo-router';
import { createContext, useCallback, useContext, useMemo, useRef, useState, type PropsWithChildren } from 'react';

import { supabase } from '../../lib/supabase';
import { useAuth } from '../auth/AuthProvider';
import { TutorialModal } from './components/TutorialModal';
import { TUTORIAL_STEPS } from './tutorial-steps';
import { TutorialTargets, TutorialTargetsContext } from './tutorial-targets';

const TutorialContext = createContext<{ startTutorial: () => void } | null>(null);

export function TutorialProvider({ children }: PropsWithChildren) {
  const { session, recoveryLink } = useAuth();
  const path = usePathname();
  const pending = session?.user.user_metadata.onboarding_tutorial_pending === true;
  const [position, setPosition] = useState<number | 'waiting-for-home' | null>(pending ? 'waiting-for-home' : null);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState(false);
  const savingRef = useRef(false);
  const [targets] = useState(() => new TutorialTargets());
  const stepIndex = position === 'waiting-for-home' ? (path === '/' ? 0 : null) : position;
  const step = stepIndex === null ? null : TUTORIAL_STEPS[stepIndex];

  const startTutorial = useCallback(() => {
    setError(false);
    setPosition('waiting-for-home');
    router.navigate('/');
  }, []);
  const context = useMemo(() => ({ startTutorial }), [startTutorial]);

  function goToStep(index: number) {
    setError(false);
    setPosition(index);
    const destination = TUTORIAL_STEPS[index].href;
    if (path.startsWith('/rooms/')) {
      if (destination.startsWith('/rooms/')) router.replace(destination);
      else router.dismissTo(destination);
    } else {
      router.navigate(destination);
    }
  }

  function next() {
    if (stepIndex === null) return;
    if (stepIndex === TUTORIAL_STEPS.length - 1) {
      void finish(true);
      return;
    }
    goToStep(stepIndex + 1);
  }

  function previous() {
    if (stepIndex !== null && stepIndex > 0) goToStep(stepIndex - 1);
  }

  async function finish(returnHome: boolean) {
    if (savingRef.current) return;
    if (pending && supabase) {
      savingRef.current = true;
      setSaving(true);
      setError(false);
      try {
        const { error } = await supabase.auth.updateUser({ data: { onboarding_tutorial_pending: false } });
        if (error) throw error;
      } catch {
        setError(true);
        return;
      } finally {
        savingRef.current = false;
        setSaving(false);
      }
    }
    setPosition(null);
    if (returnHome) {
      if (path.startsWith('/rooms/')) router.dismissTo('/');
      else router.navigate('/');
    }
  }

  function close() {
    if (savingRef.current) return;
    const returnHome = path === '/rooms/demo/furniture';
    if (error) {
      setPosition(null);
      setError(false);
      if (returnHome) router.dismissTo('/');
      else if (stepIndex === TUTORIAL_STEPS.length - 1) router.navigate('/');
      return;
    }
    void finish(returnHome);
  }

  return (
    <TutorialContext.Provider value={context}>
      <TutorialTargetsContext.Provider value={targets}>
        {children}
      </TutorialTargetsContext.Provider>
      {session && !recoveryLink && session.user.user_metadata.onboarding_region_pending !== true && step && stepIndex !== null && (
        <TutorialModal
          step={step}
          index={stepIndex}
          total={TUTORIAL_STEPS.length}
          targets={targets}
          path={path}
          saving={saving}
          error={error}
          onPrevious={previous}
          onNext={next}
          onRetry={() => goToStep(stepIndex)}
          onClose={close}
        />
      )}
    </TutorialContext.Provider>
  );
}

export function useTutorial() {
  const tutorial = useContext(TutorialContext);
  if (!tutorial) throw new Error('useTutorial must be used within TutorialProvider.');
  return tutorial;
}
