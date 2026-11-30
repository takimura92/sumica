import type { Session } from '@supabase/supabase-js';
import { createContext, useCallback, useContext, useEffect, useState } from 'react';
import type { PropsWithChildren } from 'react';

import { supabase } from '../../lib/supabase';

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

const AuthContext = createContext<(AuthState & { retrySession: () => void }) | null>(null);

export function AuthProvider({ children }: PropsWithChildren) {
  const [authState, setAuthState] = useState(initialAuthState);
  const [attempt, setAttempt] = useState(0);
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
    <AuthContext.Provider value={{ ...authState, retrySession }}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const auth = useContext(AuthContext);
  if (!auth) throw new Error('useAuth must be used within AuthProvider.');
  return auth;
}
