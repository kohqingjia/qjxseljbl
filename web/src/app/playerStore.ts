// Tiny shared store for the two things many parts of the room need: the world (clock + weather)
// and the player's profile (avatar, home theme). App pushes them in through <WorldSync/>;
// the room art, HUD clock and portrait read them with hooks, so no props need threading.
import { useSyncExternalStore } from 'react';

export type Phase = 'dawn' | 'day' | 'dusk' | 'night';
export type WeatherKind = 'clear' | 'cloudy' | 'fog' | 'drizzle' | 'rain' | 'storm';
export type World = { city?: string; time: string; hour: number; phase: Phase; iso?: string; weather: { kind: WeatherKind; label: string; tempC: number } };
export type HomeTheme = { key: string; name: string; props?: string[]; palette?: string };
export type Profile = { onboarded: boolean; name?: string; focus?: string; joinedAt?: string; avatarUrl?: string; homeTheme?: HomeTheme };

type Snap = { world: World | null; profile: Profile | null; brokenAvatar: string | null };
let snap: Snap = { world: null, profile: null, brokenAvatar: null };
const subs = new Set<() => void>();
const subscribe = (fn: () => void) => { subs.add(fn); return () => { subs.delete(fn); }; };

export function setStore(patch: Partial<Snap>) {
  const keys = Object.keys(patch) as (keyof Snap)[];
  if (keys.every(k => snap[k] === patch[k])) return;
  snap = { ...snap, ...patch };
  subs.forEach(fn => fn());
}
export function useStore() { return useSyncExternalStore(subscribe, () => snap); }

const PHASES: Phase[] = ['dawn', 'day', 'dusk', 'night'];
const KINDS: WeatherKind[] = ['clear', 'cloudy', 'fog', 'drizzle', 'rain', 'storm'];
const LABELS: Record<WeatherKind, string> = { clear: 'Clear', cloudy: 'Cloudy', fog: 'Fog', drizzle: 'Light drizzle', rain: 'Rain', storm: 'Thunderstorm' };

// Testing overrides: ?phase=night&weather=storm
const override = (() => {
  try {
    const q = new URLSearchParams(window.location.search);
    const phase = PHASES.find(p => p === q.get('phase')) ?? null;
    const kind = KINDS.find(k => k === q.get('weather')) ?? null;
    return phase || kind ? { phase, kind } : null;
  } catch { return null; }
})();

export function isWorld(x: unknown): x is World {
  const w = x as World | null;
  return !!w && typeof w === 'object' && typeof w.time === 'string' && PHASES.includes(w.phase) && !!w.weather && KINDS.includes(w.weather.kind);
}

/** The world to draw: the server's, with any URL override applied. Null until the first response (unless overridden). */
export function useWorld(): World | null {
  const { world } = useStore();
  if (!override) return world;
  const now = new Date();
  const base: World = world ?? { time: String(now.getHours()).padStart(2, '0') + ':' + String(now.getMinutes()).padStart(2, '0'), hour: now.getHours(), phase: 'day', weather: { kind: 'clear', label: 'Clear', tempC: 30 } };
  return {
    ...base,
    phase: override.phase ?? base.phase,
    weather: override.kind ? { ...base.weather, kind: override.kind, label: LABELS[override.kind] } : base.weather,
  };
}

// Remember the last avatar for this player so a page refresh shows it straight away,
// instead of flashing the default character while the game state loads.
const AVATAR_KEY = (() => { try { return 'daylings-avatar:' + (localStorage.getItem('daylings-player') || ''); } catch { return ''; } })();
let rememberedAvatar: string | null = (() => { try { return AVATAR_KEY ? localStorage.getItem(AVATAR_KEY) : null; } catch { return null; } })();
if (rememberedAvatar) { const img = new Image(); img.src = rememberedAvatar; }

/** The generated avatar, or null when there is none or it failed to load (the default sprite is used then). */
export function useAvatarUrl(): string | null {
  const { profile, brokenAvatar } = useStore();
  let url = rememberedAvatar;
  if (profile) {
    url = profile.avatarUrl ?? null;
    if (url !== rememberedAvatar) {
      rememberedAvatar = url;
      try { if (url) localStorage.setItem(AVATAR_KEY, url); else localStorage.removeItem(AVATAR_KEY); } catch { /* storage blocked */ }
    }
  }
  return url && url !== brokenAvatar ? url : null;
}
export function markAvatarBroken(url: string) { setStore({ brokenAvatar: url }); }
