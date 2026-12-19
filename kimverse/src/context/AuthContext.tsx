import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import type { Session } from '@supabase/supabase-js';
import { supabase } from '../lib/supabase';
import type { Profile } from '../lib/types';

interface AuthState {
  session: Session | null;
  profile: Profile | null;
  isAdmin: boolean;
  isSuperAdmin: boolean;
  loading: boolean;
  /** Set when a user is signed in but their profile row could not be loaded. */
  profileError: string | null;
  signIn: (email: string, password: string) => Promise<void>;
  signUp: (a: { email: string; password: string; fullName: string; phone: string }) => Promise<{ needsConfirmation: boolean }>;
  signOut: () => Promise<void>;
  refreshProfile: () => Promise<void>;
}

const Ctx = createContext<AuthState | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [session, setSession] = useState<Session | null>(null);
  const [profile, setProfile] = useState<Profile | null>(null);
  const [loading, setLoading] = useState(true);
  const [profileError, setProfileError] = useState<string | null>(null);

  useEffect(() => {
    supabase.auth.getSession().then(({ data }) => {
      setSession(data.session);
      if (!data.session) setLoading(false);
    });
    const { data: sub } = supabase.auth.onAuthStateChange((_event, s) => {
      setSession(s);
      if (!s) { setProfile(null); setProfileError(null); setLoading(false); }
    });
    return () => sub.subscription.unsubscribe();
  }, []);

  const uid = session?.user.id;

  const loadProfile = useCallback(async () => {
    if (!uid) return;
    const { data, error } = await supabase.from('profiles').select('*').eq('id', uid).maybeSingle();
    if (error) setProfileError(`Could not load your profile: ${error.message}`);
    else if (!data) setProfileError('Your account has no profile yet. Ask the KIMVERSE administrator to check your account.');
    else setProfileError(null);
    setProfile((data as Profile | null) ?? null);
    setLoading(false);
  }, [uid]);

  // A different person signing in must never briefly see the previous person's role.
  useEffect(() => {
    if (!uid) return;
    setProfile(null);
    setLoading(true);
    void loadProfile();
  }, [uid, loadProfile]);

  const value = useMemo<AuthState>(() => ({
    session, profile, loading, profileError,
    isAdmin: profile?.role === 'admin' || profile?.role === 'super_admin',
    isSuperAdmin: profile?.role === 'super_admin',
    signIn: async (email, password) => {
      const { error } = await supabase.auth.signInWithPassword({ email, password });
      if (error) throw error;
    },
    signUp: async ({ email, password, fullName, phone }) => {
      const { data, error } = await supabase.auth.signUp({ email, password, options: { data: { full_name: fullName, phone } } });
      if (error) throw error;
      return { needsConfirmation: !data.session };
    },
    signOut: async () => { await supabase.auth.signOut(); },
    refreshProfile: loadProfile,
  }), [session, profile, loading, profileError, loadProfile]);

  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export function useAuth(): AuthState {
  const v = useContext(Ctx);
  if (!v) throw new Error('useAuth must be used inside <AuthProvider>');
  return v;
}
