import { createClient, SupabaseClient, User } from '@supabase/supabase-js';

export interface AppUser {
  id: string;
  email: string | null;
  displayName: string | null;
  emailVerified: boolean;
}

const rawUrl = (import.meta.env.VITE_SUPABASE_URL ?? '').trim();
const rawAnonKey = (import.meta.env.VITE_SUPABASE_ANON_KEY ?? '').trim();

export const SUPABASE_URL = rawUrl;
export const SUPABASE_ANON_KEY = rawAnonKey;

export const isSupabaseConfigured: boolean =
  rawUrl.startsWith('https://') && rawAnonKey.length > 20;

export const supabase: SupabaseClient | null = isSupabaseConfigured
  ? createClient(rawUrl, rawAnonKey, {
      auth: {
        flowType: 'pkce',
        persistSession: true,
        autoRefreshToken: true,
        detectSessionInUrl: true,
      },
    })
  : null;

export function requireSupabase(): SupabaseClient {
  if (!supabase) {
    throw new Error(
      'Konfigurasi Supabase belum diisi (VITE_SUPABASE_URL & VITE_SUPABASE_ANON_KEY).'
    );
  }
  return supabase;
}

export function getSupabaseProjectRef(): string {
  if (!rawUrl) return 'belum dikonfigurasi';
  try {
    return new URL(rawUrl).hostname.split('.')[0] || rawUrl;
  } catch {
    return rawUrl;
  }
}

export function toAppUser(user: User | null | undefined): AppUser | null {
  if (!user) return null;
  const meta = (user.user_metadata ?? {}) as Record<string, unknown>;
  const displayName =
    typeof meta.full_name === 'string' && meta.full_name.trim()
      ? meta.full_name.trim()
      : typeof meta.name === 'string' && meta.name.trim()
        ? meta.name.trim()
        : null;
  const emailVerified = Boolean(
    user.email_confirmed_at ||
      user.confirmed_at ||
      meta.email_verified === true
  );
  return {
    id: user.id,
    email: user.email ?? null,
    displayName,
    emailVerified,
  };
}
