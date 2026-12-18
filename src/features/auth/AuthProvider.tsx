import * as Linking from 'expo-linking';
import type { Session } from '@supabase/supabase-js';
import { createContext, useCallback, useContext, useEffect, useRef, useState } from 'react';
import type { PropsWithChildren } from 'react';
import { Platform } from 'react-native';

import { supabase } from '../../lib/supabase';
import { parseRecoveryLink, type RecoveryLink } from './auth-validation';

type AuthState = {
  session: Session | null;
  isLoading: boolean;
  hasRestoreError: boolean;
};

const initialAuthState: AuthState = {
  session: null,
  isLoading: supabase !== null,
  hasRestoreError: false,
};

type AuthContextValue = AuthState & {
  recoveryLink: RecoveryLink | null;
  recoveryRevision: number;
  isCurrentRecovery: (revision: number) => boolean;
  clearRecoveryLink: (revision: number) => boolean;
  retrySession: () => void;
  isSubmitting: boolean;
  runAuthAction: (action: () => Promise<void>) => Promise<void>;
};

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: PropsWithChildren) {
  const [authState, setAuthState] = useState(initialAuthState);
  const [recoveryLink, setRecoveryLink] = useState<RecoveryLink | null>(null);
  const [recoveryRevision, setRecoveryRevision] = useState(0);
  const [checkingLink, setCheckingLink] = useState(true);
  const [attempt, setAttempt] = useState(0);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const actionInProgress = useRef(false);
  const lastRecoveryUrl = useRef<string | null>(null);
  const recoveryRevisionRef = useRef(0);

  useEffect(() => {
    let active = true;
    function receive(url: string | null) {
      if (!active || !url || lastRecoveryUrl.current === url) return;
      const link = parseRecoveryLink(url);
      if (!link) return;
      lastRecoveryUrl.current = url;
      setRecoveryLink(link);
      setRecoveryRevision(++recoveryRevisionRef.current);
      // Remove recovery credentials from browser history before opening the form.
      if (Platform.OS === 'web' && typeof window !== 'undefined') {
        const current = new URL(window.location.href);
        if (parseRecoveryLink(current.href)) {
          current.hash = '';
          for (const key of ['type', 'access_token', 'refresh_token', 'token_hash', 'expires_in', 'expires_at', 'token_type', 'error', 'error_code', 'error_description']) {
            current.searchParams.delete(key);
          }
          window.history.replaceState(window.history.state, '', current.pathname + current.search);
        }
      }
    }
    const subscription = Linking.addEventListener('url', ({ url }) => receive(url));
    if (Platform.OS === 'web' && typeof window !== 'undefined') receive(window.location.href);
    void Linking.getInitialURL().then(receive).catch(() => undefined).finally(() => {
      if (active) setCheckingLink(false);
    });
    return () => { active = false; subscription.remove(); };
  }, []);

  const isCurrentRecovery = useCallback((revision: number) =>
    recoveryRevisionRef.current === revision && lastRecoveryUrl.current !== null, []);

  const clearRecoveryLink = useCallback((revision: number) => {
    if (!isCurrentRecovery(revision)) return false;
    lastRecoveryUrl.current = null;
    setRecoveryLink(null);
    return true;
  }, [isCurrentRecovery]);

  const runAuthAction = useCallback(async (action: () => Promise<void>) => {
    if (actionInProgress.current || authState.isLoading || authState.hasRestoreError) return;

    actionInProgress.current = true;
    setIsSubmitting(true);
    try {
      await action();
    } finally {
      actionInProgress.current = false;
      setIsSubmitting(false);
    }
  }, [authState.isLoading, authState.hasRestoreError]);
  const retrySession = useCallback(() => {
    setAuthState({ ...initialAuthState });
    setAttempt(previous => previous + 1);
  }, []);

  useEffect(() => {
    const client = supabase;
    if (!client) return;

    let active = true;
    let unsubscribe: (() => void) | undefined;

    const restoreSession = async () => {
      try {
        const { data, error } = await client.auth.getSession();
        if (!active) return;
        if (error) throw error;

        setAuthState({ session: data.session, isLoading: false, hasRestoreError: false });
        const { data: { subscription } } = client.auth.onAuthStateChange((_event, session) => {
          if (active) setAuthState({ session, isLoading: false, hasRestoreError: false });
        });
        unsubscribe = () => subscription.unsubscribe();
      } catch {
        if (active) setAuthState({ session: null, isLoading: false, hasRestoreError: true });
      }
    };

    void restoreSession();
    return () => {
      active = false;
      unsubscribe?.();
    };
  }, [attempt]);

  return (
    <AuthContext.Provider value={{ ...authState, isLoading: authState.isLoading || checkingLink, recoveryLink, recoveryRevision, isCurrentRecovery, clearRecoveryLink, retrySession, isSubmitting, runAuthAction }}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const auth = useContext(AuthContext);
  if (!auth) throw new Error('useAuth must be used within AuthProvider.');
  return auth;
}
