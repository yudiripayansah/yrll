import { createClient, type Session, type User } from '@supabase/supabase-js';
import { useEffect, useState } from 'react';

// Sign-in with Google or an email link (Supabase Auth). Projects still live on this device;
// the account is the hook for syncing them later. Needs VITE_SUPABASE_URL and
// VITE_SUPABASE_PUBLISHABLE_KEY; without them the app runs exactly as before, signed out.
const url = import.meta.env.VITE_SUPABASE_URL as string | undefined;
const key = import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY as string | undefined;
const inTauri = '__TAURI_INTERNALS__' in globalThis; // OAuth redirects need deep links there: not yet

// PKCE: the redirect comes back as ?code=…, which leaves our #/ routes alone.
export const supabase = url && key && !inTauri
  ? createClient(url, key, { auth: { flowType: 'pkce', detectSessionInUrl: true, persistSession: true } })
  : null;

const AUTH_PARAMS = ['code', 'error', 'error_code', 'error_description', 'state'];

// The URL without Supabase's redirect params, or null when there is nothing to remove.
export function cleanAuthUrl(href: string): string | null {
  const u = new URL(href);
  if (!AUTH_PARAMS.some(p => u.searchParams.has(p))) return null;
  AUTH_PARAMS.forEach(p => u.searchParams.delete(p));
  return u.toString();
}

export function authError(href: string): string | null {
  const p = new URL(href).searchParams;
  return p.get('error_description') ?? p.get('error');
}

// Where Google / the email link sends the person back: this app's own page, no route or query.
export function redirectUrl(href: string): string {
  const u = new URL(href);
  return u.origin + u.pathname;
}

export function userLabel(u: Pick<User, 'email' | 'user_metadata'>): { name: string; initial: string } {
  const name = (u.user_metadata?.full_name as string | undefined) || (u.user_metadata?.name as string | undefined) || u.email || 'Akun';
  return { name, initial: name === 'Akun' ? '?' : name.trim()[0].toUpperCase() };
}

// Read once at start: a failed redirect (expired email link, cancelled Google) is shown in the sign-in dialog.
export const startupAuthError = typeof location === 'undefined' ? null : authError(location.href);

export function useAuth() {
  const [session, setSession] = useState<Session | null>(null);
  const [ready, setReady] = useState(!supabase);
  useEffect(() => {
    if (!supabase) return;
    // getSession waits for the ?code= exchange, so the URL is only tidied after it.
    const tidy = () => { const c = cleanAuthUrl(location.href); if (c) history.replaceState(history.state, '', c); };
    supabase.auth.getSession().then(({ data }) => { setSession(data.session); setReady(true); tidy(); });
    const { data } = supabase.auth.onAuthStateChange((_e, s) => setSession(s));
    return () => data.subscription.unsubscribe();
  }, []);
  return { enabled: !!supabase, ready, user: session?.user ?? null };
}

export async function signInWithGoogle() {
  const { error } = await supabase!.auth.signInWithOAuth({ provider: 'google', options: { redirectTo: redirectUrl(location.href) } });
  if (error) throw error;
}

export async function signInWithEmail(email: string) {
  const { error } = await supabase!.auth.signInWithOtp({ email, options: { emailRedirectTo: redirectUrl(location.href) } });
  if (error) throw error;
}

export async function signOut() {
  await supabase!.auth.signOut();
}
