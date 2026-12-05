// Google sign-in for the game: one consent gives the account identity plus read-only Calendar and Gmail
// (and saving a reply as a draft). The short-lived access token is kept for this browser tab only (sessionStorage, so it
// survives the reload after sign-in and is gone when the tab closes) and is sent to our backend per request.
// The server never stores it.
import { useSyncExternalStore } from 'react';

type TokenClient = { requestAccessToken: (o?: { prompt?: string }) => void };
declare global { interface Window { google?: { accounts: { oauth2: { initTokenClient: (c: Record<string, unknown>) => TokenClient; revoke: (t: string, cb?: () => void) => void } } } } }

export type GoogleAccount = { player: string; name: string; email: string };
type Snap = { clientId: string | null; ready: boolean; token: string | null; account: GoogleAccount | null; granted: string };
const KEEP = 'daylings-google';
function restored(): Partial<Snap> {
  try { const v = JSON.parse(sessionStorage.getItem(KEEP) || 'null'); return v && typeof v.token === 'string' && v.account?.player ? { token: v.token, account: v.account, granted: String(v.granted || '') } : {}; } catch { return {}; }
}
let snap: Snap = { clientId: null, ready: false, token: null, account: null, granted: '', ...restored() };
const subs = new Set<() => void>();
const set = (p: Partial<Snap>) => {
  snap = { ...snap, ...p };
  try { if (snap.token && snap.account) sessionStorage.setItem(KEEP, JSON.stringify({ token: snap.token, account: snap.account, granted: snap.granted })); else sessionStorage.removeItem(KEEP); } catch { /* private mode */ }
  subs.forEach(f => f());
};
export const useGoogle = () => useSyncExternalStore(cb => { subs.add(cb); return () => subs.delete(cb); }, () => snap);
export const googleToken = () => snap.token;

const SCOPES = 'openid email profile https://www.googleapis.com/auth/calendar.readonly https://www.googleapis.com/auth/gmail.readonly https://www.googleapis.com/auth/gmail.compose';
let loading: Promise<void> | null = null;

export function initGoogle(): Promise<void> {
  loading ??= (async () => {
    try {
      const cfg = await (await fetch('/api/workspace/config')).json();
      if (!cfg.clientId) { set({ ready: true }); return; }
      await new Promise<void>((ok, fail) => {
        const s = document.createElement('script');
        s.src = 'https://accounts.google.com/gsi/client'; s.async = true; s.onload = () => ok(); s.onerror = () => fail(new Error('Google sign-in could not load.'));
        document.head.appendChild(s);
      });
      set({ clientId: cfg.clientId, ready: true });
    } catch { set({ ready: true }); }
  })();
  return loading;
}

/** Must be called from a click. Resolves with the verified account. */
export function signInWithGoogle(): Promise<GoogleAccount> {
  return new Promise((resolve, reject) => {
    if (!snap.clientId || !window.google) { reject(new Error('Google sign-in is not set up yet.')); return; }
    const client = window.google.accounts.oauth2.initTokenClient({
      client_id: snap.clientId, scope: SCOPES,
      callback: async (res: { access_token?: string; scope?: string; error?: string; error_description?: string }) => {
        if (!res.access_token) { reject(new Error(res.error_description || res.error || 'Sign-in was cancelled.')); return; }
        try {
          const r = await fetch('/api/workspace/me', { method: 'POST', headers: { Authorization: 'Bearer ' + res.access_token } });
          const data = await r.json();
          if (!r.ok) throw new Error(data.detail || 'Could not confirm the account.');
          set({ token: res.access_token, account: data, granted: res.scope || '' });
          resolve(data);
        } catch (e) { reject(e instanceof Error ? e : new Error('Sign-in failed.')); }
      },
      error_callback: (e: { message?: string; type?: string }) => reject(new Error(e.type === 'popup_closed' ? 'Sign-in window was closed.' : e.message || 'Sign-in failed.')),
    });
    client.requestAccessToken();
  });
}

export function signOutGoogle() {
  const t = snap.token;
  if (t && window.google) window.google.accounts.oauth2.revoke(t);
  set({ token: null, account: null, granted: '' });
}

export async function gapi<T>(path: string, body: unknown = {}): Promise<T> {
  if (!snap.token) throw new Error('Connect your Google account first.');
  const r = await fetch('/api/workspace/' + path, { method: 'POST', headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ' + snap.token }, body: JSON.stringify(body) });
  const data = await r.json().catch(() => ({}));
  if (r.status === 401) set({ token: null, granted: '' });
  if (!r.ok) throw new Error(data.detail || data.error || 'Request failed (' + r.status + ').');
  return data as T;
}

/** Sign in and switch the game to this Google account's world (same world on any device). Reloads if the player changes. */
export async function signInAsPlayer(): Promise<GoogleAccount> {
  const account = await signInWithGoogle();
  try {
    if (localStorage.getItem('daylings-player') !== account.player) { localStorage.setItem('daylings-player', account.player); location.reload(); }
  } catch { /* storage blocked: stay a guest with Google connected */ }
  return account;
}
