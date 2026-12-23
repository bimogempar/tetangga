import { createContext, useContext, useEffect, useState, type ReactNode } from 'react';
import type { Session } from '@supabase/supabase-js';
import { supabase } from './supabase';

interface AuthState {
  session: Session | null;
  displayName: string | null;
  loading: boolean;
  signIn: (nik: string, birthDate: string) => Promise<{ error: string | null }>;
  signOut: () => Promise<void>;
}

// Akun admin dipetakan ke email sintetis NIK@tetangga.local, password = tanggal lahir (YYYY-MM-DD).
export function nikToEmail(nik: string) {
  return `${nik}@tetangga.local`;
}

const AuthContext = createContext<AuthState | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [session, setSession] = useState<Session | null>(null);
  const [displayName, setDisplayName] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let active = true;

    supabase.auth.getSession().then(({ data }) => {
      if (!active) return;
      setSession(data.session);
      setLoading(false);
    });

    const { data: sub } = supabase.auth.onAuthStateChange((_event, next) => {
      setSession(next);
    });

    return () => {
      active = false;
      sub.subscription.unsubscribe();
    };
  }, []);

  useEffect(() => {
    if (!session) {
      setDisplayName(null);
      return;
    }
    supabase
      .from('profiles')
      .select('display_name')
      .eq('id', session.user.id)
      .maybeSingle()
      .then(({ data }) => setDisplayName(data?.display_name ?? null));
  }, [session]);

  const value: AuthState = {
    session,
    displayName,
    loading,
    async signIn(nik, birthDate) {
      const { error } = await supabase.auth.signInWithPassword({ email: nikToEmail(nik), password: birthDate });
      if (!error) return { error: null };
      if (error.message.includes('Invalid login credentials')) return { error: 'NIK atau tanggal lahir salah.' };
      if (error.message.includes('Email not confirmed')) return { error: 'Akun belum dikonfirmasi. Jalankan supabase/admin_setup.sql di Supabase.' };
      if (error.message.includes('Failed to fetch')) return { error: 'Tidak bisa terhubung ke Supabase. Cek VITE_SUPABASE_URL dan koneksi internet.' };
      return { error: error.message };
    },
    async signOut() {
      await supabase.auth.signOut();
    },
  };

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth harus dipakai di dalam AuthProvider');
  return ctx;
}
