import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import type { Session, User } from '@supabase/supabase-js';
import { isSupabaseConfigured, supabase } from '../lib/supabase';
import type { Profile, UserRole, VehicleType } from '../types/parking';

interface AuthContextValue {
  user: User | null;
  session: Session | null;
  profile: Profile | null;
  role: UserRole;
  isAdmin: boolean;
  loading: boolean;
  isDemoAuth: boolean;
  signIn: (email: string, password: string) => Promise<{ error: string | null }>;
  signUp: (
    email: string,
    password: string,
    fullName: string
  ) => Promise<{ error: string | null; needsConfirmation?: boolean }>;
  sendPhoneOtp: (
    phone: string,
    fullName?: string
  ) => Promise<{ error: string | null }>;
  verifyPhoneOtp: (
    phone: string,
    token: string,
    fullName?: string
  ) => Promise<{ error: string | null }>;
  signInWithGoogle: () => Promise<{ error: string | null }>;
  signOut: () => Promise<void>;
  updateProfile: (updates: {
    full_name?: string;
    phone?: string;
    default_vehicle_type?: VehicleType;
    default_vehicle_plate?: string;
  }) => Promise<{ error: string | null }>;
  refreshProfile: () => Promise<void>;
  /** Local preview sign-in ONLY available when Supabase env vars are not set */
  enterDemoSession: (role: UserRole) => void;
}

const AuthContext = createContext<AuthContextValue | null>(null);

const DEMO_STORAGE_KEY = 'parksmart_demo_session_role';

export const AuthProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [user, setUser] = useState<User | null>(null);
  const [session, setSession] = useState<Session | null>(null);
  const [profile, setProfile] = useState<Profile | null>(null);
  const [loading, setLoading] = useState(true);
  const [isDemoAuth, setIsDemoAuth] = useState(false);

  const loadProfile = useCallback(async (userId: string) => {
    if (!supabase) return;
    const { data, error } = await supabase
      .from('profiles')
      .select('*')
      .eq('id', userId)
      .maybeSingle();

    if (!error && data) {
      setProfile(data as Profile);
    }
  }, []);

  const refreshProfile = useCallback(async () => {
    if (user && !isDemoAuth) {
      await loadProfile(user.id);
    }
  }, [user, isDemoAuth, loadProfile]);

  useEffect(() => {
    if (!isSupabaseConfigured || !supabase) {
      const savedRole = localStorage.getItem(DEMO_STORAGE_KEY) as UserRole | null;
      if (savedRole === 'driver' || savedRole === 'admin') {
        const mockProfile: Profile = {
          id: savedRole === 'admin' ? 'demo-admin' : 'demo-driver',
          email: savedRole === 'admin' ? 'admin@parksmart.demo' : 'driver@parksmart.demo',
          full_name: savedRole === 'admin' ? 'ParkSmart Operator (Demo)' : 'Aarav Mehta (Demo)',
          phone: '+91 98450 12345',
          role: savedRole,
          default_vehicle_type: 'car',
          default_vehicle_plate: 'KA01MJ4820',
          created_at: new Date().toISOString(),
        };
        setProfile(mockProfile);
        setUser({ id: mockProfile.id, email: mockProfile.email } as User);
        setIsDemoAuth(true);
      }
      setLoading(false);
      return;
    }

    let active = true;
    supabase.auth.getSession().then(async ({ data }) => {
      if (!active) return;
      setSession(data.session);
      setUser(data.session?.user ?? null);
      if (data.session?.user) {
        await loadProfile(data.session.user.id);
      }
      if (active) setLoading(false);
    });

    const { data: sub } = supabase.auth.onAuthStateChange(async (_event, nextSession) => {
      if (!active) return;
      setSession(nextSession);
      setUser(nextSession?.user ?? null);
      if (nextSession?.user) {
        await loadProfile(nextSession.user.id);
      } else {
        setProfile(null);
      }
      setLoading(false);
    });

    return () => {
      active = false;
      sub.subscription.unsubscribe();
    };
  }, [loadProfile]);

  const enterDemoSession = useCallback((role: UserRole) => {
    if (isSupabaseConfigured) return;
    localStorage.setItem(DEMO_STORAGE_KEY, role);
    const mockProfile: Profile = {
      id: role === 'admin' ? 'demo-admin' : 'demo-driver',
      email: role === 'admin' ? 'admin@parksmart.demo' : 'driver@parksmart.demo',
      full_name: role === 'admin' ? 'ParkSmart Operator (Demo)' : 'Aarav Mehta (Demo)',
      phone: '+91 98450 12345',
      role,
      default_vehicle_type: 'car',
      default_vehicle_plate: 'KA01MJ4820',
      created_at: new Date().toISOString(),
    };
    setProfile(mockProfile);
    setUser({ id: mockProfile.id, email: mockProfile.email } as User);
    setIsDemoAuth(true);
  }, []);

  const signIn = useCallback(async (email: string, password: string) => {
    if (!supabase) {
      return {
        error:
          'Supabase is not configured yet. Add VITE_SUPABASE_URL and VITE_SUPABASE_ANON_KEY or use Demo Mode.',
      };
    }
    const { error } = await supabase.auth.signInWithPassword({ email, password });
    return { error: error ? error.message : null };
  }, []);

  const signUp = useCallback(async (email: string, password: string, fullName: string) => {
    if (!supabase) {
      return {
        error: 'Supabase is not configured yet. Add your environment variables to enable signup.',
      };
    }
    const { data, error } = await supabase.auth.signUp({
      email,
      password,
      options: {
        data: { full_name: fullName.trim() },
      },
    });
    if (error) return { error: error.message };
    return { error: null, needsConfirmation: !data.session };
  }, []);

  const sendPhoneOtp = useCallback(async (phone: string, fullName?: string) => {
    if (!supabase) {
      return {
        error: 'Supabase is not configured yet. Add your environment variables to enable mobile OTP.',
      };
    }
    const { error } = await supabase.auth.signInWithOtp({
      phone,
      options: {
        shouldCreateUser: true,
        data: fullName?.trim() ? { full_name: fullName.trim() } : undefined,
      },
    });
    if (error) {
      const msg = error.message.toLowerCase();
      if (msg.includes('provider') || msg.includes('phone') && msg.includes('disabled')) {
        return {
          error:
            'Mobile OTP is not enabled yet in Supabase. Go to Supabase Dashboard → Authentication → Providers → Phone, enable it, and configure an SMS provider (or test phone numbers).',
        };
      }
      return { error: error.message };
    }
    return { error: null };
  }, []);

  const verifyPhoneOtp = useCallback(
    async (phone: string, token: string, fullName?: string) => {
      if (!supabase) {
        return { error: 'Supabase is not configured yet.' };
      }
      const { data, error } = await supabase.auth.verifyOtp({
        phone,
        token: token.trim(),
        type: 'sms',
      });
      if (error) return { error: error.message };

      if (data.user) {
        const profilePatch: Record<string, string> = { phone };
        if (fullName?.trim()) profilePatch.full_name = fullName.trim();
        await supabase.from('profiles').update(profilePatch).eq('id', data.user.id);
        await loadProfile(data.user.id);
      }
      return { error: null };
    },
    [loadProfile]
  );

  const signInWithGoogle = useCallback(async () => {
    if (!supabase) {
      return {
        error: 'Supabase is not configured yet. Add your environment variables to enable Google Sign-In.',
      };
    }
    const { error } = await supabase.auth.signInWithOAuth({
      provider: 'google',
      options: {
        redirectTo: `${window.location.origin}/`,
      },
    });
    if (error) {
      return { error: error.message };
    }
    return { error: null };
  }, []);

  const signOut = useCallback(async () => {
    if (!isSupabaseConfigured || !supabase) {
      localStorage.removeItem(DEMO_STORAGE_KEY);
      setUser(null);
      setProfile(null);
      setIsDemoAuth(false);
      return;
    }
    await supabase.auth.signOut();
    setProfile(null);
  }, []);

  const updateProfile = useCallback(
    async (updates: {
      full_name?: string;
      phone?: string;
      default_vehicle_type?: VehicleType;
      default_vehicle_plate?: string;
    }) => {
      if (!user) return { error: 'Not authenticated' };
      if (!isSupabaseConfigured || !supabase) {
        setProfile((prev) => (prev ? { ...prev, ...updates } : prev));
        return { error: null };
      }
      const { error } = await supabase
        .from('profiles')
        .update(updates)
        .eq('id', user.id);
      if (error) return { error: error.message };
      await loadProfile(user.id);
      return { error: null };
    },
    [user, loadProfile]
  );

  const role: UserRole = profile?.role ?? 'driver';

  return (
    <AuthContext.Provider
      value={{
        user,
        session,
        profile,
        role,
        isAdmin: role === 'admin',
        loading,
        isDemoAuth,
        signIn,
        signUp,
        sendPhoneOtp,
        verifyPhoneOtp,
        signInWithGoogle,
        signOut,
        updateProfile,
        refreshProfile,
        enterDemoSession,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
};

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used within AuthProvider');
  return ctx;
}
