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
      .select('*')
      .eq('id', session.user.id)
      .maybeSingle()
      .then(({ data }) => {
        if (data && data.is_admin === false) {
          supabase.auth.signOut();
          return;
        }
        setDisplayName(data?.display_name ?? null);
      });
  }, [session]);

  const value: AuthState = {
    session,
    displayName,
    loading,
    async signIn(nik, birthDate) {
      const { data, error } = await supabase.auth.signInWithPassword({ email: nikToEmail(nik), password: birthDate });
      if (error) {
        if (error.message.includes('Invalid login credentials')) {
          const { data: isAdmin, error: hintError } = await supabase.rpc('is_admin_nik', { p_nik: nik });
          if (!hintError && isAdmin === true) return { error: 'Tanggal lahir tidak sesuai dengan data admin.' };
          if (!hintError) return { error: 'NIK ini belum terdaftar sebagai admin. Minta admin RT menambahkan Anda lewat menu Admin.' };
          return { error: 'Login gagal. Pastikan NIK dan tanggal lahir benar, atau minta admin RT mendaftarkan akun Anda.' };
        }
        if (error.message.includes('Email not confirmed')) return { error: 'Akun admin belum aktif. Jalankan migration 005 / admin_setup di Supabase.' };
        if (error.message.includes('Failed to fetch')) return { error: 'Tidak bisa terhubung ke Supabase. Cek VITE_SUPABASE_URL dan koneksi internet.' };
        return { error: error.message };
      }
      const { data: profile, error: profileError } = await supabase
        .from('profiles')
        .select('*')
        .eq('id', data.user.id)
        .maybeSingle();
      if (!profileError && profile && profile.is_admin === false) {
        await supabase.auth.signOut();
        return { error: 'Akun ini bukan admin. Minta admin RT menambahkan NIK Anda lewat menu Admin.' };
      }
      return { error: null };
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
